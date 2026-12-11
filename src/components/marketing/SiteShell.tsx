import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { FileText, Moon, Sun } from 'lucide-react'
import { useUiStore } from '@/store/useUiStore'
import { useT } from '@/i18n'
import { APP_VERSION_LABEL } from '@/lib/version'
import { GITHUB_URL, GITHUB_LINK_ENABLED } from '@/lib/site'
import type { MessageKey } from '@/i18n'
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher'

const SITE_LINKS: Array<{ href: string; key: MessageKey }> = [
  { href: '/#features', key: 'site.nav.features' },
  { href: '/#templates', key: 'site.nav.templates' },
  { href: '/#privacy', key: 'site.nav.privacy' },
  { href: '/#faq', key: 'site.nav.faq' },
  { href: '/support', key: 'site.nav.support' },
]

export function BrandMark({ compact = false }: { compact?: boolean }) {
  const t = useT()
  return (
    <a href="/" className="site-brand" aria-label={t('site.brandHome')}>
      <span className="site-brand__mark" aria-hidden="true">
        <FileText size={17} strokeWidth={2} />
      </span>
      {compact ? null : (
        <span className="site-brand__text">
          <span className="site-brand__name">cv-builder</span>
          <span className="site-brand__sub">{t('site.brandSub')}</span>
        </span>
      )}
    </a>
  )
}

function ThemeToggle() {
  const theme = useUiStore((state) => state.theme)
  const toggleTheme = useUiStore((state) => state.toggleTheme)
  const t = useT()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <button
      type="button"
      className="site-icon-btn"
      aria-label={theme === 'dark' ? t('site.theme.lightTitle') : t('site.theme.darkTitle')}
      title={theme === 'dark' ? t('site.theme.light') : t('site.theme.dark')}
      onClick={toggleTheme}
    >
      {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  )
}

export function SiteHeader() {
  const t = useT()
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <BrandMark />
        <nav className="site-nav" aria-label={t('site.nav.primary')}>
          {SITE_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="site-nav__link">
              {t(link.key)}
            </a>
          ))}
          {GITHUB_LINK_ENABLED ? (
            <a
              href={GITHUB_URL}
              className="site-nav__link"
              target="_blank"
              rel="noreferrer noopener"
              aria-label={t('site.githubTitle')}
            >
              {t('site.github')}
            </a>
          ) : null}
        </nav>
        <div className="site-header__actions">
          <ThemeToggle />
          <LanguageSwitcher />
          <a href="/login" className="site-header__signin">
            {t('site.nav.signIn')}
          </a>
          <a href="/app" className="site-btn site-btn--primary site-btn--sm">
            {t('site.nav.openEditor')}
          </a>
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  const t = useT()
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <BrandMark />
          <p>{t('footer.tagline')}</p>
          <span className="site-footer__badge">
            <span className="site-dot" aria-hidden="true" />
            {t('footer.badge')}
          </span>
        </div>
        <div className="site-footer__col">
          <h2>{t('footer.product')}</h2>
          <a href="/app">{t('footer.openEditor')}</a>
          <a href="/#templates">{t('footer.templates')}</a>
          <a href="/#features">{t('footer.features')}</a>
          <a href="/#faq">{t('footer.faq')}</a>
          <a href="/guides">{t('footer.guides')}</a>
        </div>
        <div className="site-footer__col">
          <h2>{t('footer.trust')}</h2>
          <a href="/privacy">{t('footer.privacy')}</a>
          <a href="/terms">{t('footer.terms')}</a>
          <a href="/contact">{t('footer.contact')}</a>
          <a href="/about">{t('footer.about')}</a>
          <a href="/login">{t('footer.signIn')}</a>
          <a href="/#privacy">{t('footer.howStorage')}</a>
          <a href="/support">{t('footer.support')}</a>
          {/* The GitHub link stays off until the repository is public; a 404 on
              a free product reads as a broken promise. See src/lib/site.ts. */}
          {GITHUB_LINK_ENABLED ? (
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={t('site.githubTitle')}
            >
              {t('footer.github')}
            </a>
          ) : null}
          {GITHUB_LINK_ENABLED ? (
            <a href={`${GITHUB_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer noopener">
              {t('footer.license')}
            </a>
          ) : (
            <span className="site-footer__muted">{t('footer.license')}</span>
          )}
        </div>
        <div className="site-footer__col">
          <h2>{t('footer.status')}</h2>
          <span className="site-footer__muted">{t('footer.freeToUse')}</span>
          <span className="site-footer__muted">{t('footer.supportNote')}</span>
          <span className="site-footer__muted">{t('footer.noAccount')}</span>
          <span className="site-footer__muted">{t('footer.noUploads')}</span>
        </div>
      </div>
      <div className="site-footer__bottom">
        <span>{t('footer.copyright', { year: new Date().getFullYear() })}</span>
        <span>{t('footer.builtFor')}</span>
        <span className="site-footer__version" data-testid="app-version">{APP_VERSION_LABEL}</span>
      </div>
    </footer>
  )
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const t = useT()
  return (
    <div className="site-shell">
      <a href="#main" className="skip-link">
        {t('site.skip')}
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  )
}
