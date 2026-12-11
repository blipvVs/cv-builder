import { useEffect } from 'react'
import { ArrowLeft } from 'lucide-react'
import { AdSlot } from '@/components/ads/AdSlot'
import { SiteLayout } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import { contentFragment } from '@/lib/guides'
import { staticDescription, staticTitle } from '@/lib/staticRoutes'
import { useT } from '@/i18n'

/**
 * `/about` — who runs cv-builder and what the product deliberately does not do.
 *
 * The prose is the reviewed fragment from `content/about.html`, injected as-is.
 * Its `<h1>` is the page heading; this component must not render another one.
 */
export function AboutPage() {
  const t = useT()

  useEffect(() => {
    document.title = staticTitle(t, '/about')
    applyPageMeta({ path: '/about' })
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', staticDescription(t, '/about') ?? '')
  }, [t])

  return (
    <SiteLayout>
      <div className="legal-page">
        <div className="legal-page__inner">
          <a href="/" className="legal-back">
            <ArrowLeft size={14} aria-hidden="true" />
            {t('legal.back')}
          </a>
          <div
            className="legal-body legal-body--article"
            dangerouslySetInnerHTML={{ __html: contentFragment('/about') }}
          />
          <AdSlot />
        </div>
      </div>
    </SiteLayout>
  )
}
