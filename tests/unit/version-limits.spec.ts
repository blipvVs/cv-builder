import { expect, test } from '@playwright/test'
import {
  ACCOUNT_DOCUMENT_LIMIT,
  GUEST_DOCUMENT_LIMIT,
  canAddVersion,
  documentLimitFor,
  uniqueVersionName,
  versionCapacity,
  wouldExceedVersionCap,
} from '../../src/lib/versionLimits'
import { formatBytes, formatStorageUsage } from '../../src/lib/formatBytes'

/**
 * The rules behind the drafts dialog.
 *
 * v0.4 removed the draft cap: an account and a signed-out workspace both hold
 * as many CVs as the browser can store. These tests pin that "unlimited" is a
 * one-place decision — every creation path still asks `canAddVersion`, so a
 * regression that reintroduces a number would fail here rather than as a
 * surprise in a dialog. The name helper is shared by "create draft" and by
 * "keep both" on a same-name upload, so its suffix sequence is pinned here.
 */

test.describe('version capacity', () => {
  test('there is no document limit, signed in or out', () => {
    expect(ACCOUNT_DOCUMENT_LIMIT).toBe(Number.POSITIVE_INFINITY)
    expect(GUEST_DOCUMENT_LIMIT).toBe(Number.POSITIVE_INFINITY)
    expect(documentLimitFor('account')).toBe(Number.POSITIVE_INFINITY)
    expect(documentLimitFor('guest')).toBe(Number.POSITIVE_INFINITY)
  })

  test('there is no near or full state at any count', () => {
    for (const count of [0, 1, 4, 5, 25, 30, 500]) {
      expect(versionCapacity(count, undefined), String(count)).toBe('ok')
    }
  })

  test('a draft may always be added', () => {
    for (const count of [0, 4, 5, 6, 30, 1000]) {
      expect(canAddVersion(count, undefined), String(count)).toBe(true)
    }
  })

  test('a bulk move never exceeds a cap', () => {
    for (const [existing, incoming] of [
      [4, 1],
      [4, 2],
      [0, 1],
      [1, 1],
      [40, 40],
    ]) {
      expect(wouldExceedVersionCap(existing, incoming, undefined)).toBe(false)
    }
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
