import { expect, test } from '@playwright/test'
import {
  VERSION_SOFT_CAP,
  VERSION_WARN_AT,
  canAddVersion,
  uniqueVersionName,
  versionCapacity,
} from '../../src/lib/versionLimits'
import { formatBytes, formatStorageUsage } from '../../src/lib/formatBytes'

/**
 * T2 — the rules behind the drafts dialog.
 *
 * These are the numbers the UI promises: a warning appears at 25, a new draft
 * is refused at 30, and an overwrite is never refused. The name helper is the
 * single implementation used both by "create draft" and by "keep both" on a
 * same-name upload, so its suffix sequence is pinned here rather than in two
 * dialogs.
 */

test.describe('version capacity', () => {
  test('the warning starts at 25 and the cap stops at 30', () => {
    expect(VERSION_WARN_AT).toBe(25)
    expect(VERSION_SOFT_CAP).toBe(30)
  })

  test('counts below 25 are ok', () => {
    for (const count of [0, 1, 24]) {
      expect(versionCapacity(count), String(count)).toBe('ok')
    }
  })

  test('25 to 29 is near the limit', () => {
    for (const count of [25, 26, 29]) {
      expect(versionCapacity(count), String(count)).toBe('near')
    }
  })

  test('30 and above is full', () => {
    for (const count of [30, 31, 99]) {
      expect(versionCapacity(count), String(count)).toBe('full')
    }
  })

  test('another draft may be added at 29 but not at 30 or 31', () => {
    expect(canAddVersion(29)).toBe(true)
    expect(canAddVersion(30)).toBe(false)
    expect(canAddVersion(31)).toBe(false)
  })
})

test.describe('uniqueVersionName', () => {
  test('a free name is used unchanged', () => {
    expect(uniqueVersionName('Frontend Resume', [])).toBe('Frontend Resume')
    expect(uniqueVersionName('Frontend Resume', ['Backend Resume'])).toBe('Frontend Resume')
  })

  test('the second copy gets (2), the third (3)', () => {
    expect(uniqueVersionName('multi cv', ['multi cv'])).toBe('multi cv (2)')
    expect(uniqueVersionName('multi cv', ['multi cv', 'multi cv (2)'])).toBe('multi cv (3)')
  })

  test('a gap is not reused — the next free number wins', () => {
    expect(uniqueVersionName('cv', ['cv', 'cv (3)'])).toBe('cv (2)')
    expect(uniqueVersionName('cv', ['cv', 'cv (2)', 'cv (3)'])).toBe('cv (4)')
  })

  test('comparison ignores case and surrounding spaces', () => {
    expect(uniqueVersionName('Foo', ['foo'])).toBe('Foo (2)')
    expect(uniqueVersionName('foo', ['  FOO  '])).toBe('foo (2)')
  })

  test('an empty base still produces a usable name', () => {
    expect(uniqueVersionName('', [])).toBe('Resume')
    expect(uniqueVersionName('   ', ['Resume'])).toBe('Resume (2)')
  })
})

test.describe('formatBytes', () => {
  test('small sizes stay in bytes', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(-5)).toBe('0 B')
    expect(formatBytes(999)).toBe('999 B')
  })

  test('1024-based units, one decimal under 10', () => {
    expect(formatBytes(1024)).toBe('1 KB')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(10 * 1024)).toBe('10 KB')
    expect(formatBytes(1024 * 1024)).toBe('1 MB')
    expect(formatBytes(3.4 * 1024 * 1024)).toBe('3.4 MB')
    expect(formatBytes(1024 ** 3)).toBe('1 GB')
  })

  test('never prints 1024 of a unit', () => {
    expect(formatBytes(1024 * 1024 - 1)).toBe('1 MB')
    expect(formatBytes(1024 ** 2 * 1024 - 1)).toBe('1 GB')
  })
})

test.describe('formatStorageUsage', () => {
  test('formats both numbers when the browser reports a quota', () => {
    expect(
      formatStorageUsage({ usage: 3.4 * 1024 * 1024, quota: 12 * 1024 ** 3 }),
    ).toEqual({ used: '3.4 MB', quota: '12 GB' })
  })

  test('a missing estimate hides the line', () => {
    expect(formatStorageUsage(null)).toBeNull()
    expect(formatStorageUsage(undefined)).toBeNull()
  })

  test('a zero or broken quota hides the line instead of showing 0', () => {
    expect(formatStorageUsage({ usage: 100, quota: 0 })).toBeNull()
    expect(formatStorageUsage({ usage: 100, quota: Number.NaN })).toBeNull()
    expect(formatStorageUsage({ usage: -1, quota: 1024 })).toBeNull()
  })
})
