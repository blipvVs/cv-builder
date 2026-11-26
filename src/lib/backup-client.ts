import { backupTooLargeMessage } from '@/lib/backupLimits'
import { DEFAULT_THEME } from '@/lib/constants'
import { decryptBackup, encryptBackup, type EncryptedPayload } from '@/lib/crypto'
import { useResumeStore } from '@/store/useResumeStore'
import type { ResumeData, ResumeVersion, ThemeConfig } from '@/types/resume'

export interface BackupMeta {
  exists: boolean
  name?: string | null
  version?: number
  updatedAt?: number
}

export interface BackupDocument {
  schemaVersion: 1
  name: string
  data: ResumeData
  theme: ThemeConfig
  exportedAt: string
}

/**
 * The document a cloud backup encrypts: live content, its theme and the draft
 * name only. `previous` snapshots stay in the local version list — picking
 * fields here (never spreading a version) is what keeps them out of the
 * uploaded ciphertext.
 */
export function backupDocumentFor(state: {
  data: ResumeData
  theme: ThemeConfig
  versions: ResumeVersion[]
  activeVersionId: string
}): BackupDocument {
  const name =
    state.versions.find((version) => version.id === state.activeVersionId)?.name ??
    state.data.personal.fullName ??
    'Resume'
  return {
    schemaVersion: 1,
    name,
    data: state.data,
    theme: state.theme,
    exportedAt: new Date().toISOString(),
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string }
    return body.error ?? `Request failed (${response.status}).`
  } catch {
    return `Request failed (${response.status}).`
  }
}

export async function getBackupMeta(): Promise<BackupMeta> {
  const response = await fetch('/api/cv', { credentials: 'include' })
  if (response.status === 401) throw new Error('Sign in first.')
  if (!response.ok) throw new Error(await readError(response))
  return (await response.json()) as BackupMeta
}

export async function saveEncryptedBackup(passphrase: string): Promise<BackupMeta> {
  const document = backupDocumentFor(useResumeStore.getState())
  const name = document.name
  const encrypted = await encryptBackup(document, passphrase)

  // Measure before uploading: the server rejects anything over 1.2 MB, and a
  // generic "Invalid encrypted payload" is useless when the real problem is a
  // photo. Same sentence as the Worker, so the advice never diverges.
  const tooLarge = backupTooLargeMessage(encrypted.ciphertext.length)
  if (tooLarge) throw new Error(tooLarge)

  const response = await fetch('/api/cv', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...encrypted, name }),
  })
  if (!response.ok) throw new Error(await readError(response))
  const result = (await response.json()) as { updatedAt: number; name: string }
  return { exists: true, name: result.name, updatedAt: result.updatedAt, version: 1 }
}

export async function restoreEncryptedBackup(passphrase: string): Promise<string> {
  const response = await fetch('/api/cv/download', { credentials: 'include' })
  if (response.status === 404) throw new Error('There is no cloud backup for this account yet.')
  if (!response.ok) throw new Error(await readError(response))
  const payload = (await response.json()) as EncryptedPayload & { name?: string | null }

  let document: BackupDocument
  try {
    document = await decryptBackup<BackupDocument>(payload, passphrase)
  } catch {
    throw new Error('That passphrase did not decrypt the backup. Check it and try again.')
  }

  if (
    !document ||
    typeof document !== 'object' ||
    !document.data?.personal ||
    !Array.isArray(document.data.sections)
  ) {
    throw new Error('The backup was decrypted but is not a valid cv-builder document.')
  }

  const theme: ThemeConfig = { ...DEFAULT_THEME, ...(document.theme ?? {}) }
  const name = `${document.name || payload.name || 'Resume'} (restored)`
  useResumeStore.getState().importResume(document.data, theme, name)
  return name
}

export async function deleteEncryptedBackup(): Promise<void> {
  const response = await fetch('/api/cv', { method: 'DELETE', credentials: 'include' })
  if (!response.ok) throw new Error(await readError(response))
}
