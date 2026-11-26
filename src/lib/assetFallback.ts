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
 * Paths that can only ever be a real file. Hashed bundles live under
 * `/assets/`, social cards under `/og/`, and a handful of extensions are
 * always files wherever they sit.
 */
const ASSET_PREFIXES = ['/assets/', '/og/']

const ASSET_EXTENSIONS = [
  '.js',
  '.mjs',
  '.css',
  '.map',
  '.json',
  '.webmanifest',
  '.txt',
  '.xml',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.webp',
  '.avif',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.wasm',
  '.pdf',
]

export function isStaticAssetPath(pathname: string): boolean {
  if (ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true
  const lower = pathname.toLowerCase()
  return ASSET_EXTENSIONS.some((extension) => lower.endsWith(extension))
}

/**
 * `not_found_handling = "single-page-application"` answers a missing file with
 * the HTML shell and a 200, so a broken asset reference would look like a
 * successful navigation and only fail later as a MIME error. That is fine for
 * a route, misleading for a file.
 */
function isSpaShellResponse(response: Response): boolean {
  if (response.status !== 200) return false
  const contentType = response.headers.get('content-type') ?? ''
  return contentType.toLowerCase().startsWith('text/html')
}

/**
 * Resolves a non-API request against the assets binding.
 *
 * Returns `null` when the Worker should keep handling the request: `/api/*`,
 * or a local environment without the binding (the pre-assets behaviour).
 *
 * A static-asset path that the assets layer answered with the SPA shell is a
 * missing file, so it becomes a real 404 instead of a page that pretends to
 * exist. A genuine 404 from the layer is passed through untouched.
 */
export async function fetchStaticAsset(
  request: Request,
  assets: StaticAssetsBinding | undefined,
): Promise<Response | null> {
  if (!assets) return null
  const { pathname } = new URL(request.url)
  if (isApiPath(pathname)) return null

  const response = await assets.fetch(request)
  if (isStaticAssetPath(pathname) && isSpaShellResponse(response)) {
    return new Response('Not found\n', {
      status: 404,
      statusText: 'Not Found',
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
  return response
}
