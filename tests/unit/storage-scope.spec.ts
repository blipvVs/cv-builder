import { expect, test } from '@playwright/test'
import {
  GUEST_NAMESPACE,
  NAMESPACE_SCHEMA_KEY,
  NAMESPACE_SCHEMA_VERSION,
  databaseNameForScope,
  isValidUserId,
  resolveBootScope,
} from '../../src/lib/storageScope'

/**
 * Which IndexedDB database a page opens is the whole of T1's isolation: the
 * account id is the only thing standing between one person's CV and the next
 * person who signs in on the same browser. These are the boundaries that must
 * hold without a browser, so a regression fails here rather than in a manual
 * two-account check.
 */

test.describe('database names', () => {
  test('the signed-out workspace has its own fixed name', () => {
    expect(GUEST_NAMESPACE).toBe('guest')
    expect(databaseNameForScope({ kind: 'guest' })).toBe('cvbuilder.cv.guest')
  })

  test('each account gets its own database, prefixed so "guest" cannot clash', () => {
    expect(databaseNameForScope({ kind: 'user', userId: 'abc123' })).toBe('cvbuilder.cv.u.abc123')
    expect(databaseNameForScope({ kind: 'user', userId: 'guest' })).toBe('cvbuilder.cv.u.guest')
  })
})

test.describe('account ids', () => {
  test('accepts what better-auth produces', () => {
    expect(isValidUserId('abc123')).toBe(true)
    expect(isValidUserId('Kx7Qm2Vt9Ls4Wp1Za')).toBe(true)
    expect(isValidUserId('user-with_underscore')).toBe(true)
    expect(isValidUserId('a'.repeat(64))).toBe(true)
  })

  test('rejects anything that could escape a database name', () => {
    for (const value of [
      '',
      'a'.repeat(65),
      'a b',
      'a/b',
      '../cvbuilder.cv',
      'a.b',
      'a:b',
      'üser',
      null,
      undefined,
      42,
      {},
    ]) {
      expect(isValidUserId(value), String(value)).toBe(false)
    }
  })
})

test.describe('boot scope', () => {
  test('no hint opens the signed-out workspace', () => {
    expect(resolveBootScope(null)).toEqual({
      scope: { kind: 'guest' },
      hintState: 'none',
    })
  })

  test('a hint with an account id opens exactly that workspace', () => {
    expect(resolveBootScope({ email: 'a@example.com', userId: 'acct-a' })).toEqual({
      scope: { kind: 'user', userId: 'acct-a' },
      hintState: 'complete',
    })
  })

  test('an old hint with only an email opens the guest workspace, not a guess', () => {
    expect(resolveBootScope({ email: 'a@example.com' })).toEqual({
      scope: { kind: 'guest' },
      hintState: 'legacy-email-only',
    })
  })

  test('an account id that is not shaped like one is treated as missing', () => {
    expect(resolveBootScope({ email: 'a@example.com', userId: 'not/an/id' })).toEqual({
      scope: { kind: 'guest' },
      hintState: 'legacy-email-only',
    })
  })

  test('the schema marker starts at a value that still allows the first migration', () => {
    expect(NAMESPACE_SCHEMA_KEY).toBe('cvbuilder.cv.schema')
    expect(NAMESPACE_SCHEMA_VERSION).toBe(2)
  })
})
