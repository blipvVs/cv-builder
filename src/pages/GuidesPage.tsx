import { useEffect } from 'react'
import { AdSlot } from '@/components/ads/AdSlot'
import { SiteLayout } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import { contentFragment } from '@/lib/guides'
import { staticDescription, staticTitle } from '@/lib/staticRoutes'
import { useT } from '@/i18n'

/**
 * `/guides` — the index of the ten CV writing guides.
 *
 * The fragment carries the one `<h1>` and the list; everything around it is
 * the same shell as `/support` and the legal pages.
 */
export function GuidesPage() {
  const t = useT()

  useEffect(() => {
    document.title = staticTitle(t, '/guides')
    applyPageMeta({ path: '/guides' })
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', staticDescription(t, '/guides') ?? '')
  }, [t])

  return (
    <SiteLayout>
      <div className="legal-page">
        <div className="legal-page__inner">
          <div
            className="legal-body legal-body--article"
            dangerouslySetInnerHTML={{ __html: contentFragment('/guides') }}
          />
          <AdSlot />
        </div>
      </div>
    </SiteLayout>
  )
}
