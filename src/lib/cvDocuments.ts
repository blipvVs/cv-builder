/**
 * Shared contract for the multi-document cloud API.
 *
 * Keep this file dependency-free: `worker/index.ts` imports it directly (no
 * `@/` alias, no browser or Workers globals), and the browser imports the same
 * route parser, limits and SQL so the two sides cannot drift. It is not a
 * database layer — the Worker owns `env.DB`; what lives here is the vocabulary.
 */

import {
  MAX_BACKUP_CIPHERTEXT_LENGTH,
  MAX_DOCUMENTS_PER_USER,
  MAX_DOCUMENT_NAME_LENGTH,
  MAX_TOTAL_CIPHERTEXT_LENGTH,
} from './backupLimits'

/** The id the pre-T4 single backup is migrated under, per account. */
export const LEGACY_DOCUMENT_ID = 'legacy'

/** Ids with a meaning of their own; they must never be treated as a document. */
export const RESERVED_DOCUMENT_IDS: readonly string[] = ['list', 'download']

/**
 * One URL segment. Anything else is answered 404, not 400: a malformed id must
 * not tell a caller whether a well-formed one exists.
 */
const DOCUMENT_ID = /^[A-Za-z0-9_-]{1,64}$/

export function isDocumentId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    DOCUMENT_ID.test(value) &&
    !RESERVED_DOCUMENT_IDS.includes(value)
  )
}

/**
 * The document name is a plain label and is stored unencrypted (D2). Empty
 * input becomes null so the list can fall back to a neutral name; the length
 * cap keeps a hostile body from storing an arbitrary blob in a text column.
 */
export function normalizeDocumentName(
  value: unknown,
  maxLength = MAX_DOCUMENT_NAME_LENGTH,
): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLength) : null
}

export interface CvDocumentRow {
  id: string
  ciphertext: string
  iv: string
  salt: string
  name: string | null
  version: number
  created_at: number
  updated_at: number
}

export interface CvDocumentMeta {
  id: string
  name: string | null
  version: number
  createdAt: number
  updatedAt: number
  /** Base64 characters of ciphertext — never the ciphertext itself. */
  size: number
}

export interface CvDocumentListResponse {
  documents: CvDocumentMeta[]
  limits: {
    maxDocuments: number
    maxDocumentCharacters: number
    maxTotalCharacters: number
  }
  usage: { documents: number; characters: number }
  legacyMigration: LegacyMigrationState
}

export type LegacyMigrationState = 'done' | 'failed' | 'not-needed'

/**
 * Route order is the whole contract. `/api/cv/list` is checked before
 * `/api/cv/:id`, and `/api/cv/:id/download` before `/api/cv/:id`, so `list`
 * and `download` can never be read as ids.
 */
export type CvRoute =
  | { kind: 'list' }
  | { kind: 'legacy' }
  | { kind: 'legacy-download' }
  | { kind: 'document'; id: string }
  | { kind: 'download'; id: string }
  | { kind: 'invalid' }

export function parseCvRoute(pathname: string): CvRoute | null {
  if (pathname === '/api/cv') return { kind: 'legacy' }
  if (pathname === '/api/cv/download') return { kind: 'legacy-download' }
  if (pathname === '/api/cv/list') return { kind: 'list' }
  if (!pathname.startsWith('/api/cv/')) return null

  const rest = pathname.slice('/api/cv/'.length)
  if (rest.endsWith('/download')) {
    const id = rest.slice(0, -'/download'.length)
    return isDocumentId(id) ? { kind: 'download', id } : { kind: 'invalid' }
  }
  return isDocumentId(rest) ? { kind: 'document', id: rest } : { kind: 'invalid' }
}

/**
 * Status codes for the machine-readable `code` field. The browser chooses its
 * advice from `code`, never by comparing English sentences.
 */
export const CV_ERROR_STATUS = {
  invalid_payload: 400,
  unauthorized: 401,
  not_found: 404,
  document_limit: 409,
  document_too_large: 413,
  total_too_large: 413,
  storage_not_ready: 503,
} as const

export type CvErrorCode = keyof typeof CV_ERROR_STATUS

export interface CvErrorBody {
  error: string
  code: CvErrorCode
}

export function cvErrorBody(code: CvErrorCode, error: string): CvErrorBody {
  return { error, code }
}

/**
 * `size` is computed by SQLite as `length(ciphertext)` so the list never has to
 * carry the payload to the browser just to show a number.
 */
export const SQL_LIST_DOCUMENTS =
  'SELECT id, name, version, created_at, updated_at, length(ciphertext) AS size ' +
  'FROM cv_documents WHERE user_id = ? ORDER BY updated_at DESC'

export const SQL_DOCUMENT_BY_ID =
  'SELECT ciphertext, iv, salt, name, version, created_at, updated_at ' +
  'FROM cv_documents WHERE user_id = ? AND id = ?'

export const SQL_DOCUMENT_META_BY_ID =
  'SELECT id, name, version, created_at, updated_at, length(ciphertext) AS size ' +
  'FROM cv_documents WHERE user_id = ? AND id = ?'

export const SQL_DOCUMENT_USAGE =
  'SELECT COUNT(*) AS count, COALESCE(SUM(length(ciphertext)), 0) AS characters ' +
  'FROM cv_documents WHERE user_id = ?'

export const SQL_DOCUMENT_SAME_ID_SIZE =
  'SELECT length(ciphertext) AS size FROM cv_documents WHERE user_id = ? AND id = ?'

export const SQL_DELETE_DOCUMENT = 'DELETE FROM cv_documents WHERE user_id = ? AND id = ?'

export const SQL_LEGACY_DOCUMENT =
  "SELECT name, version, updated_at FROM cv_documents WHERE user_id = ? AND id = 'legacy'"

export const SQL_LEGACY_DOCUMENT_DATA =
  "SELECT ciphertext, iv, salt, version, name, updated_at FROM cv_documents " +
  "WHERE user_id = ? AND id = 'legacy'"

/**
 * Insert-or-replace in one statement, with both ceilings inside the same
 * `WHERE`. Two simultaneous saves cannot both pass: SQLite evaluates the count
 * and the sum while holding the write lock.
 *
 * The `id <> ?2` exclusions are what makes replacing a copy legal at the count
 * limit — the copy being replaced must not count against itself.
 *
 * Placeholders: 1 user_id, 2 id, 3 ciphertext, 4 iv, 5 salt, 6 name,
 * 7 created_at, 8 updated_at, 9 max documents, 10 max total characters.
 */
export const SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS =
  'INSERT INTO cv_documents ' +
  '(user_id, id, ciphertext, iv, salt, name, version, created_at, updated_at) ' +
  'SELECT ?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?8 ' +
  'WHERE (SELECT COUNT(*) FROM cv_documents WHERE user_id = ?1 AND id <> ?2) < ?9 ' +
  'AND (SELECT COALESCE(SUM(length(ciphertext)), 0) FROM cv_documents ' +
  'WHERE user_id = ?1 AND id <> ?2) + length(?3) <= ?10 ' +
  'ON CONFLICT(user_id, id) DO UPDATE SET ' +
  'ciphertext = excluded.ciphertext, iv = excluded.iv, salt = excluded.salt, ' +
  'name = COALESCE(excluded.name, cv_documents.name), ' +
  'version = cv_documents.version + 1, updated_at = excluded.updated_at'

export const CV_DOCUMENT_LIMITS = {
  maxDocuments: MAX_DOCUMENTS_PER_USER,
  maxDocumentCharacters: MAX_BACKUP_CIPHERTEXT_LENGTH,
  maxTotalCharacters: MAX_TOTAL_CIPHERTEXT_LENGTH,
} as const

/**
 * The old single-copy table, kept readable during the T4 transition. The Worker
 * falls back to it whenever `cv_documents` has no `legacy` row, so a failed
 * lazy migration never hides somebody's only backup.
 */
export const SQL_LEGACY_BACKUP =
  'SELECT name, version, updated_at FROM cv_backups WHERE user_id = ?'

/**
 * Rows the lazy migration still has to copy: ones never migrated, plus ones the
 * old Worker wrote *after* a rollout — during a rollback, `cv_backups` moves
 * ahead and `cv_documents` would otherwise keep shadowing the newer copy.
 *
 * The sentinel matters: when `cv_documents` has no `legacy` row for this user,
 * comparing against a huge number keeps the row out of the result, so a copy
 * somebody deleted cannot come back through this path.
 *
 * Placeholders: 1 user_id, 2 document id (`legacy`).
 */
export const SQL_LEGACY_NEEDS_SYNC =
  'SELECT b.ciphertext, b.iv, b.salt, b.version, b.name, b.updated_at ' +
  'FROM cv_backups b WHERE b.user_id = ? ' +
  'AND (b.migrated_at IS NULL OR b.updated_at > COALESCE(' +
  '(SELECT d.updated_at FROM cv_documents d WHERE d.user_id = b.user_id AND d.id = ?), ' +
  '9223372036854775807))'

/**
 * One copy of the old row into `cv_documents`, safe to run twice.
 *
 * `DO NOTHING` on the first migration is what makes the migration idempotent;
 * `DO UPDATE ... WHERE` only fires when the old row is genuinely newer than the
 * stored copy, which is the rollback case above. `created_at` is never touched
 * on an update, so the list keeps the date the copy first appeared.
 *
 * Placeholders: 1 user_id, 2 id, 3 ciphertext, 4 iv, 5 salt, 6 name, 7 version,
 * 8 created_at, 9 updated_at.
 */
export const SQL_UPSERT_LEGACY_DOCUMENT =
  'INSERT INTO cv_documents ' +
  '(user_id, id, ciphertext, iv, salt, name, version, created_at, updated_at) ' +
  'SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9 ' +
  'ON CONFLICT(user_id, id) DO UPDATE SET ' +
  'ciphertext = excluded.ciphertext, iv = excluded.iv, salt = excluded.salt, ' +
  'name = COALESCE(excluded.name, cv_documents.name), ' +
  'version = excluded.version, updated_at = excluded.updated_at ' +
  'WHERE excluded.updated_at > cv_documents.updated_at'

export const SQL_LEGACY_BACKUP_DATA =
  'SELECT ciphertext, iv, salt, version, name, updated_at FROM cv_backups WHERE user_id = ?'
