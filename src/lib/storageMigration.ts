import { uid } from '@/lib/utils'
import {
  deleteScopeDatabase,
  readScopeState,
  writeScopeState,
  type StoredState,
} from '@/lib/storage'
import type { StorageScope } from '@/lib/storageScope'
import { VERSION_SOFT_CAP, uniqueVersionName, wouldExceedVersionCap } from '@/lib/versionLimits'
import { getLocale, translate } from '@/i18n/core'

/**
 * Moving drafts between local workspaces.
 *
 * The only move that exists is guest → signed-in account, and it happens at the
 * gate before the editor mounts, so no autosave can write the guest document a
 * second time. The merge is append-only: the account's own versions keep their
 * ids, order and active draft, and anything that would collide gets a new id
 * and a ` (2)`, ` (3)` suffix.
 *
 * It is not a single IndexedDB transaction — the write is one `put` of the
 * whole payload, and the copy is read back and compared before the guest
 * database is deleted. A failure therefore leaves the guest copy untouched.
 * An account workspace that cannot be read is a failure too: copying over it
 * blind could destroy drafts that are already there.
 *
 * The merge counts against the same 30-draft soft cap as every other new
 * draft. When the two workspaces together would exceed it, nothing is written
 * and nothing is deleted: the message asks the person to free a slot first,
 * because silently dropping a draft is worse than refusing the move.
 */

export interface ClaimableSummary {
  /** Versions on offer, in the signed-out workspace. */
  count: number
}

/** Whether the signed-out workspace holds anything worth asking about. Any
 *  document counts: the sample is included on purpose, because "it is only the
 *  demo" is not something this code can know. */
export async function guestHasClaimableDrafts(): Promise<boolean> {
  const guest = await readScopeState({ kind: 'guest' })
  return guest.status === 'ok' && guest.state !== null
}

export async function claimableGuestDrafts(): Promise<ClaimableSummary> {
  const guest = await readScopeState({ kind: 'guest' })
  if (guest.status !== 'ok' || !guest.state) return { count: 0 }
  return { count: guest.state.versions.length }
}

/**
 * Append the signed-out drafts to `to` and, only after the copy is verified,
 * delete `from`. Throws when the write or the read-back comparison fails so the
 * caller can say the drafts are still where they were.
 */
export async function adoptScopeIntoUser({
  from,
  to,
}: {
  from: StorageScope
  to: StorageScope
}): Promise<void> {
  const source = await readScopeState(from)
  if (source.status !== 'ok' || !source.state) return

  const guest = source.state
  const target = await readScopeState(to)
  // An unreadable target is not an empty target. Treating it as empty would
  // write the guest payload over drafts the account already had, so refuse the
  // whole move and leave the guest copy where it is.
  if (target.status !== 'ok') {
    throw new Error('The account workspace could not be read, so nothing was copied.')
  }

  // Both workspaces count. The cap is checked before any write, so a refusal
  // leaves the guest copy and the account exactly as they were.
  const accountCount = target.state?.versions.length ?? 0
  if (wouldExceedVersionCap(accountCount, guest.versions.length)) {
    throw new Error(
      translate(getLocale(), 'guest.moveLimit', {
        account: accountCount,
        guest: guest.versions.length,
        limit: VERSION_SOFT_CAP,
      }),
    )
  }

  let merged: StoredState
  if (target.state) {
    const takenIds = new Set(target.state.versions.map((version) => version.id))
    const takenNames = target.state.versions.map((version) => version.name)
    const appended = guest.versions.map((version) => {
      const id = takenIds.has(version.id) ? uid('ver') : version.id
      takenIds.add(id)
      const name = uniqueVersionName(version.name, takenNames)
      takenNames.push(name)
      return { ...version, id, name }
    })
    merged = {
      ...target.state,
      versions: [...target.state.versions, ...appended],
      // The person was looking at their own draft a moment ago; do not move
      // their selection to something they just chose to bring in.
    }
  } else {
    merged = { ...guest }
  }

  merged = { ...merged, migratedAt: Date.now() }

  await writeScopeState(to, merged)
  const verify = await readScopeState(to)
  if (verify.status !== 'ok' || !verify.state) {
    throw new Error('The drafts could not be read back after copying.')
  }
  if (JSON.stringify(verify.state) !== JSON.stringify(merged)) {
    throw new Error('The copied drafts did not match what was written.')
  }

  await deleteScopeDatabase(from)
}

export async function clearScope(scope: StorageScope): Promise<void> {
  await deleteScopeDatabase(scope)
}
