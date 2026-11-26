/**
 * Which local workspace a page belongs to.
 *
 * Every saved CV lives in one IndexedDB database. That database is chosen once
 * per boot from the *only* trustworthy identifier we have before the network
 * answers: the user id the last confirmed session left in the session hint.
 * Signing in, signing out or switching accounts always reloads the page, so a
 * running tab never swaps its database under the store.
 *
 * Pure on purpose: no React, no store, no IndexedDB. The unit tests pin the
 * naming and the legacy-hint behaviour without a browser.
 */

export const GUEST_NAMESPACE = 'guest'

/** localStorage marker: bumped to 2 by the first scoped boot. */
export const NAMESPACE_SCHEMA_KEY = 'cvbuilder.cv.schema'
export const NAMESPACE_SCHEMA_VERSION = 2

export type StorageScope = { kind: 'guest' } | { kind: 'user'; userId: string }

/** Shape of the hint as far as scope selection cares. */
interface HintLike {
  email?: string
  userId?: string
}

/** better-auth ids are alphanumeric. Anything else must never reach a database
 *  name, so it degrades to "guest" instead of being interpolated. */
export function isValidUserId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value)
}

export function databaseNameForScope(scope: StorageScope): string {
  return scope.kind === 'guest' ? 'cvbuilder.cv.guest' : `cvbuilder.cv.u.${scope.userId}`
}

export function sameScope(a: StorageScope, b: StorageScope): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'guest' || b.kind === 'guest') return true
  return a.userId === b.userId
}

export type HintState = 'none' | 'legacy-email-only' | 'complete'

/**
 * The boot scope: a valid user id in the hint opens that user's database;
 * everything else opens the guest workspace. An email alone is never used to
 * derive a database name — two accounts can share an address, and an old hint
 * says nothing about which one this browser last held.
 */
export function resolveBootScope(hint: HintLike | null | undefined): {
  scope: StorageScope
  hintState: HintState
} {
  if (!hint || (!hint.email && !hint.userId)) {
    return { scope: { kind: 'guest' }, hintState: 'none' }
  }
  if (isValidUserId(hint.userId)) {
    return { scope: { kind: 'user', userId: hint.userId }, hintState: 'complete' }
  }
  return { scope: { kind: 'guest' }, hintState: 'legacy-email-only' }
}

/** 0 when the marker is absent or unreadable (private mode). */
export function readSchemaMarker(): number {
  try {
    const raw = window.localStorage.getItem(NAMESPACE_SCHEMA_KEY)
    const value = raw === null ? 0 : Number(raw)
    return Number.isFinite(value) ? value : 0
  } catch {
    return 0
  }
}

export function markSchemaCurrent(): void {
  try {
    window.localStorage.setItem(NAMESPACE_SCHEMA_KEY, String(NAMESPACE_SCHEMA_VERSION))
  } catch {
    /* private mode: the migration check simply runs again next boot */
  }
}
