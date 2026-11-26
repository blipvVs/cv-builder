/**
 * Editor access gate — the pure half.
 *
 * The editor is behind a Google sign-in, so the decision
 * "show the boot screen / show the wall / show the editor" and the handling
 * of a `?next=` return path must not live inside a component that imports
 * `cloudflare:workers` or a store. Keeping them here lets the unit tests pin
 * the redirect boundaries (a `//evil.com` must never survive) without a
 * browser, an IndexedDB or a running Worker.
 */

import { isValidUserId } from '@/lib/storageScope'

export const DEFAULT_EDITOR_PATH = '/app'

/**
 * Local memory of the last sign-in the server confirmed.
 *
 * The document never leaves the browser, so the editor itself needs no
 * network — but the session check does. Without this, a reload with no
 * connection put a signed-in person on the sign-in wall. The hint is written
 * only after the server answered with a user, and cleared as soon as the
 * server says "no session" (or on sign-out), so it can never outlive the
 * truth while the network is reachable.
 */
export const SESSION_HINT_KEY = 'cvbuilder.session-hint.v1'

export interface SessionHint {
  email: string
  /** The account this browser last opened. Without it an offline reload cannot
   *  know which local workspace is ours, so it stays on the sign-in wall. */
  userId?: string
  confirmedAt: number
}

export type AccessState = 'pending' | 'signedIn' | 'signedOut'

export function parseSessionHint(raw: string | null | undefined): SessionHint | null {
  if (typeof raw !== 'string' || raw.length === 0) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const { email, confirmedAt, userId } = value as Record<string, unknown>
    if (typeof email !== 'string' || email.length === 0) return null
    if (typeof confirmedAt !== 'number' || !Number.isFinite(confirmedAt)) return null
    // An id that is not shaped like a better-auth id is treated as absent: the
    // hint then behaves like the legacy email-only record instead of naming a
    // database this build would never write to.
    if (isValidUserId(userId)) return { email, userId, confirmedAt }
    return { email, confirmedAt }
  } catch {
    return null
  }
}

export function serializeSessionHint(hint: SessionHint): string {
  return JSON.stringify(hint)
}

/** Only a hint that names an account can open the editor without a connection.
 *  An email alone maps to no database, so it must not grant access. */
export function isOfflineOpenable(hint: SessionHint | null | undefined): boolean {
  return isValidUserId(hint?.userId)
}

/**
 * Persist the hint, reporting whether the browser allowed it. Callers may only
 * reload after a `true`: in a private window a failed write followed by a
 * reload would loop forever.
 */
export function writeSessionHint(hint: SessionHint): boolean {
  try {
    window.localStorage.setItem(SESSION_HINT_KEY, serializeSessionHint(hint))
    return true
  } catch {
    return false
  }
}

export function removeSessionHint(): void {
  try {
    window.localStorage.removeItem(SESSION_HINT_KEY)
  } catch {
    /* nothing stored */
  }
}

/** What the session atom reports → what the route renders. Never renders the
 *  editor while the session is still unknown: that would flash the workspace
 *  (and boot the store) for a signed-out visitor. The one exception is a
 *  connection that is already gone: then the check may never resolve, and a
 *  confirmed earlier sign-in is the best answer available. */
export function accessState(input: {
  isPending: boolean
  hasSession: boolean
  offline?: boolean
  hasHint?: boolean
}): AccessState {
  const offline = input.offline === true
  const hasHint = input.hasHint === true
  if (input.isPending) {
    return offline && hasHint && !input.hasSession ? 'signedIn' : 'pending'
  }
  if (input.hasSession) return 'signedIn'
  if (offline && hasHint) return 'signedIn'
  return 'signedOut'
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
