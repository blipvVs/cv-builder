/**
 * How many drafts one workspace may keep.
 *
 * v0.3: a signed-in account holds five CVs; the signed-out workspace holds one
 * so a visitor can try the editor and still meets a clear reason to sign in
 * before keeping a second. Every creation path (new, sample, import, duplicate,
 * restore from a snapshot that adds a copy) goes through `canAddVersion`, so
 * the number cannot drift between the store and the UI.
 *
 * The old 30-draft soft cap is gone; the constant name is kept because the
 * cloud-copy code that still exists on older branches imports it.
 */

export const GUEST_DOCUMENT_LIMIT = 1
export const ACCOUNT_DOCUMENT_LIMIT = 5

/** @deprecated v0.3 uses per-workspace limits; kept for older callers. */
export const VERSION_SOFT_CAP = ACCOUNT_DOCUMENT_LIMIT

export function documentLimitFor(scope: 'guest' | 'account'): number {
  return scope === 'account' ? ACCOUNT_DOCUMENT_LIMIT : GUEST_DOCUMENT_LIMIT
}

export type VersionCapacity = 'ok' | 'near' | 'full'

/** The dialog starts warning one slot before the limit. An empty workspace is
 *  never "near": at a limit of one (a visitor) `0 / 1` would otherwise read as
 *  a warning the moment the editor opens. */
export function versionCapacity(count: number, limit = ACCOUNT_DOCUMENT_LIMIT): VersionCapacity {
  if (!Number.isFinite(count) || count <= 0 || count < limit - 1) return 'ok'
  if (count < limit) return 'near'
  return 'full'
}

/** Whether another draft may be added. Overwriting never calls this. */
export function canAddVersion(count: number, limit = ACCOUNT_DOCUMENT_LIMIT): boolean {
  return count < limit
}

/** Whether a bulk move of `incomingCount` drafts would go past the cap. */
export function wouldExceedVersionCap(
  existingCount: number,
  incomingCount: number,
  limit = ACCOUNT_DOCUMENT_LIMIT,
): boolean {
  return existingCount + incomingCount > limit
}

/**
 * `Foo` → `Foo (2)` → `Foo (3)`.
 *
 * Comparison is case-insensitive and ignores surrounding spaces: two drafts
 * that differ only in case would read as the same name in the list. An empty
 * base still gets a usable name, because a filename can reduce to nothing.
 */
export function uniqueVersionName(base: string, taken: readonly string[]): string {
  const clean = base.trim() || 'Resume'
  const used = new Set(taken.map((name) => name.trim().toLowerCase()))
  if (!used.has(clean.toLowerCase())) return clean
  for (let counter = 2; ; counter += 1) {
    const candidate = `${clean} (${counter})`
    if (!used.has(candidate.toLowerCase())) return candidate
  }
}
