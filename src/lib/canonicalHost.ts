/**
 * `www` → apex redirect for the single Worker that serves the whole site.
 *
 * Apex (`localcvbuilder.com`) is the canonical origin: the session cookie, the
 * canonical tags and the CSP all name it, so a `www.` request must not render a
 * second copy of the app. Cloudflare gives us both hostnames on the same
 * Worker; this decides the redirect before anything else runs.
 *
 * Exact hostname matching only. `endsWith('localcvbuilder.com')` would also
 * accept `www.localcvbuilder.com.evil.com`, and a lookalike origin must never
 * be redirected to (or served from) the real site.
 *
 * Lives outside `worker/index.ts` because that file imports
 * `cloudflare:workers`, which a test cannot load (same pattern as
 * `assetFallback.ts` and `cspReport.ts`).
 */

export const APEX_HOST = 'localcvbuilder.com'
export const WWW_HOST = `www.${APEX_HOST}`

/**
 * Returns the apex URL for a `www.` request, or `null` for every other host.
 * The path, query string and fragment are preserved; only the host changes.
 */
export function wwwRedirect(url: URL): URL | null {
  if (url.hostname !== WWW_HOST) return null
  const target = new URL(url.toString())
  target.hostname = APEX_HOST
  return target
}
