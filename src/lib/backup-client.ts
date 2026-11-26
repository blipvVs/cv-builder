import { backupTooLargeMessage } from '@/lib/backupLimits'
import { DEFAULT_THEME } from '@/lib/constants'
import { decryptBackup, encryptBackup, type EncryptedPayload } from '@/lib/crypto'
import { VERSION_SOFT_CAP, canAddVersion, uniqueVersionName } from '@/lib/versionLimits'
import { downloadFile, safeFilename, uid } from '@/lib/utils'
import { getLocale, translate } from '@/i18n/core'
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

/* ------------------------------------------------------------------ */
/* Multi-document cloud copies                                         */
/* ------------------------------------------------------------------ */

export interface CloudDocumentMeta {
  id: string
  name: string | null
  version: number
  createdAt: number
  updatedAt: number
  /** Base64 characters of ciphertext; the payload itself never arrives here. */
  size: number
}

export interface CloudDocumentsLimits {
  maxDocuments: number
  maxDocumentCharacters: number
  maxTotalCharacters: number
}

export interface CloudDocumentsUsage {
  documents: number
  characters: number
}

export type LegacyMigrationState = 'done' | 'failed' | 'not-needed'

export interface CloudDocumentList {
  documents: CloudDocumentMeta[]
  limits: CloudDocumentsLimits
  usage: CloudDocumentsUsage
  legacyMigration: LegacyMigrationState
}

export interface CloudDocumentPayload extends EncryptedPayload {
  exists?: true
  id: string
  name: string | null
  version: number
  updatedAt: number
}

/**
 * An API failure with the machine-readable `code` the server sent. The account
 * page uses `status === 401` to offer a sign-in instead of clearing anything
 * local, and shows `message` verbatim for 409/413 because the Worker's sentence
 * is already the actionable one (and the same one the browser pre-check uses).
 */
export class CloudBackupError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'CloudBackupError'
    this.status = status
    this.code = code
  }
}

function t(key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) {
  return translate(getLocale(), key, vars)
}

async function readFailure(response: Response): Promise<CloudBackupError> {
  let message = `Request failed (${response.status}).`
  let code: string | undefined
  try {
    const body = (await response.json()) as { error?: string; code?: string }
    if (body.error) message = body.error
    code = body.code
  } catch {
    /* keep the generic sentence */
  }
  if (response.status === 401) {
    return new CloudBackupError(t('backup.errExpired'), 401, code ?? 'unauthorized')
  }
  return new CloudBackupError(message, response.status, code)
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, { credentials: 'include', ...init })
  if (!response.ok) throw await readFailure(response)
  return (await response.json()) as T
}

export async function listCloudDocuments(): Promise<CloudDocumentList> {
  return requestJson<CloudDocumentList>('/api/cv/list')
}

/**
 * The document a cloud copy encrypts: one draft's content, its theme and its
 * label only. Picking fields explicitly (never spreading a version) is what
 * keeps `previous` snapshots and file metadata out of the uploaded ciphertext.
 */
export function backupDocumentForVersion(
  state: {
    data: ResumeData
    theme: ThemeConfig
    versions: ResumeVersion[]
    activeVersionId: string
  },
  versionId?: string,
): BackupDocument {
  const id = versionId ?? state.activeVersionId
  const version = state.versions.find((candidate) => candidate.id === id)
  if (!version) throw new CloudBackupError('That draft is not in this workspace.', 404, 'not_found')
  const live = id === state.activeVersionId
  return {
    schemaVersion: 1,
    name: version.name,
    data: live ? state.data : version.data,
    theme: live ? state.theme : version.theme,
    exportedAt: new Date().toISOString(),
  }
}

/**
 * The original single-copy helper, kept for callers that just want the open
 * draft. It is the same shape `saveEncryptedBackupDocument` encrypts.
 */
export function backupDocumentFor(state: {
  data: ResumeData
  theme: ThemeConfig
  versions: ResumeVersion[]
  activeVersionId: string
}): BackupDocument {
  return backupDocumentForVersion(state)
}

export interface SaveCloudDocumentOptions {
  /** The label shown in the list. Not encrypted; the UI always supplies it. */
  name: string
  /** Draft to upload; defaults to the open one. */
  versionId?: string
  /** Existing id replaces that copy; omitted creates a new one. */
  documentId?: string
}

export interface SavedCloudDocument {
  ok: true
  id: string
  name: string | null
  version: number
  createdAt: number
  updatedAt: number
  usage: CloudDocumentsUsage
}

export async function saveEncryptedBackupDocument(
  passphrase: string,
  options: SaveCloudDocumentOptions,
): Promise<SavedCloudDocument> {
  const document = backupDocumentForVersion(useResumeStore.getState(), options.versionId)
  const encrypted = await encryptBackup(document, passphrase)

  // Measure before uploading: the server rejects anything over 1.2 MB, and a
  // generic "Invalid encrypted payload" is useless when the real problem is a
  // photo. Same sentence as the Worker, so the advice never diverges.
  const tooLarge = backupTooLargeMessage(encrypted.ciphertext.length)
  if (tooLarge) throw new CloudBackupError(tooLarge, 413, 'document_too_large')

  const id = options.documentId ?? uid('doc')
  return requestJson<SavedCloudDocument>(`/api/cv/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...encrypted, name: options.name }),
  })
}

export async function getCloudDocument(id: string): Promise<CloudDocumentPayload> {
  return requestJson<CloudDocumentPayload>(`/api/cv/${encodeURIComponent(id)}/download`)
}

export async function deleteCloudDocument(id: string): Promise<void> {
  await requestJson<{ ok: true }>(`/api/cv/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

async function decryptDocument(
  payload: CloudDocumentPayload,
  passphrase: string,
): Promise<BackupDocument> {
  let document: BackupDocument
  try {
    document = await decryptBackup<BackupDocument>(payload, passphrase)
  } catch {
    throw new CloudBackupError(t('backup.errPassphrase'), 400, 'decrypt_failed')
  }

  if (
    !document ||
    typeof document !== 'object' ||
    !document.data?.personal ||
    !Array.isArray(document.data.sections)
  ) {
    throw new CloudBackupError(t('backup.errNotDocument'), 400, 'invalid_document')
  }
  return document
}

/**
 * Restore is still "add a new local draft", never an overwrite. It counts
 * against the 30-draft soft cap like every other new draft (T4 closes the T2
 * gap where a restore could create a 31st): at the cap it refuses before the
 * network call and says which action frees a slot.
 */
export async function restoreCloudDocument(id: string, passphrase: string): Promise<string> {
  const state = useResumeStore.getState()
  if (!canAddVersion(state.versions.length)) {
    throw new CloudBackupError(
      t('backup.errDraftLimit', { limit: VERSION_SOFT_CAP }),
      409,
      'draft_limit',
    )
  }

  const payload = await getCloudDocument(id)
  const document = await decryptDocument(payload, passphrase)
  const theme: ThemeConfig = { ...DEFAULT_THEME, ...(document.theme ?? {}) }
  const base = `${document.name || payload.name || t('backup.defaultName')} (restored)`
  const name = uniqueVersionName(
    base,
    useResumeStore.getState().versions.map((version) => version.name),
  )
  useResumeStore.getState().importResume(document.data, theme, name)
  return name
}

/**
 * Download is a decrypted JSON copy on this device — useful before deleting a
 * cloud copy, since the ciphertext alone would need this app to reopen it.
 */
export async function downloadCloudDocumentJson(id: string, passphrase: string): Promise<string> {
  const payload = await getCloudDocument(id)
  const document = await decryptDocument(payload, passphrase)
  const portable = {
    app: 'cv-builder' as const,
    schemaVersion: 1 as const,
    exportedAt: new Date().toISOString(),
    personal: document.data.personal,
    sections: document.data.sections,
    theme: { ...DEFAULT_THEME, ...(document.theme ?? {}) },
  }
  const filename = `${safeFilename(document.data.personal.fullName || document.name)}.json`
  downloadFile(filename, JSON.stringify(portable, null, 2))
  return filename
}

/* ------------------------------------------------------------------ */
/* Pre-T4 single-copy wrappers                                         */
/* ------------------------------------------------------------------ */

/**
 * The four original functions stay as they are, talking to the legacy
 * endpoints (`id='legacy'`). Nothing in the new account page calls them, but a
 * cached build and the existing tests still do, and the Worker keeps those
 * paths working.
 */

export async function getBackupMeta(): Promise<BackupMeta> {
  return requestJson<BackupMeta>('/api/cv')
}

export async function saveEncryptedBackup(passphrase: string): Promise<BackupMeta> {
  const document = backupDocumentForVersion(useResumeStore.getState())
  const encrypted = await encryptBackup(document, passphrase)

  const tooLarge = backupTooLargeMessage(encrypted.ciphertext.length)
  if (tooLarge) throw new CloudBackupError(tooLarge, 413, 'document_too_large')

  const result = await requestJson<{ updatedAt: number; name: string }>('/api/cv', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...encrypted, name: document.name }),
  })
  return { exists: true, name: result.name, updatedAt: result.updatedAt, version: 1 }
}

export async function restoreEncryptedBackup(passphrase: string): Promise<string> {
  if (!canAddVersion(useResumeStore.getState().versions.length)) {
    throw new CloudBackupError(
      t('backup.errDraftLimit', { limit: VERSION_SOFT_CAP }),
      409,
      'draft_limit',
    )
  }

  const payload = await requestJson<CloudDocumentPayload>('/api/cv/download')
  const document = await decryptDocument(payload, passphrase)
  const theme: ThemeConfig = { ...DEFAULT_THEME, ...(document.theme ?? {}) }
  const name = `${document.name || payload.name || 'Resume'} (restored)`
  useResumeStore.getState().importResume(document.data, theme, name)
  return name
}

export async function deleteEncryptedBackup(): Promise<void> {
  await requestJson<{ ok: true }>('/api/cv', { method: 'DELETE' })
}
