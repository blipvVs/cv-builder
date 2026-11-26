import type { ResumeVersion, SnapshotReason, VersionSnapshot } from '@/types/resume'

/**
 * One previous version per draft, kept for 30 days.
 *
 * The snapshot lives inside its `ResumeVersion`, so there is no separate
 * lifetime to keep in sync: deleting a draft deletes its snapshot, and the
 * whole thing is written by the same IndexedDB transaction. This module is the
 * only place that decides when a snapshot is still readable, and only ever
 * removes the `previous` field — never the draft or its content.
 */

export const SNAPSHOT_TTL_MS = 30 * 24 * 60 * 60 * 1000

/**
 * Whether a stored snapshot may still be offered or restored.
 *
 * A clock moved backwards can make `savedAt` newer than `now`; that is treated
 * as fresh (the copy exists and is only months old at worst) rather than making
 * a snapshot disappear for everyone whose date is corrected. A missing or
 * non-numeric `savedAt` from an older build is not readable.
 */
export function isSnapshotFresh(
  previous: VersionSnapshot | undefined,
  now: number,
): previous is VersionSnapshot {
  if (!previous) return false
  if (typeof previous.savedAt !== 'number' || !Number.isFinite(previous.savedAt)) return false
  return now - previous.savedAt <= SNAPSHOT_TTL_MS
}

/** Build a snapshot from the content that is about to stop being current. */
export function snapshotFromVersion(
  source: Pick<
    ResumeVersion,
    'name' | 'data' | 'theme' | 'updatedAt' | 'sourceFileName' | 'sourceType'
  >,
  reason: SnapshotReason,
  savedAt: number = source.updatedAt,
): VersionSnapshot {
  return {
    data: structuredClone(source.data),
    theme: { ...source.theme },
    name: source.name,
    savedAt,
    reason,
    sourceFileName: source.sourceFileName,
    sourceType: source.sourceType,
  }
}

/**
 * Drop every `previous` older than the TTL. Returns the same object when
 * nothing expired, so callers can keep referential equality for React and the
 * debounced autosave.
 */
export function pruneExpiredSnapshots<T extends { versions: ResumeVersion[] }>(
  state: T,
  now: number,
): { state: T; pruned: number } {
  let pruned = 0
  const versions = state.versions.map((version) => {
    if (!version.previous || isSnapshotFresh(version.previous, now)) return version
    pruned += 1
    // Copy then delete: the draft and its live content stay exactly as they are.
    const rest: ResumeVersion = { ...version }
    delete rest.previous
    return rest
  })
  if (!pruned) return { state, pruned }
  return { state: { ...state, versions }, pruned }
}
