import { expect, test } from '@playwright/test'
import { APEX_HOST, wwwRedirect } from '../../src/lib/canonicalHost'

/**
 * `www.localcvbuilder.com` must never render the app: apex is canonical, and a
 * second origin would split the session cookie. The Worker sends a permanent
 * redirect (301 for GET/HEAD, 308 for other methods) before the assets layer
 * sees the request.
 *
 * These cases pin the host check itself. Exact matching matters: a suffix test
 * would also redirect `www.localcvbuilder.com.evil.com` to the real apex.
 */

test.describe('www to apex redirect', () => {
  test('www keeps the path, query and fragment', () => {
    const target = wwwRedirect(
      new URL('https://www.localcvbuilder.com/app/deep/path?template=swiss&x=1#top'),
    )
    expect(target).not.toBeNull()
    expect(target!.toString()).toBe(
      'https://localcvbuilder.com/app/deep/path?template=swiss&x=1#top',
    )
    expect(target!.hostname).toBe(APEX_HOST)
  })

  test('www root becomes the apex root', () => {
    const target = wwwRedirect(new URL('https://www.localcvbuilder.com/'))
    expect(target!.toString()).toBe('https://localcvbuilder.com/')
  })

  test('the scheme and port are carried over, not hard-coded', () => {
    expect(wwwRedirect(new URL('http://www.localcvbuilder.com/privacy'))!.toString()).toBe(
      'http://localcvbuilder.com/privacy',
    )
    expect(wwwRedirect(new URL('https://www.localcvbuilder.com:8443/app'))!.toString()).toBe(
      'https://localcvbuilder.com:8443/app',
    )
  })

  test('the apex itself is not redirected', () => {
    expect(wwwRedirect(new URL('https://localcvbuilder.com/'))).toBeNull()
    expect(wwwRedirect(new URL('https://localcvbuilder.com/app?x=1'))).toBeNull()
  })

  test('lookalike and subdomains are never redirected', () => {
    for (const host of [
      'api.localcvbuilder.com',
      'evil-www.localcvbuilder.com',
      'www.localcvbuilder.com.evil.com',
      'localcvbuilder.com.evil.com',
      'wwwlocalcvbuilder.com',
      'www.localcvbuilder.co',
    ]) {
      expect(wwwRedirect(new URL(`https://${host}/app`)), host).toBeNull()
    }
  })
})
