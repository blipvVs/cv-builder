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

/**
 * Per-account document limits, in the same unit as the single-copy ceiling:
 * base64 characters of ciphertext.
 *
 * 8,000,000 characters is ≈ 8 MB. Because one document may hold 1.2M, a person
 * with six or seven full copies reaches the account total before the ten-copy
 * count. That is deliberate: it caps what one account can cost and how much
 * `SUM(length(ciphertext))` has to scan on every save.
 *
 * The server is the authority. The browser reads the same numbers only to
 * pre-check and to show the same advice before a request is made.
 */
export const MAX_DOCUMENTS_PER_USER = 10
export const MAX_TOTAL_CIPHERTEXT_LENGTH = 8_000_000

/** Longest label stored with a copy. The label is not encrypted. */
export const MAX_DOCUMENT_NAME_LENGTH = 120

/**
 * Ceiling for the whole request body, checked before it is read or parsed.
 *
 * The largest valid payload is one 1.2 MB ciphertext plus a 64-byte IV, a
 * 128-byte salt, a 120-character label and a little JSON syntax; 64 KB of slack
 * covers escaping and a client that pads with whitespace. Anything above this
 * cannot become a storable copy, so the Worker rejects it from `Content-Length`
 * alone and never buffers it — `JSON.parse` of a 100 MB body would otherwise
 * cost more than the instance has.
 */
export const MAX_BACKUP_REQUEST_BYTES = MAX_BACKUP_CIPHERTEXT_LENGTH + 64_000

/** Shown when the request body itself is over the ceiling. */
export function requestTooLargeMessage(): string {
  return (
    'This upload is over the 1.2 MB cloud backup limit. ' +
    'Remove or shrink the photo (480 px is plenty) and try again, or download a local JSON backup, ' +
    'which has no size limit.'
  )
}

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

/** Shown when an account already holds the maximum number of cloud copies. */
export function documentLimitMessage(): string {
  return (
    `This account already holds ${MAX_DOCUMENTS_PER_USER} cloud copies — the limit. ` +
    'Delete a cloud copy you no longer need, then try again. Nothing on this device was changed.'
  )
}

/**
 * Shown when one more copy would push the account over the total ceiling.
 * `projectedCharacters` is the account total after the save.
 */
export function totalTooLargeMessage(projectedCharacters: number): string {
  const sizeMb = (projectedCharacters / 1_000_000).toFixed(1)
  return (
    `These cloud copies would total about ${sizeMb} MB once encrypted — over the ` +
    `${MAX_TOTAL_CIPHERTEXT_LENGTH / 1_000_000} MB account limit. Delete a cloud copy you no ` +
    'longer need, or remove or shrink the photo (480 px is plenty), and try again.'
  )
}

export interface DocumentQuotaInput {
  /** How many copies the account holds now, including the one being replaced. */
  documentCount: number
  /** True when the id already exists and this save replaces it. */
  isUpdate: boolean
  /** Current account total, base64 characters. */
  totalCharacters: number
  /** Ciphertext characters of the copy being replaced; 0 for a new copy. */
  existingCharacters: number
  /** Ciphertext characters about to be stored. */
  incomingCharacters: number
}

export type DocumentQuotaRejection =
  | { ok: false; status: 409; code: 'document_limit'; error: string }
  | { ok: false; status: 413; code: 'total_too_large'; error: string }

export type DocumentQuotaCheck =
  | { ok: true; documents: number; characters: number }
  | DocumentQuotaRejection

/**
 * The count and total rules in one place, so the Worker and the browser cannot
 * disagree about which one fired. The Worker still enforces this atomically in
 * SQL; this function exists for the pre-check and for unit tests.
 */
export function checkDocumentQuota(input: DocumentQuotaInput): DocumentQuotaCheck {
  const documents = input.documentCount + (input.isUpdate ? 0 : 1)
  const characters = Math.max(
    0,
    input.totalCharacters - Math.max(0, input.existingCharacters) + input.incomingCharacters,
  )

  if (documents > MAX_DOCUMENTS_PER_USER) {
    return { ok: false, status: 409, code: 'document_limit', error: documentLimitMessage() }
  }
  if (characters > MAX_TOTAL_CIPHERTEXT_LENGTH) {
    return { ok: false, status: 413, code: 'total_too_large', error: totalTooLargeMessage(characters) }
  }
  return { ok: true, documents, characters }
}
