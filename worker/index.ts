import { env } from 'cloudflare:workers'
import { betterAuth } from 'better-auth'
import { APIError } from 'better-auth/api'
import { magicLink } from 'better-auth/plugins'
import { getMigrations } from 'better-auth/db/migration'
import {
  MAX_BACKUP_REQUEST_BYTES,
  checkBackupPayload,
  checkDocumentQuota,
  documentLimitMessage,
  requestTooLargeMessage,
} from '../src/lib/backupLimits'
import {
  CV_DOCUMENT_LIMITS,
  LEGACY_DOCUMENT_ID,
  SQL_DELETE_DOCUMENT,
  SQL_DOCUMENT_BY_ID,
  SQL_DOCUMENT_META_BY_ID,
  SQL_DOCUMENT_SAME_ID_SIZE,
  SQL_DOCUMENT_USAGE,
  SQL_LEGACY_BACKUP,
  SQL_LEGACY_BACKUP_DATA,
  SQL_LEGACY_DOCUMENT,
  SQL_LEGACY_DOCUMENT_DATA,
  SQL_LEGACY_NEEDS_SYNC,
  SQL_LIST_DOCUMENTS,
  SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS,
  SQL_UPSERT_LEGACY_DOCUMENT,
  cvErrorBody,
  normalizeDocumentName,
  parseCvRoute,
  type CvErrorCode,
  type LegacyMigrationState,
} from '../src/lib/cvDocuments'
import { readJsonWithinLimit } from '../src/lib/requestBody'
import {
  CSP_REPORT_LIMIT_BYTES,
  parseCspReport,
  type CspReportSummary,
} from '../src/lib/cspReport'
import { fetchStaticAsset, type StaticAssetsBinding } from '../src/lib/assetFallback'
import { wwwRedirect } from '../src/lib/canonicalHost'
import { loginErrorPath } from '../src/lib/loginErrorPath'

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database
      BETTER_AUTH_SECRET: string
      BETTER_AUTH_URL: string
      APP_URL?: string
      TRUSTED_ORIGINS?: string
      MIGRATION_SECRET?: string
      RESEND_API_KEY?: string
      EMAIL_FROM?: string
      GOOGLE_CLIENT_ID?: string
      GOOGLE_CLIENT_SECRET?: string
      GITHUB_CLIENT_ID?: string
      GITHUB_CLIENT_SECRET?: string
      LINKEDIN_CLIENT_ID?: string
      LINKEDIN_CLIENT_SECRET?: string
      /** Workers static assets (`assets` in wrangler.toml). Absent in a bare test harness. */
      ASSETS?: StaticAssetsBinding
    }
  }
}

/**
 * Removes every encrypted backup row that belongs to `userId`, from both the
 * pre-T4 table and the multi-document table.
 *
 * Called from the better-auth user-delete hook. It throws when the purge
 * cannot be proven, because account deletion must fail closed: an account
 * that no longer exists must never leave a ciphertext row behind. A table that
 * does not exist yet is skipped — there is nothing to purge there — but a table
 * that exists and survives the delete aborts the account deletion.
 */
async function purgeUserBackups(userId: string): Promise<number> {
  if (!env.DB) {
    throw new Error(
      'Cannot delete the account: D1 binding "DB" is missing, so encrypted backups cannot be purged.',
    )
  }

  let purged = 0
  for (const table of ['cv_backups', 'cv_documents']) {
    const exists = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    )
      .bind(table)
      .first<{ name: string }>()
    if (!exists) continue

    const result = await env.DB.prepare(`DELETE FROM ${table} WHERE user_id = ?`)
      .bind(userId)
      .run()
    purged += result.meta.changes ?? 0

    // Read back instead of trusting the write result: if a row survived, abort
    // the account deletion rather than report success over leftover data.
    const remaining = await env.DB.prepare(
      `SELECT COUNT(*) AS count FROM ${table} WHERE user_id = ?`,
    )
      .bind(userId)
      .first<{ count: number }>()
    if ((remaining?.count ?? 0) !== 0) {
      throw new Error(
        'Cannot delete the account: encrypted backups could not be purged.',
      )
    }
  }

  return purged
}

/**
 * Fail-closed wrapper used by the delete hooks: a purge that cannot be proven
 * becomes a JSON 500 the client can show, and the account deletion stops.
 */
async function purgeBackupsOrFail(userId: string) {
  try {
    return await purgeUserBackups(userId)
  } catch (error) {
    console.error('cv_backups purge failed during account deletion', error)
    throw new APIError('INTERNAL_SERVER_ERROR', {
      message:
        'Account deletion was stopped because the encrypted backup could not be removed. Nothing was deleted; please retry.',
      code: 'BACKUP_PURGE_FAILED',
    })
  }
}

function socialProviders() {
  return {
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
    ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? {
          github: {
            clientId: env.GITHUB_CLIENT_ID,
            clientSecret: env.GITHUB_CLIENT_SECRET,
          },
        }
      : {}),
    ...(env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET
      ? {
          linkedin: {
            clientId: env.LINKEDIN_CLIENT_ID,
            clientSecret: env.LINKEDIN_CLIENT_SECRET,
          },
        }
      : {}),
  }
}

async function sendEmail(input: { to: string; subject: string; html: string }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new Error('Email delivery is not configured.')
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
    }),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Email delivery failed (${response.status}). ${detail}`)
  }
}

export const auth = betterAuth({
  appName: 'cv-builder',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: env.DB,
  trustedOrigins: (env.TRUSTED_ORIGINS ?? env.BETTER_AUTH_URL)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  socialProviders: socialProviders(),
  emailAndPassword: {
    enabled: false,
  },
  user: {
    deleteUser: {
      enabled: true,
      // Runs at the top of the /delete-user endpoint, before sessions and
      // linked accounts are touched. A purge failure therefore aborts the
      // whole deletion and leaves the account usable for a retry, while the
      // database hook below still covers deletions that bypass the endpoint.
      beforeDelete: async (user) => {
        await purgeBackupsOrFail(user.id)
      },
    },
  },
  databaseHooks: {
    user: {
      delete: {
        // Runs before the user row is removed. Throwing aborts the deletion
        // (better-auth returns an error), which keeps the rule fail-closed:
        // cv_backups rows must never outlive the account they belong to.
        before: async (user) => {
          await purgeBackupsOrFail(user.id)
        },
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      '/get-session': { window: 60, max: 300 },
      '/sign-in/*': { window: 60, max: 20 },
      '/sign-up/*': { window: 60, max: 10 },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ['cf-connecting-ip'],
    },
    defaultCookieAttributes: {
      sameSite: 'lax',
      secure: env.BETTER_AUTH_URL.startsWith('https://'),
      httpOnly: true,
    },
  },
  plugins: [
    magicLink({
      expiresIn: 60 * 10,
      sendMagicLink: async ({ email, url }) => {
        await sendEmail({
          to: email,
          subject: 'Your cv-builder sign-in link',
          html: `
            <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#141a21">
              <p style="font-family:monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#1e3a5f">cv-builder</p>
              <h1 style="font-size:26px;line-height:1.2;margin:18px 0 12px">Sign in without a password</h1>
              <p style="font-size:14px;line-height:1.7;color:#4b5560">Click the button below to open your account. The link expires in 10 minutes and can only be used once.</p>
              <p style="margin:26px 0">
                <a href="${url}" style="display:inline-block;background:#1e3a5f;color:#fff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:600;font-size:14px">Open cv-builder</a>
              </p>
              <p style="font-size:12px;line-height:1.6;color:#6b7077">If you did not request this email, you can ignore it. Your CV stays in your browser; this link only creates a session.</p>
            </div>
          `,
        })
      },
    }),
  ],
})

function allowedOrigins() {
  return (env.TRUSTED_ORIGINS ?? env.BETTER_AUTH_URL)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function withCors(response: Response, request: Request) {
  const origin = request.headers.get('Origin')
  if (origin && allowedOrigins().includes(origin)) {
    const headers = new Headers(response.headers)
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Credentials', 'true')
    headers.append('Vary', 'Origin')
    return new Response(response.body, { status: response.status, headers })
  }
  return response
}

async function ensureAppTables() {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS cv_backups (
      user_id TEXT PRIMARY KEY,
      ciphertext TEXT NOT NULL,
      iv TEXT NOT NULL,
      salt TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      name TEXT,
      updated_at INTEGER NOT NULL
    )`,
  ).run()
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS csp_reports (
      directive TEXT NOT NULL,
      blocked_origin TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 1,
      first_seen INTEGER NOT NULL,
      last_seen INTEGER NOT NULL,
      PRIMARY KEY (directive, blocked_origin)
    )`,
  ).run()
}

/**
 * CSP reports are telemetry, not content. The parsing and the privacy rules
 * live in `src/lib/cspReport.ts` so a test can drive them; the comment there
 * lists what is kept and what is never read. What stays here is only the
 * streaming read, which needs a `Request`.
 */
function readBodyWithinLimit(request: Request, limit: number): Promise<string | null> {
  return (async () => {
    if (!request.body) return null
    const reader = request.body.getReader()
    const decoder = new TextDecoder()
    let text = ''
    let total = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value) continue
        total += value.byteLength
        if (total > limit) {
          await reader.cancel().catch(() => undefined)
          return null
        }
        text += decoder.decode(value, { stream: true })
      }
      text += decoder.decode()
      return text
    } catch {
      await reader.cancel().catch(() => undefined)
      return null
    }
  })()
}

async function recordCspReport(report: CspReportSummary) {
  if (!env.DB) return
  const now = Date.now()
  try {
    await env.DB.prepare(
      `INSERT INTO csp_reports (directive, blocked_origin, count, first_seen, last_seen)
       VALUES (?, ?, 1, ?, ?)
       ON CONFLICT(directive, blocked_origin) DO UPDATE SET
         count = csp_reports.count + 1,
         last_seen = excluded.last_seen`,
    )
      .bind(report.directive, report.blockedOrigin, now, now)
      .run()
  } catch (error) {
    // Missing table, quota, misconfigured binding: never surface it to the
    // browser. The dry-run/report window can be empty; that is acceptable.
    console.warn(
      'csp report not recorded',
      error instanceof Error ? error.name : 'unknown error',
    )
  }
}

async function handleCspReport(request: Request) {
  const raw = await readBodyWithinLimit(request, CSP_REPORT_LIMIT_BYTES)
  if (!raw) return
  const report = parseCspReport(raw)
  if (!report) return
  await recordCspReport(report)
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function sessionFor(request: Request) {
  return auth.api.getSession({ headers: request.headers })
}

/* ------------------------------------------------------------------ */
/* Multi-document cloud copies (T4)                                    */
/* ------------------------------------------------------------------ */

interface CvDocumentDataRow {
  ciphertext: string
  iv: string
  salt: string
  name: string | null
  version: number
  created_at: number
  updated_at: number
}

interface CvDocumentMetaRow {
  id: string
  name: string | null
  version: number
  created_at: number
  updated_at: number
  size: number
}

interface CvUsageRow {
  count: number
  characters: number
}

interface LegacyBackupDataRow {
  ciphertext: string
  iv: string
  salt: string
  name: string | null
  version: number
  updated_at: number
}

const STORAGE_NOT_READY =
  'Cloud copies are not available yet: the database migration has not run. No local draft was changed.'

/**
 * The migration creates the table; `ensureAppTables()` deliberately does not.
 * A missing table is a 503 on the new endpoints and a no-op on the legacy ones,
 * so deploying the Worker before the schema never breaks the old backup.
 */
async function cvDocumentsTableExists(): Promise<boolean> {
  const row = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'cv_documents'",
  ).first<{ name: string }>()
  return Boolean(row)
}

async function documentUsage(userId: string): Promise<CvUsageRow> {
  const row = await env.DB.prepare(SQL_DOCUMENT_USAGE)
    .bind(userId)
    .first<CvUsageRow>()
  return { count: row?.count ?? 0, characters: row?.characters ?? 0 }
}

async function existingDocumentSize(userId: string, id: string): Promise<number | null> {
  const row = await env.DB.prepare(SQL_DOCUMENT_SAME_ID_SIZE)
    .bind(userId, id)
    .first<{ size: number }>()
  return row ? row.size : null
}

/**
 * Copy the pre-T4 single row into `cv_documents` once, without deleting it.
 *
 * `cv_backups` is only marked (`migrated_at`), never removed (D10): a Worker
 * rollback reads that table, and a missing row would look like every customer's
 * backup vanished. The insert is `DO NOTHING`, so a retry after a partial
 * failure cannot duplicate the copy.
 */
async function migrateLegacyBackup(userId: string): Promise<LegacyMigrationState> {
  const legacy = await env.DB.prepare(SQL_LEGACY_NEEDS_SYNC)
    .bind(userId, LEGACY_DOCUMENT_ID)
    .first<LegacyBackupDataRow>()
  if (!legacy) return 'not-needed'

  const now = Date.now()
  try {
    // batch() is one implicit transaction: either both statements apply or
    // neither does. A missed optimistic lock update leaves the row unmarked,
    // which the next request simply retries.
    await env.DB.batch([
      env.DB.prepare(SQL_UPSERT_LEGACY_DOCUMENT).bind(
        userId,
        LEGACY_DOCUMENT_ID,
        legacy.ciphertext,
        legacy.iv,
        legacy.salt,
        legacy.name,
        legacy.version,
        legacy.updated_at,
        legacy.updated_at,
      ),
      env.DB.prepare(
        'UPDATE cv_backups SET migrated_at = ? WHERE user_id = ? AND updated_at = ?',
      ).bind(now, userId, legacy.updated_at),
    ])
  } catch (error) {
    console.error('legacy backup migration failed', error)
    return 'failed'
  }

  const check = await env.DB.prepare(
    "SELECT 1 AS ok FROM cv_documents WHERE user_id = ? AND id = 'legacy'",
  )
    .bind(userId)
    .first<{ ok: number }>()
  return check ? 'done' : 'failed'
}

type StoreResult =
  | { ok: true; row: CvDocumentMetaRow }
  | { ok: false; status: number; code: CvErrorCode; error: string }

/**
 * Insert or replace one document. The ceilings are evaluated inside the same
 * SQL statement that writes (see `SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS`), so a
 * second request cannot squeeze in between a check and an insert.
 *
 * When the statement writes nothing, this reads the account back only to pick
 * the right message (409 vs 413). If the numbers now fit — the earlier failure
 * was a lost race — it retries once.
 */
async function storeDocument(input: {
  userId: string
  id: string
  ciphertext: string
  iv: string
  salt: string
  name: string | null
  now: number
}): Promise<StoreResult> {
  const write = () =>
    env.DB.prepare(SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS)
      .bind(
        input.userId,
        input.id,
        input.ciphertext,
        input.iv,
        input.salt,
        input.name,
        input.now,
        input.now,
        CV_DOCUMENT_LIMITS.maxDocuments,
        CV_DOCUMENT_LIMITS.maxTotalCharacters,
      )
      .run()

  let changes = (await write()).meta.changes ?? 0

  if (!changes) {
    const usage = await documentUsage(input.userId)
    const existing = await existingDocumentSize(input.userId, input.id)
    const verdict = checkDocumentQuota({
      documentCount: usage.count,
      isUpdate: existing !== null,
      totalCharacters: usage.characters,
      existingCharacters: existing ?? 0,
      incomingCharacters: input.ciphertext.length,
    })
    if (!verdict.ok) {
      return { ok: false, status: verdict.status, code: verdict.code, error: verdict.error }
    }
    changes = (await write()).meta.changes ?? 0
  }

  if (!changes) {
    return {
      ok: false,
      status: 409,
      code: 'document_limit',
      error: documentLimitMessage(),
    }
  }

  const row = await env.DB.prepare(SQL_DOCUMENT_META_BY_ID)
    .bind(input.userId, input.id)
    .first<CvDocumentMetaRow>()
  if (!row) {
    return { ok: false, status: 503, code: 'storage_not_ready', error: STORAGE_NOT_READY }
  }
  return { ok: true, row }
}

function documentMeta(row: CvDocumentMetaRow) {
  return {
    id: row.id,
    name: row.name,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    size: row.size,
  }
}

/** The pre-T4 single-row upsert, used verbatim when the schema is not migrated. */
async function writeLegacyBackup(input: {
  userId: string
  ciphertext: string
  iv: string
  salt: string
  name: string
  now: number
}) {
  return env.DB.prepare(
    `INSERT INTO cv_backups (user_id, ciphertext, iv, salt, version, name, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       ciphertext = excluded.ciphertext,
       iv = excluded.iv,
       salt = excluded.salt,
       version = cv_backups.version + 1,
       name = excluded.name,
       updated_at = excluded.updated_at`,
  )
    .bind(input.userId, input.ciphertext, input.iv, input.salt, input.name, input.now)
    .run()
}

/** Stores a legacy PUT in the old table too, so a Worker rollback sees it. */
async function mirrorLegacyBackup(input: {
  userId: string
  ciphertext: string
  iv: string
  salt: string
  name: string
  now: number
}) {
  try {
    await writeLegacyBackup(input)
  } catch (error) {
    // The new row is authoritative; a stale mirror only matters after rollback.
    console.warn('legacy mirror write failed', error)
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    // Apex is canonical. www gets a permanent redirect before anything else —
    // ahead of the assets layer — so it never renders a second copy of the app
    // or splits the session cookie. 301 for GET/HEAD, 308 for other methods so
    // a future POST is not silently turned into a GET.
    const redirect = wwwRedirect(url)
    if (redirect) {
      return Response.redirect(
        redirect.toString(),
        request.method === 'GET' || request.method === 'HEAD' ? 301 : 308,
      )
    }

    // One Worker serves the whole apex: everything that is not /api/* is the
    // built site uploaded as Workers static assets (this layer also applies
    // public/_headers and the SPA fallback for /app and deep links). Without
    // the binding, for example in a bare local harness, the request keeps the
    // old /api-only behaviour below.
    const assetResponse = await fetchStaticAsset(request, env.ASSETS)
    if (assetResponse) return assetResponse

    // Fire-and-forget telemetry: this route must never answer 5xx, even when
    // D1 is missing or the body is hostile. It is handled before the binding
    // guard for exactly that reason.
    if (url.pathname === '/api/csp-report') {
      if (request.method === 'POST') {
        try {
          await handleCspReport(request)
        } catch (error) {
          console.warn(
            'csp report dropped',
            error instanceof Error ? error.name : 'unknown error',
          )
        }
      }
      return new Response(null, { status: 204 })
    }

    // The Worker reads `env.DB`. A mismatched binding name in wrangler.toml
    // (for example `binding = "cv_builder_auth"`) would silently break every
    // auth and backup request, so fail with an actionable message instead.
    if (!env.DB) {
      return json(
        {
          error:
            'D1 binding "DB" is missing. Set [[d1_databases]] binding = "DB" in wrangler.toml.',
        },
        500,
      )
    }

    if (request.method === 'OPTIONS') {
      const origin = request.headers.get('Origin')
      if (!origin || !allowedOrigins().includes(origin)) {
        return new Response(null, { status: 403 })
      }
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          Vary: 'Origin',
        },
      })
    }

    if (url.pathname === '/api/health') {
      return withCors(json({ ok: true, service: 'cv-builder-auth' }), request)
    }

    if (url.pathname === '/api/auth/capabilities') {
      return withCors(
        json({
          providers: {
            google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
            github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
            linkedin: Boolean(env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET),
          },
          magicLink: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
        }),
        request,
      )
    }

    // Everything under /api/cv is one contract: the multi-document endpoints
    // plus the pre-T4 single-copy paths, which keep answering in the old shape
    // so a cached old build cannot break. Route order lives in parseCvRoute.
    if (url.pathname === '/api/cv' || url.pathname.startsWith('/api/cv/')) {
      const route = parseCvRoute(url.pathname)
      if (!route) return withCors(json({ error: 'Not found' }, 404), request)

      const session = await sessionFor(request)
      if (!session?.user) {
        return withCors(json(cvErrorBody('unauthorized', 'Sign in first.'), 401), request)
      }
      const userId = session.user.id
      const method = request.method

      const notFound = () =>
        withCors(json(cvErrorBody('not_found', 'No such document.'), 404), request)
      const methodNotAllowed = () =>
        withCors(json({ error: 'Method not allowed.' }, 405), request)
      const storageNotReady = () =>
        withCors(json(cvErrorBody('storage_not_ready', STORAGE_NOT_READY), 503), request)

      // A malformed or reserved id is indistinguishable from a missing one:
      // 404 for every account, so existence never leaks.
      if (route.kind === 'invalid') return notFound()

      const ready = await cvDocumentsTableExists()

      if (route.kind === 'list') {
        if (method !== 'GET') return methodNotAllowed()
        if (!ready) return storageNotReady()
        const legacyMigration = await migrateLegacyBackup(userId)
        const rows = await env.DB.prepare(SQL_LIST_DOCUMENTS)
          .bind(userId)
          .all<CvDocumentMetaRow>()
        const usage = await documentUsage(userId)
        return withCors(
          json({
            documents: (rows.results ?? []).map(documentMeta),
            limits: CV_DOCUMENT_LIMITS,
            usage: { documents: usage.count, characters: usage.characters },
            legacyMigration,
          }),
          request,
        )
      }

      if (route.kind === 'legacy') {
        if (method === 'GET') {
          let row: { name: string | null; version: number; updated_at: number } | null = null
          if (ready) {
            await migrateLegacyBackup(userId)
            row = await env.DB.prepare(SQL_LEGACY_DOCUMENT)
              .bind(userId)
              .first<{ name: string | null; version: number; updated_at: number }>()
          }
          // Fallback while a migration has not happened (or failed): the old
          // row is still the only copy the person can see.
          if (!row) {
            row = await env.DB.prepare(SQL_LEGACY_BACKUP)
              .bind(userId)
              .first<{ name: string | null; version: number; updated_at: number }>()
          }
          return withCors(
            json(
              row
                ? { exists: true, name: row.name, version: row.version, updatedAt: row.updated_at }
                : { exists: false },
            ),
            request,
          )
        }

        if (method === 'PUT') {
          const read = await readJsonWithinLimit(request, MAX_BACKUP_REQUEST_BYTES)
          if (!read.ok) {
            return read.reason === 'too_large'
              ? withCors(
                  json(cvErrorBody('document_too_large', requestTooLargeMessage()), 413),
                  request,
                )
              : withCors(json(cvErrorBody('invalid_payload', 'Invalid JSON.'), 400), request)
          }
          const body = read.value as {
            ciphertext?: unknown
            iv?: unknown
            salt?: unknown
            name?: unknown
          }

          // Shared with the browser, which measures before uploading: 413 means
          // "valid ciphertext, too big" and carries advice; 400 means the payload
          // is not an encrypted backup at all.
          const payload = checkBackupPayload(body)
          if (!payload.ok) {
            return withCors(
              json(
                cvErrorBody(
                  payload.status === 413 ? 'document_too_large' : 'invalid_payload',
                  payload.error,
                ),
                payload.status,
              ),
              request,
            )
          }

          const name = normalizeDocumentName(body.name) ?? 'Encrypted backup'
          const now = Date.now()

          if (ready) {
            const stored = await storeDocument({
              userId,
              id: LEGACY_DOCUMENT_ID,
              ciphertext: body.ciphertext as string,
              iv: body.iv as string,
              salt: body.salt as string,
              name,
              now,
            })
            if (!stored.ok) {
              return withCors(json(cvErrorBody(stored.code, stored.error), stored.status), request)
            }
            // Keep the old table current: after a Worker rollback it is the
            // only table the previous build can read.
            await mirrorLegacyBackup({
              userId,
              ciphertext: body.ciphertext as string,
              iv: body.iv as string,
              salt: body.salt as string,
              name,
              now,
            })
            return withCors(
              json({ ok: true, updatedAt: now, name, version: stored.row.version }),
              request,
            )
          }

          // Schema not migrated yet: keep the pre-T4 behaviour exactly.
          await writeLegacyBackup({
            userId,
            ciphertext: body.ciphertext as string,
            iv: body.iv as string,
            salt: body.salt as string,
            name,
            now,
          })
          return withCors(json({ ok: true, updatedAt: now, name }), request)
        }

        if (method === 'DELETE') {
          // The old UI knows one copy; it may only remove that one. Deleting
          // every new document here would be a data disaster.
          if (ready) {
            await env.DB.batch([
              env.DB.prepare(SQL_DELETE_DOCUMENT).bind(userId, LEGACY_DOCUMENT_ID),
              env.DB.prepare('DELETE FROM cv_backups WHERE user_id = ?').bind(userId),
            ])
          } else {
            await env.DB.prepare('DELETE FROM cv_backups WHERE user_id = ?').bind(userId).run()
          }
          return withCors(json({ ok: true }), request)
        }

        return methodNotAllowed()
      }

      if (route.kind === 'legacy-download') {
        if (method !== 'GET') return methodNotAllowed()
        let row: LegacyBackupDataRow | null = null
        if (ready) {
          await migrateLegacyBackup(userId)
          row = await env.DB.prepare(SQL_LEGACY_DOCUMENT_DATA)
            .bind(userId)
            .first<LegacyBackupDataRow>()
        }
        if (!row) {
          row = await env.DB.prepare(SQL_LEGACY_BACKUP_DATA)
            .bind(userId)
            .first<LegacyBackupDataRow>()
        }
        if (!row) return notFound()
        return withCors(
          json({
            exists: true,
            ciphertext: row.ciphertext,
            iv: row.iv,
            salt: row.salt,
            version: row.version,
            name: row.name,
            updatedAt: row.updated_at,
          }),
          request,
        )
      }

      if (!ready) return storageNotReady()

      if (route.kind === 'download') {
        if (method !== 'GET') return methodNotAllowed()
        await migrateLegacyBackup(userId)
        const row = await env.DB.prepare(SQL_DOCUMENT_BY_ID)
          .bind(userId, route.id)
          .first<CvDocumentDataRow>()
        if (!row) return notFound()
        return withCors(
          json({
            exists: true,
            id: route.id,
            ciphertext: row.ciphertext,
            iv: row.iv,
            salt: row.salt,
            version: row.version,
            name: row.name,
            updatedAt: row.updated_at,
          }),
          request,
        )
      }

      // route.kind === 'document'
      if (method === 'PUT') {
        const read = await readJsonWithinLimit(request, MAX_BACKUP_REQUEST_BYTES)
        if (!read.ok) {
          return read.reason === 'too_large'
            ? withCors(
                json(cvErrorBody('document_too_large', requestTooLargeMessage()), 413),
                request,
              )
            : withCors(json(cvErrorBody('invalid_payload', 'Invalid JSON.'), 400), request)
        }
        const body = read.value as {
          ciphertext?: unknown
          iv?: unknown
          salt?: unknown
          name?: unknown
        }

        const payload = checkBackupPayload(body)
        if (!payload.ok) {
          return withCors(
            json(
              cvErrorBody(
                payload.status === 413 ? 'document_too_large' : 'invalid_payload',
                payload.error,
              ),
              payload.status,
            ),
            request,
          )
        }

        // A first visit with an old single backup must see it in the list, and
        // the new copy must count against the same ceilings.
        await migrateLegacyBackup(userId)

        const stored = await storeDocument({
          userId,
          id: route.id,
          ciphertext: body.ciphertext as string,
          iv: body.iv as string,
          salt: body.salt as string,
          name: normalizeDocumentName(body.name),
          now: Date.now(),
        })
        if (!stored.ok) {
          return withCors(json(cvErrorBody(stored.code, stored.error), stored.status), request)
        }

        const usage = await documentUsage(userId)
        return withCors(
          json({
            ok: true,
            id: stored.row.id,
            name: stored.row.name,
            version: stored.row.version,
            createdAt: stored.row.created_at,
            updatedAt: stored.row.updated_at,
            usage: { documents: usage.count, characters: usage.characters },
          }),
          request,
        )
      }

      if (method === 'DELETE') {
        const result = await env.DB.prepare(SQL_DELETE_DOCUMENT)
          .bind(userId, route.id)
          .run()
        let deleted = result.meta.changes ?? 0

        // Deleting the migrated copy from the new list must also remove the
        // old row, or the legacy fallback would quietly bring it back.
        if (route.id === LEGACY_DOCUMENT_ID) {
          const backup = await env.DB.prepare('DELETE FROM cv_backups WHERE user_id = ?')
            .bind(userId)
            .run()
          deleted += backup.meta.changes ?? 0
        }

        if (!deleted) return notFound()
        return withCors(json({ ok: true }), request)
      }

      return methodNotAllowed()
    }

    if (url.pathname === '/api/migrate' && request.method === 'POST') {
      if (!env.MIGRATION_SECRET || request.headers.get('x-migration-secret') !== env.MIGRATION_SECRET) {
        return json({ error: 'Forbidden' }, 403)
      }
      try {
        const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options)
        if (toBeCreated.length === 0 && toBeAdded.length === 0) {
          await ensureAppTables()
          return json({ message: 'No migrations needed.' })
        }
        await runMigrations()
        await ensureAppTables()
        return json({
          message: 'Migrations completed.',
          created: toBeCreated.map((table) => table.table),
          added: toBeAdded.map((table) => table.table),
        })
      } catch (error) {
        return json(
          { error: error instanceof Error ? error.message : 'Migration failed.' },
          500,
        )
      }
    }

    if (url.pathname.startsWith('/api/auth')) {
      // better-auth renders its own bare error page here; a person who just
      // came back from Google deserves our page with a sentence instead.
      if (url.pathname === '/api/auth/error' && request.method === 'GET') {
        return new Response(null, {
          status: 302,
          headers: {
            Location: loginErrorPath(url.searchParams.get('error')),
            'Cache-Control': 'no-store',
          },
        })
      }
      return withCors(await auth.handler(request), request)
    }

    return json({ error: 'Not found' }, 404)
  },
}
