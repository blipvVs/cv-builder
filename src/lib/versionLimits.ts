/**
 * How many drafts one workspace may keep.
 *
 * v0.4: no limit. A signed-in account and the signed-out workspace both hold as
 * many CVs as the browser has room for; the only boundary is IndexedDB quota,
 * which surfaces as an actionable save error instead of a document cap.
 *
 * The functions below are kept because every creation path (new, sample,
 * import, duplicate, restore from a snapshot, guest claim) already routes
 * through `canAddVersion` / `wouldExceedVersionCap`. Returning true / false here
 * is what makes "unlimited" a single-place decision instead of six call-site
 * edits that can drift.
 */

export const GUEST_DOCUMENT_LIMIT = Number.POSITIVE_INFINITY
export const ACCOUNT_DOCUMENT_LIMIT = Number.POSITIVE_INFINITY

/** @deprecated v0.3 used per-workspace limits; kept for older callers. */
export const VERSION_SOFT_CAP = ACCOUNT_DOCUMENT_LIMIT

export function documentLimitFor(_scope: 'guest' | 'account'): number {
  return ACCOUNT_DOCUMENT_LIMIT
}

/** v0.4 has no near/full states: storage, not a count, is the boundary. */
export type VersionCapacity = 'ok' | 'near' | 'full'

export function versionCapacity(_count: number, _limit = ACCOUNT_DOCUMENT_LIMIT): VersionCapacity {
  return 'ok'
}

/** Whether another draft may be added. Always true since v0.4. */
export function canAddVersion(_count: number, _limit = ACCOUNT_DOCUMENT_LIMIT): boolean {
  return true
}

/** Whether a bulk move of `incomingCount` drafts would go past the cap. Never
 *  since v0.4 — a guest claim merges everything the guest workspace holds. */
export function wouldExceedVersionCap(
  _existingCount: number,
  _incomingCount: number,
  _limit = ACCOUNT_DOCUMENT_LIMIT,
): boolean {
  return false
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
