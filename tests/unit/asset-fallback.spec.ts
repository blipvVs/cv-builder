import { expect, test } from '@playwright/test'
import { fetchStaticAsset, isApiPath } from '../../src/lib/assetFallback'

/**
 * One Worker now serves the API and the built site. The rule is binary:
 * `/api/*` is the Worker's, everything else is the assets layer (which also
 * applies `public/_headers` and the SPA fallback). If this ever flips, the
 * site either 404s on `/app/deep/path` or the API starts answering with
 * index.html.
 *
 * `fetchStaticAsset` returns `null` exactly when the Worker must keep its own
 * routes, so these cases pin both directions without importing
 * `worker/index.ts` (it cannot be loaded outside workerd).
 */

function fakeAssets(body = 'from-assets') {
  const calls: Request[] = []
  const assets = {
    async fetch(request: Request) {
      calls.push(request)
      return new Response(body, { status: 200, headers: { 'x-served-by': 'assets' } })
    },
  }
  return { assets, calls }
}

test.describe('static asset fallback', () => {
  test('non-API paths are handed to ASSETS untouched', async () => {
    const { assets, calls } = fakeAssets()
    for (const path of ['/', '/app', '/app/deep/path', '/og/cv-builder-og.png', '/apiary']) {
      const request = new Request(`https://localcvbuilder.com${path}`)
      const response = await fetchStaticAsset(request, assets)
      expect(response, path).not.toBeNull()
      expect(response!.headers.get('x-served-by')).toBe('assets')
      expect(calls.at(-1)?.url).toBe(request.url)
      expect(isApiPath(path), path).toBe(false)
    }
    expect(calls).toHaveLength(5)
  })

  test('query strings and hashes stay on the original request', async () => {
    const { assets, calls } = fakeAssets()
    const request = new Request('https://localcvbuilder.com/app?template=swiss#top')
    await fetchStaticAsset(request, assets)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toBe(request)
    expect(calls[0].url).toContain('?template=swiss')
  })

  test('/api and /api/* are left to the Worker', async () => {
    const { assets, calls } = fakeAssets()
    for (const path of ['/api', '/api/', '/api/cv', '/api/cv/download', '/api/auth/get-session', '/api/csp-report', '/api/migrate']) {
      const response = await fetchStaticAsset(new Request(`https://localcvbuilder.com${path}`), assets)
      expect(response, path).toBeNull()
      expect(isApiPath(path), path).toBe(true)
    }
    expect(calls).toHaveLength(0)
  })

  test('without an ASSETS binding the old behaviour is unchanged', async () => {
    await expect(fetchStaticAsset(new Request('https://localcvbuilder.com/'), undefined)).toBeNull()
    await expect(
      fetchStaticAsset(new Request('https://localcvbuilder.com/api/cv'), undefined),
    ).toBeNull()
  })
})
