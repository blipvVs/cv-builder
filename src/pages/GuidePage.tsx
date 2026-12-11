import { useEffect } from 'react'
import { AdSlot } from '@/components/ads/AdSlot'
import { SiteLayout } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import { contentFragment, type GuideSlug } from '@/lib/guides'
import { staticDescription, staticTitle } from '@/lib/staticRoutes'
import { useT } from '@/i18n'

/**
 * `/guides/<slug>` — one reviewed guide.
 *
 * The fragment supplies the heading and the whole body; the page adds only the
 * two ways on (the index and the editor) and an ad unit, because the About page
 * tells readers that guide pages carry advertising. Guide prose is English on
 * purpose: the owner chose English-first for the content round.
 */
export function GuidePage({ slug }: { slug: GuideSlug }) {
  const t = useT()
  const route = `/guides/${slug}` as const

  useEffect(() => {
    document.title = staticTitle(t, route)
    applyPageMeta({ path: route })
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', staticDescription(t, route) ?? '')
  }, [route, t])

  return (
    <SiteLayout>
      <div className="legal-page">
        <div className="legal-page__inner">
          <div
            className="legal-body legal-body--article"
            dangerouslySetInnerHTML={{ __html: contentFragment(route) }}
          />
          <div className="legal-guide__footer">
            <a href="/guides" className="legal-guide__all">
              All guides
            </a>
            <a href="/app" className="site-btn site-btn--primary">
              Open the editor
            </a>
          </div>
          <AdSlot />
        </div>
      </div>
    </SiteLayout>
  )
}
