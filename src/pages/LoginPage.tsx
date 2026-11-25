import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { BrandMark } from '@/components/marketing/SiteShell'
import { EncryptedBackup } from '@/components/account/EncryptedBackup'
import { applyPageMeta } from '@/lib/pageMeta'
import { SESSION_HINT_KEY } from '@/lib/accessGate'
import { signInErrorMessage } from '@/lib/authError'
import { authClient, useSession, type AuthCapabilities, type SocialProvider } from '@/lib/auth-client'

const PROVIDERS: Array<{ id: SocialProvider; label: string; glyph: string }> = [
  { id: 'google', label: 'Google', glyph: 'G' },
  { id: 'linkedin', label: 'LinkedIn', glyph: 'in' },
  { id: 'github', label: 'GitHub', glyph: 'GH' },
]

function providerErrorMessage(provider: SocialProvider) {
  return `We could not start ${provider} sign-in. Try again in a moment.`
}

export function LoginPage() {
  const { data: session, isPending } = useSession()
  const [capabilities, setCapabilities] = useState<AuthCapabilities | null>(null)
  const [serverState, setServerState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState(() =>
    typeof window === 'undefined'
      ? ''
      : (() => {
          const code = new URLSearchParams(window.location.search).get('error')
          return code ? signInErrorMessage(code) : ''
        })(),
  )
  const [sentTo, setSentTo] = useState('')

  useEffect(() => {
    document.title = 'Sign in — cv-builder'
    // Account pages must not be indexed or treated as a duplicate of the landing page.
    applyPageMeta({ noindex: true })
    let cancelled = false
    fetch('/api/auth/capabilities', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return (await response.json()) as AuthCapabilities
      })
      .then((result) => {
        if (cancelled) return
        setCapabilities(result)
        setServerState('ready')
      })
      .catch(() => {
        if (cancelled) return
        setServerState('unavailable')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const signInWith = async (provider: SocialProvider) => {
    setError('')
    setBusy(provider)
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: '/app',
        errorCallbackURL: '/login',
      })
      if (result.error) setError(result.error.message ?? providerErrorMessage(provider))
    } catch {
      setError(providerErrorMessage(provider))
    } finally {
      setBusy(null)
    }
  }

  const sendMagicLink = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSentTo('')
    setBusy('email')
    try {
      const result = await authClient.signIn.magicLink({
        email: email.trim(),
        callbackURL: '/app',
      })
      if (result.error) {
        setError(result.error.message ?? 'We could not send that link. Try another email address.')
        return
      }
      setSentTo(email.trim())
    } catch {
      setError('We could not reach the sign-in service. Try again in a moment.')
    } finally {
      setBusy(null)
    }
  }

  const signOut = async () => {
    setBusy('signout')
    try {
      await authClient.signOut()
      // The offline hint must not survive an explicit sign-out.
      try {
        window.localStorage.removeItem(SESSION_HINT_KEY)
      } catch {
        /* nothing stored */
      }
      window.location.href = '/app'
    } finally {
      setBusy(null)
    }
  }

  const deleteAccount = async () => {
    if (
      !window.confirm(
        'Delete your cv-builder account? This removes the sign-in identity and any encrypted backups. The CV in this browser is not touched.',
      )
    ) {
      return
    }
    setBusy('delete')
    try {
      const result = await authClient.deleteUser({ callbackURL: '/' })
      if (result.error) {
        setError(result.error.message ?? 'The account could not be deleted.')
        return
      }
      window.location.href = '/'
    } catch {
      setError('The account could not be deleted. Try again or contact support.')
    } finally {
      setBusy(null)
    }
  }

  const signedIn = Boolean(session?.user)

  // The editor now requires a signed-in session, so a visitor who already has
  // one has nothing to do on the sign-in form. `?manage=1` is the account
  // view the editor's account chip links to (backup, sign out, delete).
  useEffect(() => {
    if (isPending || !signedIn) return
    const managing =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('manage') === '1'
    if (!managing) window.location.replace('/app')
  }, [isPending, signedIn])

  // Only offer what the server actually reports. A disabled button whose title
  // explains which variable to set is an operator message on a public page.
  const configuredProviders =
    serverState === 'ready'
      ? PROVIDERS.filter((provider) => capabilities?.providers?.[provider.id] === true)
      : []
  const magicLinkEnabled = serverState === 'ready' && capabilities?.magicLink === true
  const unifiedError = error

  return (
    <div className="auth-page">
      <header className="auth-top">
        <BrandMark />
        <a href="/" className="auth-top__back">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to the homepage
        </a>
      </header>

      <main className="auth-main">
        <section className="auth-panel" aria-labelledby="auth-title">
          <span className="site-eyebrow">Beta account</span>
          <h1 id="auth-title">{signedIn ? 'Your account' : 'Sign in to cv-builder'}</h1>
          <p className="auth-lead">
            {signedIn
              ? 'The account only covers the cloud layer. Your CV still lives in this browser unless you explicitly enable encrypted backup.'
              : 'Signing in opens the editor during the private beta. Your CV is still written and stored in this browser — signing in never uploads its content.'}
          </p>

          {isPending ? (
            <div className="auth-loading" role="status">
              <Loader2 size={15} className="auth-spin" aria-hidden="true" />
              Checking your session…
            </div>
          ) : signedIn ? (
            <div className="auth-session-card">
              <span className="auth-session-card__icon" aria-hidden="true">
                <UserRound size={18} />
              </span>
              <div>
                <strong>{session?.user.name || 'Signed in'}</strong>
                <span>{session?.user.email}</span>
              </div>
            </div>
          ) : null}

          {!signedIn ? (
            <>
              <div className="auth-providers">
                {serverState === 'unavailable' ? (
                  <div className="auth-notice auth-notice--warning" role="status">
                    <strong>Sign-in is unavailable right now.</strong>
                    <span>
                      Refresh this page in a moment, or go back to the homepage and try again
                      shortly.
                    </span>
                  </div>
                ) : serverState === 'loading' ? (
                  <div className="auth-loading" role="status">
                    <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                    Checking available sign-in options…
                  </div>
                ) : configuredProviders.length === 0 && !magicLinkEnabled ? (
                  <div className="auth-notice" role="status">
                    <strong>Sign in with Google is coming soon.</strong>
                    <span>
                      The editor is opening to invited beta users shortly. Your CV stays in this
                      browser in the meantime.
                    </span>
                  </div>
                ) : configuredProviders.length === 0 ? (
                  <p className="auth-hint">Use the email link below to sign in.</p>
                ) : (
                  <>
                    {configuredProviders.map((provider) => (
                      <button
                        key={provider.id}
                        type="button"
                        className="auth-provider"
                        disabled={busy !== null}
                        title={`Continue with ${provider.label}`}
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
                    <p className="auth-hint">
                      You will return to the editor after signing in.
                    </p>
                  </>
                )}
              </div>

              {magicLinkEnabled ? (
                <>
                  <div className="auth-divider">
                    <span>or use an email link</span>
                  </div>

                  <form className="auth-form" onSubmit={sendMagicLink}>
                    <label htmlFor="auth-email">Email address</label>
                    <div className="auth-form__row">
                      <div className="auth-form__input">
                        <Mail size={15} aria-hidden="true" />
                        <input
                          id="auth-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          required
                          aria-describedby={sentTo ? 'auth-email-sent' : undefined}
                        />
                      </div>
                      <button
                        type="submit"
                        className="site-btn site-btn--primary"
                        disabled={serverState !== 'ready' || busy !== null || !email.trim()}
                      >
                        {busy === 'email' ? (
                          <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                        ) : null}
                        Send link
                      </button>
                    </div>
                    <p className="auth-hint">
                      No password. The link expires in 10 minutes and can be used once.
                    </p>
                    {sentTo ? (
                      <p className="auth-success" id="auth-email-sent" role="status">
                        <Check size={15} aria-hidden="true" />
                        Check {sentTo} for the sign-in link.
                      </p>
                    ) : null}
                  </form>
                </>
              ) : serverState === 'ready' && configuredProviders.length > 0 ? (
                <p className="auth-hint">More ways to sign in are coming soon.</p>
              ) : null}
            </>
          ) : (
            <div className="auth-actions">
              <a href="/app" className="site-btn site-btn--primary">
                Open the editor
                <ArrowRight size={15} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="site-btn site-btn--secondary"
                disabled={busy !== null}
                onClick={() => void signOut()}
              >
                {busy === 'signout' ? <Loader2 size={15} className="auth-spin" aria-hidden="true" /> : null}
                Sign out
              </button>
            </div>
          )}

          {signedIn ? <EncryptedBackup userEmail={session?.user.email ?? ''} /> : null}

          {unifiedError ? (
            <p className="auth-error" role="alert">
              {unifiedError}
            </p>
          ) : null}

          <div className="auth-local">
            <span className="auth-local__icon" aria-hidden="true">
              <LockKeyhole size={16} />
            </span>
            <div>
              <strong>Just looking around?</strong>
              <p>
                The homepage explains what cv-builder does. The editor opens here once you are
                signed in.
              </p>
              <a href="/" className="auth-local__link">
                Back to the homepage
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            </div>
          </div>

          {signedIn ? (
            <button
              type="button"
              className="auth-delete"
              disabled={busy !== null}
              onClick={() => void deleteAccount()}
            >
              Delete account
            </button>
          ) : null}
        </section>

        <aside className="auth-aside" aria-label="How the account works">
          <div className="auth-aside__top">
            <span className="site-eyebrow site-eyebrow--light">Editorial note 01</span>
            <h2>Authenticate the cloud, not the document.</h2>
            <p>
              The editor is designed around a simple boundary: the browser owns the CV. The account
              is the door to the workspace; the document itself never travels with it.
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
              <span>E2EE backup · cross-device · share links</span>
            </div>
          </div>
          <ul className="auth-aside__list">
            <li>
              <Check size={14} aria-hidden="true" />
              The CV stays in this browser, never on our server.
            </li>
            <li>
              <Check size={14} aria-hidden="true" />
              No passwords to remember — nothing to store or leak.
            </li>
            <li>
              <Check size={14} aria-hidden="true" />
              Deleting the account never deletes the local CV.
            </li>
          </ul>
          <p className="auth-aside__legal">
            By continuing you agree to the <a href="/terms">Terms</a> and{' '}
            <a href="/privacy">Privacy Policy</a>.
          </p>
        </aside>
      </main>
    </div>
  )
}
