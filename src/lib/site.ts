/**
 * The one place the public origin is written.
 *
 * Deliberately a literal, not `import.meta.env`: the canonical URL, the
 * sitemap, the Open Graph image and `security.txt` must describe the site a
 * crawler is actually reading, so a build flag cannot point them at a staging
 * host by accident. When the domain changes, change it here and in the four
 * static files under `public/` (tests/smoke/routes.spec.ts fails if they drift).
 *
 * No trailing slash: callers concatenate `'/'` or a path.
 */
export const SITE_ORIGIN = 'https://localcvbuilder.com'

export const SITE_NAME = 'cv-builder'

/**
 * Public source repository. The link is built and rendered only while the repo
 * is public: a 404 GitHub page on a free product reads as a broken promise.
 * Flipping this one constant (and redeploying) is the whole switch — the repo
 * itself is not public yet, so the footer link stays off.
 *
 * Before flipping: run a full-history secret scan (see SECURITY.md) and make
 * the repository public.
 */
export const GITHUB_URL = 'https://github.com/ssgterrence/cv-builder'
export const GITHUB_LINK_ENABLED = false

/**
 * Buy Me a Coffee handle. The account is the owner's; the page only needs the
 * handle, so replacing it here changes every link on the site.
 *
 * The handle has not been registered yet (buymeacoffee.com/localcvbuilder was
 * still 404 on 2026-11-27). The owner asked for the button to ship pointing at
 * it, so the link stays live; set BUYMEACOFFEE_ENABLED to false to show
 * `support.unavailable` instead until the account exists.
 */
export const BUYMEACOFFEE_HANDLE = 'localcvbuilder'
export const BUYMEACOFFEE_ENABLED = true
export const BUYMEACOFFEE_URL = `https://www.buymeacoffee.com/${BUYMEACOFFEE_HANDLE}`
