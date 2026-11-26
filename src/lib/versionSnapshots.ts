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
 * Start of a stored snapshot's 30-day window.
 *
 * `keptAt` is when the copy was made, so an old draft that is only now being
 * overwritten gets the full window. Snapshots written before that field existed
 * fall back to `savedAt`, which was the only timestamp they had; a record with
 * neither is not readable.
 */
function snapshotKeptAt(previous: VersionSnapshot): number | undefined {
  if (typeof previous.keptAt === 'number' && Number.isFinite(previous.keptAt)) {
    return previous.keptAt
  }
  if (typeof previous.savedAt === 'number' && Number.isFinite(previous.savedAt)) {
    return previous.savedAt
  }
  return undefined
}

/**
 * Whether a stored snapshot may still be offered or restored.
 *
 * A clock moved backwards can make the window start newer than `now`; that is
 * treated as fresh (the copy exists and is only months old at worst) rather
 * than making a snapshot disappear for everyone whose date is corrected.
 */
export function isSnapshotFresh(
  previous: VersionSnapshot | undefined,
  now: number,
): previous is VersionSnapshot {
  if (!previous) return false
  const keptAt = snapshotKeptAt(previous)
  if (keptAt === undefined) return false
  return now - keptAt <= SNAPSHOT_TTL_MS
}

/**
 * Build a snapshot from the content that is about to stop being current.
 *
 * `savedAt` labels the content ("when it was last the live draft") and
 * `keptAt` starts the 30-day window ("when this copy was made"). They are
 * usually equal but must not be conflated: an overwrite of a draft edited a
 * month ago keeps the old `savedAt` for the label and starts the window now.
 */
export function snapshotFromVersion(
  source: Pick<
    ResumeVersion,
    'name' | 'data' | 'theme' | 'updatedAt' | 'sourceFileName' | 'sourceType'
  >,
  reason: SnapshotReason,
  savedAt: number,
  keptAt: number,
): VersionSnapshot {
  return {
    data: structuredClone(source.data),
    theme: { ...source.theme },
    name: source.name,
    savedAt,
    keptAt,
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
