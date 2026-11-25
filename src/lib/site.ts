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
