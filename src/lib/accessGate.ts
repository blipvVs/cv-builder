/**
 * Editor access gate — the pure half.
 *
 * The editor is behind a sign-in during the private beta, so the decision
 * "show the boot screen / show the wall / show the editor" and the handling
 * of a `?next=` return path must not live inside a component that imports
 * `cloudflare:workers` or a store. Keeping them here lets the unit tests pin
 * the redirect boundaries (a `//evil.com` must never survive) without a
 * browser, an IndexedDB or a running Worker.
 */

export const DEFAULT_EDITOR_PATH = '/app'

export type AccessState = 'pending' | 'signedIn' | 'signedOut'

/** What the session atom reports → what the route renders. Never renders the
 *  editor while the session is still unknown: that would flash the workspace
 *  (and boot the store) for a signed-out visitor. */
export function accessState(input: {
  isPending: boolean
  hasSession: boolean
}): AccessState {
  if (input.isPending) return 'pending'
  return input.hasSession ? 'signedIn' : 'signedOut'
}

/** `//evil.com` is a different origin as far as a browser is concerned, and
 *  `/\evil.com` is normalised into it by the URL parser. Both must fall back
 *  to the default instead of becoming an open redirect. */
export function safeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return DEFAULT_EDITOR_PATH
  const value = raw.trim()
  if (!value.startsWith('/')) return DEFAULT_EDITOR_PATH
  if (value.startsWith('//')) return DEFAULT_EDITOR_PATH
  if (value.includes('\\')) return DEFAULT_EDITOR_PATH
  if (/[\u0000-\u001f\u007f]/.test(value)) return DEFAULT_EDITOR_PATH

  try {
    // Any absolute base works: the origin comparison is what rejects a
    // same-looking path that the parser turns into another host.
    const base = 'https://access-gate.invalid'
    const url = new URL(value, base)
    if (url.origin !== base) return DEFAULT_EDITOR_PATH
    const resolved = `${url.pathname}${url.search}${url.hash}`
    return resolved.startsWith('/') ? resolved : DEFAULT_EDITOR_PATH
  } catch {
    return DEFAULT_EDITOR_PATH
  }
}

/** Only editor routes are meaningful destinations for the gate; a `next` that
 *  points at a legal page would drop the visitor outside the workspace right
 *  after signing in. */
export function safeEditorNext(raw: string | null | undefined): string {
  const candidate = safeNextPath(raw)
  const pathname = candidate.split(/[?#]/, 1)[0]
  return isEditorPath(pathname) ? candidate : DEFAULT_EDITOR_PATH
}

/** `/app`, `/app/`, `/app/anything`, plus the `/editor` alias. */
export function isEditorPath(pathname: string | null | undefined): boolean {
  if (typeof pathname !== 'string') return false
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return (
    normalized === '/app' ||
    normalized === '/editor' ||
    normalized.startsWith('/app/') ||
    normalized.startsWith('/editor/')
  )
}
