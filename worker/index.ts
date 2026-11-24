import { env } from 'cloudflare:workers'
import { betterAuth } from 'better-auth'
import { APIError } from 'better-auth/api'
import { magicLink } from 'better-auth/plugins'
import { getMigrations } from 'better-auth/db/migration'
import { checkBackupPayload } from '../src/lib/backupLimits'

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
    }
  }
}

/**
 * Removes every encrypted backup row that belongs to `userId`.
 *
 * Called from the better-auth user-delete hook. It throws when the purge
 * cannot be proven, because account deletion must fail closed: an account
 * that no longer exists must never leave a ciphertext row behind. The delete
 * itself is idempotent — a user with no backup row deletes 0 rows and is
 * treated as success.
 */
async function purgeUserBackups(userId: string): Promise<number> {
  if (!env.DB) {
    throw new Error(
      'Cannot delete the account: D1 binding "DB" is missing, so encrypted backups cannot be purged.',
    )
  }

  // A database that has not run /api/migrate yet has no cv_backups table and
  // therefore nothing to purge. Treat that as an empty purge instead of
  // blocking account deletion on a missing table.
  const table = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'cv_backups'",
  ).first<{ name: string }>()
  if (!table) return 0

  const result = await env.DB.prepare('DELETE FROM cv_backups WHERE user_id = ?')
    .bind(userId)
    .run()

  // Read back instead of trusting the write result: if a row survived, abort
  // the account deletion rather than report success over leftover data.
  const remaining = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM cv_backups WHERE user_id = ?',
  )
    .bind(userId)
    .first<{ count: number }>()
  if ((remaining?.count ?? 0) !== 0) {
    throw new Error(
      'Cannot delete the account: encrypted backups could not be purged.',
    )
  }

  return result.meta.changes ?? 0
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
 * CSP reports are telemetry, not content. The rules below are the whole point
 * of the endpoint, so keep them in one place:
 *
 *   - only a directive token and scheme://host are kept
 *   - blocked-uri is reduced to its origin; paths, queries and fragments drop
 *   - data: and blob: are reduced to the scheme, because a blocked data: URI
 *     can be a photo or a whole document
 *   - script-sample, document-uri, referrer, source-file and line numbers are
 *     never read, so page content cannot reach D1 through this path
 *   - no IP, User-Agent or cookies are read or stored
 */
const CSP_REPORT_LIMIT_BYTES = 8 * 1024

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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function pickString(source: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return undefined
}

/** A directive name is a short lowercase token, nothing else. */
function normalizeDirective(value: string | undefined): string {
  if (!value) return 'unknown'
  const token = value.trim().toLowerCase()
  return /^[a-z][a-z0-9-]{0,63}$/.test(token) ? token : 'unknown'
}

/** scheme://host only; never a path, query, fragment or payload. */
function normalizeBlockedOrigin(value: string | undefined): string {
  if (!value) return 'unknown'
  const raw = value.trim()
  const lower = raw.toLowerCase()
  if (['inline', 'eval', 'wasm-eval', 'self', 'none'].includes(lower)) return lower
  if (lower.startsWith('data:')) return 'data:'
  if (lower.startsWith('blob:')) return 'blob:'
  try {
    const parsed = new URL(raw)
    return (parsed.host ? `${parsed.protocol}//${parsed.host}` : parsed.protocol).slice(0, 100)
  } catch {
    return 'unknown'
  }
}

/**
 * Accepts both shapes a browser can send: the legacy `{ "csp-report": {} }`
 * wrapper used by `report-uri`, and the Reporting API array with a `body`.
 */
function parseCspReport(raw: string): { directive: string; blockedOrigin: string } | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }

  const entry = Array.isArray(data) ? data[0] : data
  const top = asRecord(entry)
  if (!top) return null
  const body = asRecord(top['csp-report']) ?? asRecord(top.body) ?? top

  const directive = pickString(body, ['effective-directive', 'effectiveDirective', 'violated-directive', 'violatedDirective'])
  const blocked = pickString(body, ['blocked-uri', 'blockedURL', 'blockedUri'])
  if (!directive && !blocked) return null

  return {
    directive: normalizeDirective(directive),
    blockedOrigin: normalizeBlockedOrigin(blocked),
  }
}

async function recordCspReport(report: { directive: string; blockedOrigin: string }) {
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

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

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
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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

    if (url.pathname === '/api/cv' || url.pathname === '/api/cv/download') {
      const session = await sessionFor(request)
      if (!session?.user) return withCors(json({ error: 'Unauthorized' }, 401), request)

      if (request.method === 'GET' && url.pathname === '/api/cv') {
        const row = await env.DB.prepare(
          'SELECT name, version, updated_at FROM cv_backups WHERE user_id = ?',
        )
          .bind(session.user.id)
          .first<{ name: string | null; version: number; updated_at: number }>()
        return withCors(
          json(
            row
              ? { exists: true, name: row.name, version: row.version, updatedAt: row.updated_at }
              : { exists: false },
          ),
          request,
        )
      }

      if (request.method === 'GET' && url.pathname === '/api/cv/download') {
        const row = await env.DB.prepare(
          'SELECT ciphertext, iv, salt, version, name, updated_at FROM cv_backups WHERE user_id = ?',
        )
          .bind(session.user.id)
          .first<{
            ciphertext: string
            iv: string
            salt: string
            version: number
            name: string | null
            updated_at: number
          }>()
        if (!row) return withCors(json({ error: 'No backup found.' }, 404), request)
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

      if (request.method === 'PUT' && url.pathname === '/api/cv') {
        let body: {
          ciphertext?: unknown
          iv?: unknown
          salt?: unknown
          name?: unknown
        }
        try {
          body = (await request.json()) as typeof body
        } catch {
          return withCors(json({ error: 'Invalid JSON.' }, 400), request)
        }

        // Shared with the browser, which measures before uploading: 413 means
        // "valid ciphertext, too big" and carries advice; 400 means the payload
        // is not an encrypted backup at all.
        const payload = checkBackupPayload(body)
        if (!payload.ok) {
          return withCors(
            json(
              {
                error: payload.error,
                code: payload.status === 413 ? 'backup_too_large' : 'invalid_payload',
              },
              payload.status,
            ),
            request,
          )
        }

        const name =
          typeof body.name === 'string' ? body.name.trim().slice(0, 120) : 'Encrypted backup'
        const now = Date.now()
        await env.DB.prepare(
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
          .bind(session.user.id, body.ciphertext, body.iv, body.salt, name, now)
          .run()

        return withCors(json({ ok: true, updatedAt: now, name }), request)
      }

      if (request.method === 'DELETE' && url.pathname === '/api/cv') {
        await env.DB.prepare('DELETE FROM cv_backups WHERE user_id = ?')
          .bind(session.user.id)
          .run()
        return withCors(json({ ok: true }), request)
      }

      return withCors(json({ error: 'Method not allowed.' }, 405), request)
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
      return withCors(await auth.handler(request), request)
    }

    return json({ error: 'Not found' }, 404)
  },
}
