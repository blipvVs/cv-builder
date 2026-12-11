import { renderToString } from 'react-dom/server'
import { LocaleProvider } from '@/i18n'
import { translatorFor } from '@/i18n/core'
import { LandingPage } from '@/pages/LandingPage'
import { LegalPage } from '@/pages/LegalPage'
import { SupportPage } from '@/pages/SupportPage'
import { useUiStore } from '@/store/useUiStore'
import { staticDescription, staticTitle, type StaticPath } from '@/lib/staticRoutes'

/**
 * Build-time renderer for the public pages (`npm run build`, second Vite pass).
 *
 * It is intentionally not a router: `scripts/prerender.mjs` asks for one known
 * path at a time and writes the markup into a static HTML file. The browser
 * still boots the same React tree, so hydration replaces this markup with an
 * identical one. No effect runs here — `applyPageMeta`, the document title and
 * the AdSense queue are all client-only, and the prerender script writes the
 * head itself from `src/lib/staticRoutes.ts`.
 *
 * The editor (`/app*`, `/editor*`) is never rendered here.
 */
export function renderStaticPage(path: StaticPath): string {
  // The build has no stored preference and no `matchMedia`. Pin the theme so
  // the server markup is deterministic; `main.tsx` only hydrates when the
  // reader's effective theme is also light, and falls back to a fresh render
  // otherwise. Without this, a dark-mode build machine would bake the sun
  // icon into a light-themed page.
  useUiStore.setState({ theme: 'light' })

  return renderToString(<LocaleProvider>{pageFor(path)}</LocaleProvider>)
}

function pageFor(path: StaticPath) {
  switch (path) {
    case '/':
      return <LandingPage />
    case '/privacy':
      return <LegalPage kind="privacy" />
    case '/terms':
      return <LegalPage kind="terms" />
    case '/contact':
      return <LegalPage kind="contact" />
    case '/support':
      return <SupportPage />
  }
}

/**
 * The head the prerender script writes for a route. English on purpose: it is
 * the same language `LocaleProvider` picks in Node, and `main.tsx` only
 * hydrates a document whose reader locale is English.
 */
export function staticHead(path: StaticPath): { title: string; description: string | null } {
  const t = translatorFor('en')
  return { title: staticTitle(t, path), description: staticDescription(t, path) }
}

export { STATIC_PATHS } from '@/lib/staticRoutes'
export type { StaticPath } from '@/lib/staticRoutes'
