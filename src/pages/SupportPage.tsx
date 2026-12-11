import { useEffect } from 'react'
import { ArrowLeft, Coffee, ShieldCheck } from 'lucide-react'
import { SiteLayout } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import { staticDescription, staticTitle } from '@/lib/staticRoutes'
import { BUYMEACOFFEE_ENABLED, BUYMEACOFFEE_URL, GITHUB_LINK_ENABLED, GITHUB_URL } from '@/lib/site'
import { useT } from '@/i18n'

/**
 * `/support` — the one page that asks for money, and only optionally.
 *
 * There is no payment form and no embedded widget: the button is a plain
 * outbound link to Buy Me a Coffee, opened in a new tab with no referrer. The
 * copy repeats the product promise (free, no paid tier, the CV never leaves the
 * browser) so this page cannot be mistaken for a paid offering.
 */
export function SupportPage() {
  const t = useT()

  useEffect(() => {
    // Same helpers the build-time prerender uses. See src/lib/staticRoutes.ts.
    document.title = staticTitle(t, '/support')
    applyPageMeta({ path: '/support' })
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', staticDescription(t, '/support') ?? '')
  }, [t])

  return (
    <SiteLayout>
      <div className="legal-page">
        <div className="legal-page__inner">
          <a href="/" className="legal-back">
            <ArrowLeft size={14} aria-hidden="true" />
            {t('support.backHome')}
          </a>
          <span className="site-eyebrow">{t('support.eyebrow')}</span>
          <h1>{t('support.title')}</h1>
          <div className="legal-body">
            <p className="legal-lead">{t('support.lead')}</p>

            <p>{t('support.body')}</p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              {BUYMEACOFFEE_ENABLED ? (
                <a
                  href={BUYMEACOFFEE_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="site-btn site-btn--primary"
                  data-testid="support-coffee"
                >
                  <Coffee size={16} aria-hidden="true" />
                  {t('support.coffeeCta')}
                </a>
              ) : (
                <p className="text-[13px] font-medium text-ink-2" data-testid="support-unavailable">
                  {t('support.unavailable')}
                </p>
              )}
              <a href="/app" className="site-btn site-btn--secondary">
                {t('support.openEditor')}
              </a>
            </div>
            {BUYMEACOFFEE_ENABLED ? (
              <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">
                {t('support.coffeeNote')}
              </p>
            ) : null}
            <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">
              {t('support.otherWays')}
            </p>
            {GITHUB_LINK_ENABLED ? (
              <p className="mt-2 text-[12.5px]">
                <a
                  href={GITHUB_URL}
                  className="underline underline-offset-4"
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={t('site.githubTitle')}
                >
                  {t('landing.open.link')}
                </a>
              </p>
            ) : null}

            <h2>{t('support.freeTitle')}</h2>
            <p>{t('support.freeBody')}</p>

            <h2>{t('support.dataTitle')}</h2>
            <p>{t('support.dataBody')}</p>

            <p className="mt-6 text-[13px] text-ink-2">{t('support.thanks')}</p>

            <p className="mt-8 flex items-center gap-2 text-[12.5px] text-ink-3">
              <ShieldCheck size={14} aria-hidden="true" />
              <a href="/">{t('support.backHome')}</a>
            </p>
          </div>
        </div>
      </div>
    </SiteLayout>
  )
}
