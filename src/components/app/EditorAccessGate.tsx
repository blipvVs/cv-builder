import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import {
  accessState,
  parseSessionHint,
  safeEditorNext,
  serializeSessionHint,
  SESSION_HINT_KEY,
  type AccessState,
  type SessionHint,
} from '@/lib/accessGate'
import {
  authClient,
  useSession,
  type AuthCapabilities,
  type SocialProvider,
} from '@/lib/auth-client'

/** Same copy as the route fallback in Root.tsx: the gate and the lazy chunk
 *  must look like one continuous boot, never like a blank page. */
export function EditorBootScreen() {
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <span className="boot-screen__mark" aria-hidden="true" />
      <span>Opening your local workspace…</span>
    </div>
  )
}

const PROVIDERS: Array<{ id: SocialProvider; label: string; glyph: string }> = [
  { id: 'google', label: 'Google', glyph: 'G' },
  { id: 'linkedin', label: 'LinkedIn', glyph: 'in' },
  { id: 'github', label: 'GitHub', glyph: 'GH' },
]

type CapabilityState =
  | { status: 'loading' }
  | { status: 'ready'; capabilities: AuthCapabilities }
  | { status: 'unavailable' }

function readSessionHint(): SessionHint | null {
  try {
    return parseSessionHint(window.localStorage.getItem(SESSION_HINT_KEY))
  } catch {
    return null
  }
}

function SignInWall({ offline }: { offline: boolean }) {
  const [nextPath] = useState(() =>
    safeEditorNext(
      typeof window === 'undefined'
        ? null
        : new URLSearchParams(window.location.search).get('next'),
    ),
  )
  const [state, setState] = useState<CapabilityState>({ status: 'loading' })
  const [busy, setBusy] = useState<SocialProvider | null>(null)
  const [error, setError] = useState('')

  const loadCapabilities = useCallback((signal?: AbortSignal) => {
    fetch('/api/auth/capabilities', { credentials: 'include', signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return (await response.json()) as AuthCapabilities
      })
      .then((capabilities) => {
        if (signal?.aborted) return
        setState({ status: 'ready', capabilities })
      })
      .catch(() => {
        if (signal?.aborted) return
        setState({ status: 'unavailable' })
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadCapabilities(controller.signal)
    return () => controller.abort()
  }, [loadCapabilities])

  const signInWith = async (provider: SocialProvider) => {
    setError('')
    setBusy(provider)
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: nextPath,
        errorCallbackURL: '/app',
      })
      if (result.error) {
        setError(`We could not start ${provider} sign-in. Try again in a moment.`)
      }
    } catch {
      setError(`We could not start ${provider} sign-in. Try again in a moment.`)
    } finally {
      setBusy(null)
    }
  }

  const configured =
    state.status === 'ready'
      ? PROVIDERS.filter((provider) => state.capabilities.providers?.[provider.id] === true)
      : []

  return (
    <div className="auth-page" data-testid="editor-sign-in-wall">
      <header className="auth-top">
        <BrandMark />
        <a href="/" className="auth-top__back">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to the homepage
        </a>
      </header>

      <main className="auth-main">
        <section className="auth-panel" aria-labelledby="editor-gate-title">
          <span className="site-eyebrow">Private beta</span>
          <h1 id="editor-gate-title">Sign in to open the editor</h1>
          <p className="auth-lead">
            The editor is open to invited beta users, so it sits behind a sign-in. Your CV is
            written and stored in this browser — signing in never uploads its content.
          </p>

          <div className="auth-providers">
            {offline ? (
              <div className="auth-notice auth-notice--warning" role="status">
                <strong>You are offline.</strong>
                <span>
                  Signing in needs a connection. Once this browser has confirmed a sign-in, the
                  editor opens without one.
                </span>
              </div>
            ) : state.status === 'loading' ? (
              <div className="auth-loading" role="status">
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                Checking sign-in options…
              </div>
            ) : state.status === 'unavailable' ? (
              <div className="auth-notice auth-notice--warning" role="status">
                <strong>Sign-in is temporarily unavailable.</strong>
                <span>Refresh this page in a moment, or come back a little later.</span>
                <button
                  type="button"
                  className="site-btn site-btn--secondary"
                  onClick={() => {
                    setState({ status: 'loading' })
                    loadCapabilities()
                  }}
                >
                  Try again
                </button>
              </div>
            ) : configured.length === 0 ? (
              <div className="auth-notice" role="status">
                <strong>Sign-in is not open yet.</strong>
                <span>
                  We are inviting the first beta users shortly. Your CV stays in this browser in
                  the meantime.
                </span>
              </div>
            ) : (
              <>
                {configured.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    className="auth-provider"
                    disabled={busy !== null}
                    onClick={() => void signInWith(provider.id)}
                  >
                    <span
                      className={`auth-provider__glyph auth-provider__glyph--${provider.id}`}
                      aria-hidden="true"
                    >
                      {provider.glyph}
                    </span>
                    <span>
                      {busy === provider.id ? 'Opening…' : `Continue with ${provider.label}`}
                    </span>
                    {busy === provider.id ? (
                      <Loader2 size={14} className="auth-spin" aria-hidden="true" />
                    ) : (
                      <ArrowRight size={14} aria-hidden="true" />
                    )}
                  </button>
                ))}
                <p className="auth-hint">You will come back to the editor after signing in.</p>
              </>
            )}
          </div>

          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="auth-local">
            <span className="auth-local__icon" aria-hidden="true">
              <LockKeyhole size={16} />
            </span>
            <div>
              <strong>Where your document lives</strong>
              <p>
                The CV you write here is kept in this browser's local storage. An account is only
                the door to the editor; it does not carry the document.
              </p>
              <a href="/privacy" className="auth-local__link">
                Read the privacy policy
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <aside className="auth-aside" aria-label="Why the editor needs a sign-in">
          <div className="auth-aside__top">
            <span className="site-eyebrow site-eyebrow--light">Private beta 01</span>
            <h2>Sign-in opens the editor, not your file.</h2>
            <p>
              During the beta the workspace is limited to invited accounts. The document itself
              never leaves the browser, so a sign-in cannot expose what you write.
            </p>
          </div>
          <div className="auth-aside__diagram">
            <div className="auth-aside__node">
              <ShieldCheck size={16} aria-hidden="true" />
              <strong>Local working copy</strong>
              <span>IndexedDB · no upload</span>
            </div>
            <div className="auth-aside__line" aria-hidden="true" />
            <div className="auth-aside__node auth-aside__node--optional">
              <LockKeyhole size={16} aria-hidden="true" />
              <strong>Beta account</strong>
              <span>Google sign-in · no password stored</span>
            </div>
          </div>
          <p className="auth-aside__legal">
            By continuing you agree to the <a href="/terms">Terms</a> and{' '}
            <a href="/privacy">Privacy Policy</a>.
          </p>
        </aside>
      </main>
    </div>
  )
}

interface EditorAccessGateProps {
  children: ReactNode
}

/**
 * The only place the editor may mount. While the session is unknown it renders
 * the boot screen, so neither the lazy chunk nor the resume store (and its
 * IndexedDB writes) starts for a visitor who will end up on the wall.
 */
export function EditorAccessGate({ children }: EditorAccessGateProps) {
  const { data: session, isPending } = useSession()
  const [hint, setHint] = useState<SessionHint | null>(() =>
    typeof window === 'undefined' ? null : readSessionHint(),
  )
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  useEffect(() => {
    const email = session?.user?.email
    if (email) {
      // The server confirmed this person a moment ago: remember it so a later
      // reload without a connection still opens the local editor.
      if (hint?.email === email) return
      const next: SessionHint = { email, confirmedAt: Date.now() }
      try {
        window.localStorage.setItem(SESSION_HINT_KEY, serializeSessionHint(next))
      } catch {
        /* private mode / storage full: the gate simply falls back to online */
      }
      setHint(next)
      return
    }
    // Only an answer from the server may withdraw the hint. A pending or
    // failed check (offline) says nothing about the session.
    if (!isPending && online) {
      try {
        window.localStorage.removeItem(SESSION_HINT_KEY)
      } catch {
        /* nothing stored */
      }
      if (hint) setHint(null)
    }
  }, [session, isPending, online, hint])

  const state: AccessState = accessState({
    isPending,
    hasSession: Boolean(session?.user),
    offline: !online,
    hasHint: Boolean(hint),
  })

  useEffect(() => {
    // The editor is private: never advertise the landing page as its canonical
    // and keep the URL out of the index while the wall is showing too.
    applyPageMeta({ noindex: true })
    if (typeof document !== 'undefined') {
      document.title = 'Sign in to open the editor — cv-builder'
    }
  }, [])

  if (state === 'pending') return <EditorBootScreen />
  if (state === 'signedOut') return <SignInWall offline={!online} />
  return <>{children}</>
}
