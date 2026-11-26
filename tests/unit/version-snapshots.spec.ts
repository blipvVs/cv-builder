import { expect, test } from '@playwright/test'
import { DEFAULT_THEME } from '../../src/lib/constants'
import { createBlankResume } from '../../src/lib/sampleData'
import {
  SNAPSHOT_TTL_MS,
  isSnapshotFresh,
  pruneExpiredSnapshots,
  snapshotFromVersion,
} from '../../src/lib/versionSnapshots'
import { portableResume } from '../../src/lib/backup'
import { backupDocumentFor } from '../../src/lib/backup-client'
import { clearHistory, undo, useResumeStore } from '../../src/store/useResumeStore'
import type { ResumeData, ResumeVersion, ThemeConfig } from '../../src/types/resume'

/**
 * T3 keeps a single previous copy inside each draft. Two things must never
 * drift: the 30-day window (a stored copy decides whether the button exists)
 * and the direction of the swap (overwrite → restore → restore must walk
 * forwards and backwards). Everything here runs on the store itself, so a
 * regression fails before a browser is involved.
 */

const DAY = 24 * 60 * 60 * 1000

function resume(fullName: string): ResumeData {
  const data = createBlankResume()
  data.personal.fullName = fullName
  return data
}

function theme(accent = DEFAULT_THEME.accentColor): ThemeConfig {
  return { ...DEFAULT_THEME, accentColor: accent }
}

function draft(
  id: string,
  name: string,
  fullName: string,
  updatedAt = Date.UTC(2026, 10, 1),
): ResumeVersion {
  return { id, name, updatedAt, data: resume(fullName), theme: theme() }
}

function install(versions: ResumeVersion[], activeVersionId: string) {
  const active = versions.find((version) => version.id === activeVersionId) ?? versions[0]
  useResumeStore.setState({
    versions,
    activeVersionId: active.id,
    data: structuredClone(active.data),
    theme: { ...active.theme },
  })
  clearHistory()
}

const current = () => useResumeStore.getState()
const byId = (id: string) => current().versions.find((version) => version.id === id)!

test.describe('snapshot window', () => {
  test('29 days is offered, exactly 30 days is still offered, a day over is not', () => {
    const now = Date.UTC(2026, 10, 26)
    install([draft('a', 'Alpha', 'Alpha')], 'a')
    const base = byId('a')

    const at29 = snapshotFromVersion(base, 'import-overwrite', now - 29 * DAY)
    const at30 = snapshotFromVersion(base, 'import-overwrite', now - SNAPSHOT_TTL_MS)
    const at31 = snapshotFromVersion(base, 'import-overwrite', now - 31 * DAY)

    expect(isSnapshotFresh(at29, now)).toBe(true)
    expect(isSnapshotFresh(at30, now)).toBe(true)
    expect(isSnapshotFresh(at31, now)).toBe(false)
  })

  test('a draft from an older build without `previous` is simply not fresh', () => {
    const now = Date.UTC(2026, 10, 26)
    expect(isSnapshotFresh(undefined, now)).toBe(false)
    const broken = { savedAt: Number.NaN } as unknown as NonNullable<ResumeVersion['previous']>
    expect(isSnapshotFresh(broken, now)).toBe(false)
  })

  test('pruning removes only expired snapshots and leaves the draft intact', () => {
    const now = Date.UTC(2026, 10, 26)
    const fresh = draft('a', 'Alpha', 'Alpha')
    fresh.previous = snapshotFromVersion(fresh, 'import-overwrite', now - 2 * DAY)
    const expired = draft('b', 'Beta', 'Beta')
    expired.previous = snapshotFromVersion(expired, 'import-overwrite', now - 31 * DAY)
    const untouched = draft('c', 'Gamma', 'Gamma')

    const state = { version: 1 as const, versions: [fresh, expired, untouched], activeVersionId: 'a' }
    const result = pruneExpiredSnapshots(state, now)

    expect(result.pruned).toBe(1)
    expect(result.state.versions.map((version) => version.id)).toEqual(['a', 'b', 'c'])
    expect(result.state.versions[0].previous).toBeTruthy()
    expect(result.state.versions[1].previous).toBeUndefined()
    expect(result.state.versions[1].data.personal.fullName).toBe('Beta')
    expect(result.state.versions[1].theme).toEqual(expired.theme)
    expect(result.state.activeVersionId).toBe('a')
  })

  test('nothing expired returns the very same object', () => {
    const now = Date.UTC(2026, 10, 26)
    const state = { version: 1 as const, versions: [draft('a', 'Alpha', 'Alpha')], activeVersionId: 'a' }
    expect(pruneExpiredSnapshots(state, now).state).toBe(state)
  })
})

test.describe('overwrite keeps the live content', () => {
  test('the open draft is snapshotted from state.data, not the lagging version copy', () => {
    install([draft('a', 'Alpha', 'On Disk')], 'a')
    // Simulate an edit that is already on the page but not yet in versions[].
    useResumeStore.setState({ data: resume('Live Edit') })

    current().importResume(resume('Imported'), theme('#123456'), undefined, {
      replaceVersionId: 'a',
      sourceFileName: 'new.pdf',
      sourceType: 'pdf',
    })

    const version = byId('a')
    expect(version.data.personal.fullName).toBe('Imported')
    expect(version.theme.accentColor).toBe('#123456')
    expect(version.previous?.data.personal.fullName).toBe('Live Edit')
    expect(version.previous?.reason).toBe('import-overwrite')
    expect(version.previous?.name).toBe('Alpha')
    expect(version.previous?.savedAt).toBe(Date.UTC(2026, 10, 1))
    expect(version.previous?.sourceFileName).toBeUndefined()
    expect(current().data.personal.fullName).toBe('Imported')
    expect(current().activeVersionId).toBe('a')
  })

  test('overwriting a draft that is not open snapshots that draft, never the open one', () => {
    install([draft('a', 'Alpha', 'Alpha'), draft('b', 'Beta', 'Beta On Disk')], 'a')

    current().importResume(resume('Beta Imported'), theme(), undefined, { replaceVersionId: 'b' })

    expect(byId('b').previous?.data.personal.fullName).toBe('Beta On Disk')
    expect(byId('b').previous?.data.personal.fullName).not.toBe('Alpha')
    // The overwrite opens the replaced draft, like the dialog promises.
    expect(current().activeVersionId).toBe('b')
    expect(current().data.personal.fullName).toBe('Beta Imported')
  })

  test('a second overwrite replaces the single snapshot instead of stacking', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })
    current().importResume(resume('Third'), theme(), undefined, { replaceVersionId: 'a' })

    const version = byId('a')
    expect(version.previous?.data.personal.fullName).toBe('Second')
  })
})

test.describe('restore is a swap', () => {
  test('restore walks back, and the same button walks forward again', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })

    expect(current().restoreSnapshot('a')).toBe('ok')
    expect(current().data.personal.fullName).toBe('First')
    expect(byId('a').previous?.data.personal.fullName).toBe('Second')
    expect(byId('a').previous?.reason).toBe('restore')

    expect(current().restoreSnapshot('a')).toBe('ok')
    expect(current().data.personal.fullName).toBe('Second')
    expect(byId('a').previous?.data.personal.fullName).toBe('First')
  })

  test('restoring an inactive draft swaps inside it and leaves the open page alone', () => {
    install([draft('a', 'Alpha', 'Alpha'), draft('b', 'Beta', 'Beta Old')], 'a')
    current().importResume(resume('Beta New'), theme(), undefined, { replaceVersionId: 'b' })
    // The overwrite opened Beta; go back to Alpha before restoring Beta.
    current().switchVersion('a')

    expect(current().restoreSnapshot('b')).toBe('ok')
    expect(byId('b').data.personal.fullName).toBe('Beta Old')
    expect(byId('b').previous?.data.personal.fullName).toBe('Beta New')
    expect(current().data.personal.fullName).toBe('Alpha')
  })

  test('a draft with no snapshot reports missing and changes nothing', () => {
    install([draft('a', 'Alpha', 'Alpha')], 'a')
    const before = current().data

    expect(current().restoreSnapshot('a')).toBe('missing')
    expect(current().data).toBe(before)
  })

  test('an expired snapshot is refused even if the UI still shows the button', () => {
    install([draft('a', 'Alpha', 'Alpha')], 'a')
    const version = byId('a')
    version.previous = snapshotFromVersion(version, 'import-overwrite', Date.now() - 31 * DAY)

    expect(current().restoreSnapshot('a')).toBe('expired')
    expect(current().data.personal.fullName).toBe('Alpha')
  })

  test('duplicating a draft does not copy its previous snapshot', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })

    current().duplicateVersion('a')

    const copy = current().versions.find((version) => version.id !== 'a')!
    expect(copy.name).toBe('Alpha Copy')
    expect(copy.previous).toBeUndefined()
  })
})

test.describe('undo never crosses a snapshot', () => {
  test('undo after an overwrite does not bring the replaced content back', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    const before = current().data

    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })
    expect(useResumeStore.temporal.getState().pastStates).toHaveLength(0)

    undo()
    expect(current().data.personal.fullName).toBe('Second')
    expect(current().data).not.toBe(before)
  })

  test('undo after a restore does not move the page to the newer content', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })

    expect(current().restoreSnapshot('a')).toBe('ok')
    expect(useResumeStore.temporal.getState().pastStates).toHaveLength(0)

    undo()
    expect(current().data.personal.fullName).toBe('First')
    expect(byId('a').previous?.data.personal.fullName).toBe('Second')
  })

  test('undo after switching drafts stays in the draft that is open', () => {
    install([draft('a', 'Alpha', 'Alpha'), draft('b', 'Beta', 'Beta')], 'a')

    current().switchVersion('b')
    undo()

    expect(current().activeVersionId).toBe('b')
    expect(current().data.personal.fullName).toBe('Beta')
  })
})

test.describe('snapshots stay out of backups', () => {
  test('the portable JSON has no `previous` anywhere', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })

    const payload = portableResume()
    expect(JSON.stringify(payload)).not.toContain('previous')
    expect(payload.personal.fullName).toBe('Second')
  })

  test('the cloud backup document carries the open draft only', () => {
    install([draft('a', 'Alpha', 'First')], 'a')
    current().importResume(resume('Second'), theme(), undefined, { replaceVersionId: 'a' })

    const document = backupDocumentFor(current())
    expect(document.name).toBe('Alpha')
    expect(document.data.personal.fullName).toBe('Second')
    expect(JSON.stringify(document)).not.toContain('previous')
  })
})
