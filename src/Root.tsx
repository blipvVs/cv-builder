import { Suspense, lazy, useEffect, useState } from 'react'
import { LandingPage } from '@/pages/LandingPage'
import { LegalPage } from '@/pages/LegalPage'
import { LoginPage } from '@/pages/LoginPage'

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
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <span className="boot-screen__mark" aria-hidden="true" />
      <span>Opening your local workspace…</span>
    </div>
  )
}

export function Root() {
  const pathname = usePathname()
  const normalized = pathname.replace(/\/+$/, '') || '/'

  if (normalized === '/app' || normalized === '/editor') {
    return (
      <Suspense fallback={<EditorFallback />}>
        <EditorApp />
      </Suspense>
    )
  }

  if (normalized === '/privacy') return <LegalPage kind="privacy" />
  if (normalized === '/terms') return <LegalPage kind="terms" />
  if (normalized === '/contact') return <LegalPage kind="contact" />
  if (normalized === '/login') return <LoginPage />

  return <LandingPage />
}
