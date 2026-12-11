import type { Translator } from '@/i18n'

/**
 * The public pages that are written to disk as complete HTML at build time.
 *
 * `scripts/prerender.mjs` renders each one with `src/entry-server.tsx` and
 * writes `dist/index.html` (for `/`) or `dist/<name>.html`. Cloudflare's
 * default `auto-trailing-slash` HTML handling serves `/privacy` from
 * `dist/privacy.html` with a 200, so the canonical URL keeps its exact shape.
 *
 * Title and description live here, not in the pages, because the build has to
 * write the same head the page sets in its effect. Both callers read this
 * module, so a title change cannot leave the static HTML stale.
 */
export type StaticPath = '/' | '/privacy' | '/terms' | '/contact' | '/support'

export const STATIC_PATHS: readonly StaticPath[] = [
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
  }
}

/**
 * The description the page leaves in the head. The legal pages have never set
 * one, so they inherit the landing description exactly as they do at runtime;
 * `null` means "leave the static tag alone" and the prerender script does.
 */
export function staticDescription(t: Translator, path: StaticPath): string | null {
  if (path === '/') return t('landing.meta.description')
  if (path === '/support') return t('support.lead')
  return null
}
