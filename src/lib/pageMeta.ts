import { SITE_ORIGIN } from './site'

/**
 * Per-route social and crawler metadata.
 *
 * The Pages build has a single `index.html`, so the static tags are the
 * landing page's. Every other route rewrites them in an effect: without this,
 * `/app` and `/login` would inherit `<link rel="canonical" href=".../">` and
 * `<meta name="robots" content="index, follow">`, i.e. tell crawlers they are
 * duplicates of the landing page and invite indexing of a private editor.
 *
 * Caveat, accepted: a crawler that does not execute JavaScript still sees the
 * static landing-page tags. The hosted editor is a client-rendered SPA, so
 * there is no server-side head to vary without a Pages Function (an M4 item).
 */

interface PageMetaOptions {
  /** Absolute path on this origin, e.g. `/privacy`. Omit for not-found. */
  path?: string
  /** Private or unknown pages: `noindex, follow` and no canonical. */
  noindex?: boolean
}

function canonicalLink(): HTMLLinkElement {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (existing) return existing
  const link = document.createElement('link')
  link.rel = 'canonical'
  document.head.appendChild(link)
  return link
}

function ogUrlMeta(): HTMLMetaElement {
  const existing = document.head.querySelector<HTMLMetaElement>('meta[property="og:url"]')
  if (existing) return existing
  const meta = document.createElement('meta')
  meta.setAttribute('property', 'og:url')
  document.head.appendChild(meta)
  return meta
}

function robotsMeta(): HTMLMetaElement {
  const existing = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
  if (existing) return existing
  const meta = document.createElement('meta')
  meta.name = 'robots'
  document.head.appendChild(meta)
  return meta
}

export function applyPageMeta({ path, noindex = false }: PageMetaOptions) {
  if (typeof document === 'undefined') return

  const robots = robotsMeta()

  if (noindex || !path) {
    // A canonical pointing somewhere else would fight the noindex, so these
    // pages get no canonical at all.
    document.head.querySelector('link[rel="canonical"]')?.remove()
    document.head.querySelector('meta[property="og:url"]')?.remove()
    robots.content = 'noindex, follow'
    return
  }

  const url = `${SITE_ORIGIN}${path}`
  canonicalLink().href = url
  ogUrlMeta().content = url
  robots.content = 'index, follow'
}
