import { expect, test } from '@playwright/test'
import {
  accessState,
  isEditorPath,
  safeEditorNext,
  safeNextPath,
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
