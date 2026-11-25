import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { FileText, Moon, Sun } from 'lucide-react'
import { useUiStore } from '@/store/useUiStore'

export const SITE_LINKS = [
  { href: '/#features', label: 'Features' },
  { href: '/#templates', label: 'Templates' },
  { href: '/#privacy', label: 'Privacy' },
  { href: '/#faq', label: 'FAQ' },
]

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <a href="/" className="site-brand" aria-label="cv-builder home">
      <span className="site-brand__mark" aria-hidden="true">
        <FileText size={17} strokeWidth={2} />
      </span>
      {compact ? null : (
        <span className="site-brand__text">
          <span className="site-brand__name">cv-builder</span>
          <span className="site-brand__sub">Local-first CV studio</span>
        </span>
      )}
    </a>
  )
}

function ThemeToggle() {
  const theme = useUiStore((state) => state.theme)
  const toggleTheme = useUiStore((state) => state.toggleTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <button
      type="button"
      className="site-icon-btn"
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
      onClick={toggleTheme}
    >
      {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  )
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <BrandMark />
        <nav className="site-nav" aria-label="Primary">
          {SITE_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="site-nav__link">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="site-header__actions">
          <ThemeToggle />
          <a href="/login" className="site-header__signin">
            Sign in
          </a>
          <a href="/app" className="site-btn site-btn--primary site-btn--sm">
            Open editor
          </a>
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <BrandMark />
          <p>
            A private, deterministic CV builder. Your document stays in your browser unless you
            explicitly export or back it up.
          </p>
          <span className="site-footer__badge">
            <span className="site-dot" aria-hidden="true" />
            Local-first by design
          </span>
        </div>
        <div className="site-footer__col">
          <h2>Product</h2>
          <a href="/app">Open editor</a>
          <a href="/#templates">Templates</a>
          <a href="/#features">Features</a>
          <a href="/#faq">FAQ</a>
        </div>
        <div className="site-footer__col">
          <h2>Trust</h2>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/contact">Contact</a>
          <a href="/login">Sign in</a>
          <a href="/#privacy">How local storage works</a>
        </div>
        <div className="site-footer__col">
          <h2>Status</h2>
          <span className="site-footer__muted">Public beta</span>
          <span className="site-footer__muted">No account required</span>
          <span className="site-footer__muted">No CV uploads</span>
        </div>
      </div>
      <div className="site-footer__bottom">
        <span>
          © {new Date().getFullYear()} LocalCVBuilder. cv-builder is a product of
          LocalCVBuilder, Hong Kong SAR.
        </span>
        <span>Built for people who would rather not upload their CV.</span>
      </div>
    </footer>
  )
}

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  )
}
