/**
 * Soft limits for the drafts one account keeps in this browser.
 *
 * 25 is when the drafts dialog starts warning, 30 is when a *new* draft stops.
 * The numbers are deliberately not in the dictionaries: they live here and are
 * passed into the copy as `{limit}`, so there is one place to change them.
 *
 * Overwriting an existing draft never asks these helpers — replacing keeps the
 * count the same, and blocking it would take away the only way to import a
 * corrected CV once the cap is reached.
 */

export const VERSION_WARN_AT = 25
export const VERSION_SOFT_CAP = 30

export type VersionCapacity = 'ok' | 'near' | 'full'

export function versionCapacity(count: number): VersionCapacity {
  if (!Number.isFinite(count) || count < VERSION_WARN_AT) return 'ok'
  if (count < VERSION_SOFT_CAP) return 'near'
  return 'full'
}

/** Whether another draft may be added. Overwriting never calls this. */
export function canAddVersion(count: number): boolean {
  return count < VERSION_SOFT_CAP
}

/** Whether a bulk move of `incomingCount` drafts would go past the cap. */
export function wouldExceedVersionCap(existingCount: number, incomingCount: number): boolean {
  return existingCount + incomingCount > VERSION_SOFT_CAP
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
