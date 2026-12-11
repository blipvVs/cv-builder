import { Suspense, lazy, useEffect, useState } from 'react'
import { AboutPage } from '@/pages/AboutPage'
import { GuidePage } from '@/pages/GuidePage'
import { GuidesPage } from '@/pages/GuidesPage'
import { LandingPage } from '@/pages/LandingPage'
import { LegalPage } from '@/pages/LegalPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SupportPage } from '@/pages/SupportPage'
import { isGuideSlug } from '@/lib/guides'
import {
  EditorAccessGate,
  EditorBootScreen,
} from '@/components/app/EditorAccessGate'
import { isEditorPath } from '@/lib/accessGate'
import { LocaleProvider } from '@/i18n'

const EditorApp = lazy(() => import('@/App'))

function usePathname() {
  const [pathname, setPathname] = useState(() =>
    typeof window === 'undefined' ? '/' : window.location.pathname,
  )

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])

  return pathname
}

function EditorFallback() {
  return <EditorBootScreen />
}

export function Root() {
  return (
    <LocaleProvider>
      <Routes />
    </LocaleProvider>
  )
}

function Routes() {
  const pathname = usePathname()
  const normalized = pathname.replace(/\/+$/, '') || '/'

  if (isEditorPath(normalized)) {
    return (
      <Suspense fallback={<EditorFallback />}>
        <EditorAccessGate>
          <EditorApp />
        </EditorAccessGate>
      </Suspense>
    )
  }

  if (normalized === '/privacy') return <LegalPage kind="privacy" />
  if (normalized === '/terms') return <LegalPage kind="terms" />
  if (normalized === '/contact') return <LegalPage kind="contact" />
  if (normalized === '/support') return <SupportPage />
  if (normalized === '/about') return <AboutPage />
  if (normalized === '/guides') return <GuidesPage />
  if (normalized.startsWith('/guides/')) {
    const slug = normalized.slice('/guides/'.length)
    // Exactly one path segment, and a reviewed one: anything else is a 404 and
    // is never prerendered.
    if (!slug.includes('/') && isGuideSlug(slug)) return <GuidePage slug={slug} />
  }
  if (normalized === '/login') return <LoginPage />
  if (normalized === '/') return <LandingPage />

  // The host still answers 200 (a real 404 needs a Pages Function, tracked in
  // M4), but an unknown path must never look like the landing page.
  return <NotFoundPage />
}
