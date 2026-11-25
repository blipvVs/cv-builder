import { expect, test } from '@playwright/test'
import { fetchStaticAsset, isApiPath, isStaticAssetPath } from '../../src/lib/assetFallback'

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

function fakeAssets(body = 'from-assets', init: ResponseInit = { status: 200 }) {
  const calls: Request[] = []
  const assets = {
    async fetch(request: Request) {
      calls.push(request)
      return new Response(body, { ...init, headers: { 'x-served-by': 'assets', ...init.headers } })
    },
  }
  return { assets, calls }
}

/** What `not_found_handling = "single-page-application"` really returns. */
function spaShell() {
  return new Response('<!doctype html><html><body>shell</body></html>', {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'x-served-by': 'assets' },
  })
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
    expect(await fetchStaticAsset(new Request('https://localcvbuilder.com/'), undefined)).toBeNull()
    expect(
      await fetchStaticAsset(new Request('https://localcvbuilder.com/api/cv'), undefined),
    ).toBeNull()
  })
})

/**
 * The assets layer answers a missing file with the HTML shell and a 200
 * because of the SPA fallback. For a route that is correct; for `/assets/*`,
 * `/og/*` or anything with a file extension it hides a broken deploy behind a
 * MIME error in the console.
 */
test.describe('missing static assets', () => {
  const assetsWith = (respond: () => Response) => ({
    fetch: async () => respond(),
  })

  test('a bundle path served the SPA shell becomes a real 404', async () => {
    const request = new Request('https://localcvbuilder.com/assets/does-not-exist.js')
    const response = await fetchStaticAsset(request, assetsWith(spaShell))
    expect(response).not.toBeNull()
    expect(response!.status).toBe(404)
    expect(response!.headers.get('content-type')).toContain('text/plain')
    expect(response!.headers.get('x-content-type-options')).toBe('nosniff')
    expect(await response!.text()).not.toContain('<html')
  })

  test('og images and bare extensions are treated as files too', async () => {
    for (const path of [
      '/og/missing-card.png',
      '/assets/abc123.css',
      '/fonts/not-there.woff2',
      '/data/missing.json',
      '/sitemap-check.xml',
    ]) {
      const response = await fetchStaticAsset(
        new Request(`https://localcvbuilder.com${path}`),
        assetsWith(spaShell),
      )
      expect(response!.status, path).toBe(404)
    }
  })

  test('real files, routes and the SPA fallback keep passing through', async () => {
    const png = () =>
      new Response('png-bytes', { status: 200, headers: { 'content-type': 'image/png' } })
    const ok = await fetchStaticAsset(
      new Request('https://localcvbuilder.com/og/cv-builder-og.png'),
      { fetch: async () => png() },
    )
    expect(ok!.status).toBe(200)
    expect(await ok!.text()).toBe('png-bytes')

    // A route with no extension is the SPA's job, never a 404 from us.
    for (const path of ['/', '/app', '/app/deep/path', '/nope-page']) {
      const response = await fetchStaticAsset(
        new Request(`https://localcvbuilder.com${path}`),
        assetsWith(spaShell),
      )
      expect(response!.status, path).toBe(200)
      expect(response!.headers.get('content-type')).toContain('text/html')
    }
  })

  test('a genuine 404 from the assets layer is passed through untouched', async () => {
    const response = await fetchStaticAsset(
      new Request('https://localcvbuilder.com/assets/gone.js'),
      assetsWith(() => new Response('nope', { status: 404 })),
    )
    expect(response!.status).toBe(404)
    expect(await response!.text()).toBe('nope')
  })

  test('isStaticAssetPath only claims real files', () => {
    for (const path of ['/assets/x.js', '/og/x.png', '/a/b.css', '/x.woff2', '/x.JSON']) {
      expect(isStaticAssetPath(path), path).toBe(true)
    }
    for (const path of ['/', '/app', '/app/deep/path', '/apiary', '/login', '/assets']) {
      expect(isStaticAssetPath(path), path).toBe(false)
    }
  })
})
