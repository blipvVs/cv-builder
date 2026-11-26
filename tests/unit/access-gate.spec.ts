import { expect, test } from '@playwright/test'
import {
  accessState,
  isEditorPath,
  isOfflineOpenable,
  parseSessionHint,
  safeEditorNext,
  safeNextPath,
  serializeSessionHint,
  SESSION_HINT_KEY,
} from '../../src/lib/accessGate'

/**
 * The editor is behind a sign-in, so the route decision is load-bearing:
 * a wrong answer either shows the workspace to a signed-out visitor or traps
 * a signed-in one on the boot screen. The `next` handling is the other half —
 * it carries a return path through a full-page OAuth round trip, so it is a
 * redirect target and must reject anything that is not this origin.
 */

test.describe('access state', () => {
  test('pending always wins, so the editor never flashes before the session is known', () => {
    expect(accessState({ isPending: true, hasSession: false })).toBe('pending')
    expect(accessState({ isPending: true, hasSession: true })).toBe('pending')
  })

  test('a resolved session decides between the editor and the wall', () => {
    expect(accessState({ isPending: false, hasSession: true })).toBe('signedIn')
    expect(accessState({ isPending: false, hasSession: false })).toBe('signedOut')
  })
})

test.describe('editor paths', () => {
  test('the editor route and its aliases are gated', () => {
    for (const path of ['/app', '/app/', '/app/deep/path', '/editor', '/editor/']) {
      expect(isEditorPath(path), path).toBe(true)
    }
  })

  test('public pages and look-alikes are not the editor', () => {
    for (const path of [
      '/',
      '/login',
      '/privacy',
      '/terms',
      '/contact',
      '/application',
      '/apples/app',
      '/nope-page',
      '',
    ]) {
      expect(isEditorPath(path), path).toBe(false)
    }
  })
})

test.describe('next path whitelist', () => {
  test('a same-origin path keeps its query and hash', () => {
    expect(safeNextPath('/app')).toBe('/app')
    expect(safeNextPath('/app?x=1')).toBe('/app?x=1')
    expect(safeNextPath('/app/deep/path?template=swiss#top')).toBe(
      '/app/deep/path?template=swiss#top',
    )
  })

  test('missing or empty values fall back to /app', () => {
    expect(safeNextPath(null)).toBe('/app')
    expect(safeNextPath(undefined)).toBe('/app')
    expect(safeNextPath('')).toBe('/app')
    expect(safeNextPath('   ')).toBe('/app')
  })

  test('protocol-relative and absolute URLs are rejected', () => {
    for (const raw of [
      '//evil.com',
      '///evil.com',
      '/\\evil.com',
      '\\\\evil.com',
      'https://evil.com/app',
      'http://evil.com',
      'javascript:alert(1)',
      'evil.com/app',
    ]) {
      expect(safeNextPath(raw), raw).toBe('/app')
    }
  })

  test('control characters are rejected rather than smuggled through', () => {
    expect(safeNextPath('/app\nSet-Cookie: x')).toBe('/app')
    expect(safeNextPath('/app\u0000')).toBe('/app')
    expect(safeNextPath('\t/app')).toBe('/app')
  })

  test('only editor paths survive as the sign-in return destination', () => {
    expect(safeEditorNext('/app?x=1')).toBe('/app?x=1')
    expect(safeEditorNext('/editor')).toBe('/editor')
    expect(safeEditorNext('/privacy')).toBe('/app')
    expect(safeEditorNext(null)).toBe('/app')
  })
})

test.describe('offline session hint', () => {
  test('a confirmed sign-in still opens the editor when the network is gone', () => {
    expect(
      accessState({ isPending: false, hasSession: false, offline: true, hasHint: true }),
    ).toBe('signedIn')
    // The check may never resolve offline; the hint must not leave the boot
    // screen spinning forever.
    expect(
      accessState({ isPending: true, hasSession: false, offline: true, hasHint: true }),
    ).toBe('signedIn')
  })

  test('offline with no confirmed sign-in still shows the wall, never the editor', () => {
    expect(
      accessState({ isPending: false, hasSession: false, offline: true, hasHint: false }),
    ).toBe('signedOut')
    expect(
      accessState({ isPending: true, hasSession: false, offline: true, hasHint: false }),
    ).toBe('pending')
  })

  test('a reachable server always outranks the hint', () => {
    expect(
      accessState({ isPending: false, hasSession: false, offline: false, hasHint: true }),
    ).toBe('signedOut')
    expect(
      accessState({ isPending: true, hasSession: false, offline: false, hasHint: true }),
    ).toBe('pending')
  })

  test('the stored hint round-trips and rejects anything malformed', () => {
    const hint = { email: 'qa@localcvbuilder.test', confirmedAt: 1_700_000_000_000 }
    expect(parseSessionHint(serializeSessionHint(hint))).toEqual(hint)
    expect(SESSION_HINT_KEY).toBe('cvbuilder.session-hint.v1')
    for (const raw of [
      null,
      undefined,
      '',
      'not json',
      '{}',
      '{"email":"a@b.c"}',
      '{"confirmedAt":1}',
      '{"email":"","confirmedAt":1}',
      '{"email":"a@b.c","confirmedAt":"soon"}',
      '[]',
    ]) {
      expect(parseSessionHint(raw as string | null | undefined), String(raw)).toBeNull()
    }
  })
})

test.describe('offline access hint', () => {
  test('an email alone cannot open the editor without a connection', () => {
    expect(isOfflineOpenable(null)).toBe(false)
    const legacy = parseSessionHint(
      JSON.stringify({ email: 'qa@localcvbuilder.test', confirmedAt: 1 }),
    )
    expect(legacy).toEqual({ email: 'qa@localcvbuilder.test', confirmedAt: 1 })
    // Every account on the browser would answer to the same address; there is
    // no database to open, so the wall must stay.
    expect(isOfflineOpenable(legacy)).toBe(false)
  })

  test('a hint with a valid account id opens that offline workspace', () => {
    const hint = parseSessionHint(
      serializeSessionHint({
        email: 'qa@localcvbuilder.test',
        userId: 'acct-1',
        confirmedAt: 1,
      }),
    )
    expect(hint).toEqual({
      email: 'qa@localcvbuilder.test',
      userId: 'acct-1',
      confirmedAt: 1,
    })
    expect(isOfflineOpenable(hint)).toBe(true)
  })

  test('an id that could name something else is dropped, not trusted', () => {
    const hint = parseSessionHint(
      JSON.stringify({
        email: 'qa@localcvbuilder.test',
        userId: '../cvbuilder.cv',
        confirmedAt: 1,
      }),
    )
    expect(hint?.userId).toBeUndefined()
    expect(isOfflineOpenable(hint)).toBe(false)
  })
})
