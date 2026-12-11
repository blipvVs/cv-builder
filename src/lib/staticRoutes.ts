import type { Translator } from '@/i18n'
import { CONTENT_PAGES, contentPage, type GuideSlug } from '@/lib/guides'

/**
 * The public pages that are written to disk as complete HTML at build time.
 *
 * `scripts/prerender.mjs` renders each one with `src/entry-server.tsx` and
 * writes `dist/index.html` (for `/`), `dist/<name>.html` or
 * `dist/guides/<slug>.html`. Cloudflare's default `auto-trailing-slash` HTML
 * handling serves those files with a 200 at the clean URL, so the canonical
 * address keeps its exact shape.
 *
 * Title and description live in `content/manifest.json` for the About page and
 * the guides, and in the dictionaries for the landing and legal pages. Both
 * the page effect and the build read this module, so a title change cannot
 * leave the static HTML stale.
 */
export type StaticPath =
  | '/'
  | '/about'
  | '/guides'
  | '/privacy'
  | '/terms'
  | '/contact'
  | '/support'
  | `/guides/${GuideSlug}`

/**
 * The reviewed content pages (About, the guide index and ten guides) followed
 * by the hand-written marketing and legal pages. Fixed order: the manifest's,
 * then the routes that existed before this round.
 */
export const STATIC_PATHS: readonly StaticPath[] = [
  ...CONTENT_PAGES.map((page) => page.route as StaticPath),
  '/',
  '/privacy',
  '/terms',
  '/contact',
  '/support',
]

export function staticTitle(t: Translator, path: StaticPath): string {
  switch (path) {
    case '/':
      return t('landing.meta.title')
    case '/privacy':
      return `${t('legal.privacy')} — cv-builder`
    case '/terms':
      return `${t('legal.terms')} — cv-builder`
    case '/contact':
      return `${t('legal.contact')} — cv-builder`
    case '/support':
      return t('support.metaTitle')
    default: {
      const page = contentPage(path)
      if (!page) throw new Error(`No title is declared for ${path}`)
      return page.title
    }
  }
}

/**
 * The description the page leaves in the head. The about page, the guides and
 * the landing page carry their own; `/support` reuses its lead, and the other
 * legal pages have never set one, so they inherit the landing description
 * exactly as they do at runtime. `null` means "leave the static tag alone".
 */
export function staticDescription(t: Translator, path: StaticPath): string | null {
  if (path === '/') return t('landing.meta.description')
  if (path === '/support') return t('support.lead')
  return contentPage(path)?.description ?? null
}
