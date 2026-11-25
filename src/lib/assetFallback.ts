/**
 * Static-asset hand-off for the single Worker that serves the whole apex.
 *
 * `/api/*` (and the bare `/api`) belongs to `worker/index.ts`; every other
 * path is the built site, uploaded as Workers static assets from `./dist`.
 * The assets layer also applies `public/_headers` and the SPA fallback, so the
 * Worker must not answer those requests itself.
 *
 * This lives outside `worker/index.ts` for the same reason as `cspReport.ts`:
 * that file imports `cloudflare:workers` and cannot be loaded by a test.
 */

export interface StaticAssetsBinding {
  fetch(request: Request): Promise<Response>
}

export function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/')
}

/**
 * Resolves a non-API request against the assets binding.
 *
 * Returns `null` when the Worker should keep handling the request: `/api/*`,
 * or a local environment without the binding (the pre-assets behaviour).
 */
export function fetchStaticAsset(
  request: Request,
  assets: StaticAssetsBinding | undefined,
): Promise<Response> | null {
  if (!assets) return null
  const { pathname } = new URL(request.url)
  if (isApiPath(pathname)) return null
  return assets.fetch(request)
}
