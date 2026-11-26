/**
 * CSP violation reports: parsing and privacy reduction.
 *
 * These live outside `worker/index.ts` for one reason: that file imports
 * `cloudflare:workers` at the top level, so nothing in it can be imported by a
 * test. The privacy promise of the report endpoint — a path, a query, a data:
 * URI payload or page text never reaches D1 — is only worth something if it is
 * checked, so the pure part is here and `tests/unit/csp-report.spec.ts` drives
 * it directly.
 *
 * Keep this file dependency-free and framework-free: `worker/index.ts` imports
 * it with a relative path, the app could import it through `@/lib/...`.
 *
 * The rules, in one place:
 *   - only a directive token and scheme://host are kept
 *   - blocked-uri is reduced to its origin; paths, queries and fragments drop
 *   - data: and blob: are reduced to the scheme, because a blocked data: URI
 *     can be a photo or a whole document
 *   - script-sample, document-uri, referrer, source-file and line numbers are
 *     never read, so page content cannot reach D1 through this path
 *   - no IP, User-Agent or cookies are read or stored
 */

/** Bodies larger than this are dropped without being parsed. */
export const CSP_REPORT_LIMIT_BYTES = 8 * 1024

export interface CspReportSummary {
  directive: string
  blockedOrigin: string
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
export function normalizeDirective(value: string | undefined): string {
  if (!value) return 'unknown'
  const token = value.trim().toLowerCase()
  return /^[a-z][a-z0-9-]{0,63}$/.test(token) ? token : 'unknown'
}

/** scheme://host only; never a path, query, fragment or payload. */
export function normalizeBlockedOrigin(value: string | undefined): string {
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
 * Returns `null` for anything that is not a report at all.
 */
export function parseCspReport(raw: string): CspReportSummary | null {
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

  const directive = pickString(body, [
    'effective-directive',
    'effectiveDirective',
    'violated-directive',
    'violatedDirective',
  ])
  const blocked = pickString(body, ['blocked-uri', 'blockedURL', 'blockedUri'])
  if (!directive && !blocked) return null

  return {
    directive: normalizeDirective(directive),
    blockedOrigin: normalizeBlockedOrigin(blocked),
  }
}
