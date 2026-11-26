/**
 * Cloud backup size ceiling, shared by the browser and the Worker.
 *
 * The server stores one base64 ciphertext per account; 1,200,000 base64
 * characters is ≈ 900 KB of ciphertext, which comfortably holds a 480 px photo
 * plus a full work history. It is deliberately a *payload* limit, not a body
 * limit, so the two sides agree on the same number.
 *
 * Keep this file dependency-free and framework-free: `worker/index.ts` imports
 * it directly (no path alias) and the app imports it through `@/lib/...`.
 */

export const MAX_BACKUP_CIPHERTEXT_LENGTH = 1_200_000
export const MAX_IV_LENGTH = 64
export const MAX_SALT_LENGTH = 128

export type BackupPayloadRejection =
  | { ok: false; status: 400; error: string }
  | { ok: false; status: 413; error: string }

export type BackupPayloadCheck = { ok: true } | BackupPayloadRejection

export interface BackupPayloadInput {
  ciphertext?: unknown
  iv?: unknown
  salt?: unknown
}

function base64LooksValid(value: unknown, maxLength: number): boolean {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= maxLength &&
    /^[A-Za-z0-9+/=\s]+$/.test(value)
  )
}

/**
 * The message a person sees when their CV does not fit. Returns null when it
 * fits. Both the browser (before uploading) and the Worker (if it arrives
 * anyway) use this sentence, so the advice never diverges.
 */
export function backupTooLargeMessage(ciphertextLength: number): string | null {
  if (ciphertextLength <= MAX_BACKUP_CIPHERTEXT_LENGTH) return null
  const sizeKb = Math.round(ciphertextLength / 1024)
  const overKb = Math.ceil((ciphertextLength - MAX_BACKUP_CIPHERTEXT_LENGTH) / 1024)
  return (
    `This CV is about ${sizeKb} KB once encrypted — ${overKb} KB over the 1.2 MB cloud backup limit. ` +
    'Remove or shrink the photo (480 px is plenty) and try again, or download a local JSON backup, ' +
    'which has no size limit.'
  )
}

/**
 * Server-side gate. Distinguishes "this is not an encrypted payload" (400) from
 * "this payload is valid but too large" (413), so the client can show advice
 * instead of a generic format error.
 */
export function checkBackupPayload(payload: BackupPayloadInput): BackupPayloadCheck {
  if (
    typeof payload.ciphertext === 'string' &&
    payload.ciphertext.length > MAX_BACKUP_CIPHERTEXT_LENGTH
  ) {
    return {
      ok: false,
      status: 413,
      error: backupTooLargeMessage(payload.ciphertext.length) ?? 'Backup too large.',
    }
  }

  if (
    !base64LooksValid(payload.ciphertext, MAX_BACKUP_CIPHERTEXT_LENGTH) ||
    !base64LooksValid(payload.iv, MAX_IV_LENGTH) ||
    !base64LooksValid(payload.salt, MAX_SALT_LENGTH)
  ) {
    return { ok: false, status: 400, error: 'Invalid encrypted payload.' }
  }

  return { ok: true }
}
