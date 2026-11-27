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
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { applyPageMeta } from '@/lib/pageMeta'
import { removeSessionHint } from '@/lib/accessGate'
import { signInErrorKey } from '@/lib/authError'
import { deleteScopeDatabase } from '@/lib/storage'
import { authClient, useSession, type AuthCapabilities, type SocialProvider } from '@/lib/auth-client'
import { useT } from '@/i18n'
import { APP_VERSION_LABEL } from '@/lib/version'
import type { MessageKey } from '@/i18n'

/**
 * An error is stored as a message key (or, for a sentence only the server can
 * word, as text) and translated while rendering. Freezing a translated string
 * in state would leave the message in the previous language after a switch.
 */
type LoginError =
  | { key: MessageKey; vars?: Record<string, string | number> }
  | { text: string }

const PROVIDERS: Array<{ id: SocialProvider; label: string; glyph: string }> = [
  { id: 'google', label: 'Google', glyph: 'G' },
  { id: 'linkedin', label: 'LinkedIn', glyph: 'in' },
  { id: 'github', label: 'GitHub', glyph: 'GH' },
]

export function LoginPage() {
  const t = useT()
  const { data: session, isPending } = useSession()
  const [capabilities, setCapabilities] = useState<AuthCapabilities | null>(null)
  const [serverState, setServerState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<LoginError | null>(() => {
    if (typeof window === 'undefined') return null
    const code = new URLSearchParams(window.location.search).get('error')
    return code ? { key: signInErrorKey(code) } : null
  })
  const [sentTo, setSentTo] = useState('')
  const [removeLocal, setRemoveLocal] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)

  useEffect(() => {
    document.title = t('login.metaTitle')
    // Account pages must not be indexed or treated as a duplicate of the landing page.
    applyPageMeta({ noindex: true })
  }, [t])

  useEffect(() => {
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

  const providerErrorMessage = (provider: SocialProvider): LoginError => ({
    key: 'login.providerError',
    vars: { provider },
  })

  const signInWith = async (provider: SocialProvider) => {
    setError(null)
    setBusy(provider)
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: '/app',
        errorCallbackURL: '/login',
      })
      if (result.error) setError(result.error.message ? { text: result.error.message } : providerErrorMessage(provider))
    } catch {
      setError(providerErrorMessage(provider))
    } finally {
      setBusy(null)
    }
  }

  const sendMagicLink = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSentTo('')
    setBusy('email')
    try {
      const result = await authClient.signIn.magicLink({
        email: email.trim(),
        callbackURL: '/app',
      })
      if (result.error) {
        setError(result.error.message ? { text: result.error.message } : { key: 'login.magicLinkFailed' })
        return
      }
      setSentTo(email.trim())
    } catch {
      setError({ key: 'login.serviceFailed' })
    } finally {
      setBusy(null)
    }
  }

  const signOut = async () => {
    if (removeLocal) {
      setConfirmSignOut(true)
      return
    }
    await performSignOut(false)
  }

  const performSignOut = async (remove: boolean) => {
    setConfirmSignOut(false)
    setBusy('signout')
    setError(null)
    const userId = session?.user?.id
    try {
      await authClient.signOut()
    } catch {
      setBusy(null)
      setError({ key: 'login.serviceFailed' })
      return
    }

    // Deleting the whole database is the only honest way to keep the promise:
    // drafts, theme and any future import snapshot for this account disappear
    // together. Other accounts on this browser are separate databases.
    let removalFailed = false
    if (remove && userId) {
      try {
        await deleteScopeDatabase({ kind: 'user', userId })
      } catch (error) {
        console.warn('The local drafts for this account could not be removed', error)
        removalFailed = true
      }
    }

    // The offline hint must not survive an explicit sign-out.
    removeSessionHint()

    if (removalFailed) {
      // Signed out, but do not claim the drafts are gone.
      setBusy(null)
      setError({ key: 'login.signOutRemoveFailed' })
      return
    }
    // v0.4: signing out returns to the public landing page, not to the guest
    // editor. The guest workspace is still on this browser for next time.
    window.location.replace('/')
  }

  const deleteAccount = async () => {
    if (!window.confirm(t('login.deleteConfirm'))) {
      return
    }
    setBusy('delete')
    const userId = session?.user?.id
    try {
      const result = await authClient.deleteUser({ callbackURL: '/' })
      if (result.error) {
        setError(result.error.message ? { text: result.error.message } : { key: 'login.deleteFailed' })
        return
      }
      // The account is gone from the server; leaving a complete local copy of
      // the same person behind would contradict the privacy page. A failure is
      // shown on this page, because redirecting would hide it.
      if (userId) {
        try {
          await deleteScopeDatabase({ kind: 'user', userId })
        } catch (error) {
          console.warn('The local drafts for the deleted account could not be removed', error)
          removeSessionHint()
          setError({ key: 'login.deleteLocalRemoveFailed' })
          return
        }
      }
      removeSessionHint()
      window.location.replace('/')
    } catch {
      setError({ key: 'login.deleteFailedLong' })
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
  // Translated here, on every render, so a language switch re-words the
  // message that is already on screen.
  const unifiedError = error
    ? 'key' in error
      ? t(error.key, error.vars)
      : error.text
    : ''

  return (
    <div className="auth-page">
      <header className="auth-top">
        <BrandMark />
        <a href="/" className="auth-top__back">
          <ArrowLeft size={14} aria-hidden="true" />
          {t('login.backHome')}
        </a>
      </header>

      <main className="auth-main">
        <section className="auth-panel" aria-labelledby="auth-title">
          <span className="site-eyebrow">{t('login.eyebrow')}</span>
          <h1 id="auth-title">{signedIn ? t('login.headingSignedIn') : t('login.heading')}</h1>
          <p className="auth-lead">{signedIn ? t('login.leadSignedIn') : t('login.lead')}</p>

          {isPending ? (
            <div className="auth-loading" role="status">
              <Loader2 size={15} className="auth-spin" aria-hidden="true" />
              {t('login.checkingSession')}
            </div>
          ) : signedIn ? (
            <div className="auth-session-card">
              <span className="auth-session-card__icon" aria-hidden="true">
                <UserRound size={18} />
              </span>
              <div>
                <strong>{session?.user.name || t('login.signedIn')}</strong>
                <span>{session?.user.email}</span>
              </div>
            </div>
          ) : null}

          {!signedIn ? (
            <>
              <div className="auth-providers">
                {serverState === 'unavailable' ? (
                  <div className="auth-notice auth-notice--warning" role="status">
                    <strong>{t('login.unavailableTitle')}</strong>
                    <span>{t('login.unavailableBody')}</span>
                  </div>
                ) : serverState === 'loading' ? (
                  <div className="auth-loading" role="status">
                    <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                    {t('login.checkingOptions')}
                  </div>
                ) : configuredProviders.length === 0 && !magicLinkEnabled ? (
                  <div className="auth-notice" role="status">
                    <strong>{t('login.comingSoonTitle')}</strong>
                    <span>{t('login.comingSoonBody')}</span>
                  </div>
                ) : configuredProviders.length === 0 ? (
                  <p className="auth-hint">{t('login.emailLinkHint')}</p>
                ) : (
                  <>
                    {configuredProviders.map((provider) => (
                      <button
                        key={provider.id}
                        type="button"
                        className="auth-provider"
                        disabled={busy !== null}
                        title={t('login.continueWith', { provider: provider.label })}
                        onClick={() => void signInWith(provider.id)}
                      >
                        <span
                          className={`auth-provider__glyph auth-provider__glyph--${provider.id}`}
                          aria-hidden="true"
                        >
                          {provider.glyph}
                        </span>
                        <span>
                          {busy === provider.id
                            ? t('login.opening')
                            : t('login.continueWith', { provider: provider.label })}
                        </span>
                        {busy === provider.id ? (
                          <Loader2 size={14} className="auth-spin" aria-hidden="true" />
                        ) : (
                          <ArrowRight size={14} aria-hidden="true" />
                        )}
                      </button>
                    ))}
                    <p className="auth-hint">{t('login.returnHint')}</p>
                  </>
                )}
              </div>

              {magicLinkEnabled ? (
                <>
                  <div className="auth-divider">
                    <span>{t('login.orEmail')}</span>
                  </div>

                  <form className="auth-form" onSubmit={sendMagicLink}>
                    <label htmlFor="auth-email">{t('login.emailLabel')}</label>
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
                        {t('login.sendLink')}
                      </button>
                    </div>
                    <p className="auth-hint">{t('login.noPassword')}</p>
                    {sentTo ? (
                      <p className="auth-success" id="auth-email-sent" role="status">
                        <Check size={15} aria-hidden="true" />
                        {t('login.checkEmail', { email: sentTo })}
                      </p>
                    ) : null}
                  </form>
                </>
              ) : serverState === 'ready' && configuredProviders.length > 0 ? (
                <p className="auth-hint">{t('login.moreWays')}</p>
              ) : null}
            </>
          ) : (
            <>
              <div className="auth-actions">
                <a href="/app" className="site-btn site-btn--primary">
                  {t('login.openEditor')}
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  className="site-btn site-btn--secondary"
                  disabled={busy !== null}
                  onClick={() => void signOut()}
                >
                  {busy === 'signout' ? <Loader2 size={15} className="auth-spin" aria-hidden="true" /> : null}
                  {t('login.signOut')}
                </button>
              </div>
              <label className="auth-remove-local">
                <input
                  type="checkbox"
                  checked={removeLocal}
                  disabled={busy !== null}
                  onChange={(event) => setRemoveLocal(event.target.checked)}
                />
                <span>
                  <strong>{t('login.signOutRemove')}</strong>
                  <span>{t('login.signOutRemoveHint', { email: session?.user.email ?? '' })}</span>
                </span>
              </label>
            </>
          )}

          <Dialog open={confirmSignOut} onOpenChange={setConfirmSignOut}>
            <DialogContent
              title={t('login.signOutRemoveConfirmTitle')}
              description={t('login.signOutRemoveHint', { email: session?.user.email ?? '' })}
              footer={
                <>
                  <button
                    type="button"
                    className="site-btn site-btn--secondary"
                    onClick={() => setConfirmSignOut(false)}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    className="site-btn site-btn--danger"
                    onClick={() => void performSignOut(true)}
                  >
                    {t('login.signOutRemoveConfirm')}
                  </button>
                </>
              }
            >
              <p>{t('login.signOutRemoveConfirmBody', { email: session?.user.email ?? '' })}</p>
            </DialogContent>
          </Dialog>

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
              <strong>{t('login.justLookingTitle')}</strong>
              <p>{t('login.justLookingBody')}</p>
              <div className="auth-local__links">
                {!signedIn ? (
                  <a href="/app" className="auth-local__link" data-testid="login-open-editor">
                    {t('login.openEditor')}
                    <ArrowRight size={13} aria-hidden="true" />
                  </a>
                ) : null}
                <a href="/" className="auth-local__link">
                  {t('login.backHome')}
                  <ArrowRight size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <p
            className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3"
            data-testid="app-version"
          >
            {APP_VERSION_LABEL}
          </p>

          {signedIn ? (
            <button
              type="button"
              className="auth-delete"
              disabled={busy !== null}
              onClick={() => void deleteAccount()}
            >
              {t('login.deleteAccount')}
            </button>
          ) : null}
        </section>

        <aside className="auth-aside" aria-label={t('login.asideLabel')}>
          <div className="auth-aside__top">
            <span className="site-eyebrow site-eyebrow--light">{t('login.asideEyebrow')}</span>
            <h2>{t('login.asideTitle')}</h2>
            <p>{t('login.asideBody')}</p>
          </div>
          <div className="auth-aside__diagram">
            <div className="auth-aside__node">
              <ShieldCheck size={16} aria-hidden="true" />
              <strong>{t('login.asideLocal')}</strong>
              <span>{t('login.asideLocalSub')}</span>
            </div>
            <div className="auth-aside__line" aria-hidden="true" />
            <div className="auth-aside__node auth-aside__node--optional">
              <LockKeyhole size={16} aria-hidden="true" />
              <strong>{t('login.asideAccount')}</strong>
              <span>{t('login.asideAccountSub')}</span>
            </div>
          </div>
          <ul className="auth-aside__list">
            <li>
              <Check size={14} aria-hidden="true" />
              {t('login.asideList1')}
            </li>
            <li>
              <Check size={14} aria-hidden="true" />
              {t('login.asideList2')}
            </li>
            <li>
              <Check size={14} aria-hidden="true" />
              {t('login.asideList3')}
            </li>
          </ul>
          <p className="auth-aside__legal">
            {t('login.legalPrefix')} <a href="/terms">{t('login.legalTerms')}</a>{' '}
            {t('login.legalAnd')} <a href="/privacy">{t('login.legalPrivacy')}</a>
            {t('login.legalSuffix')}
          </p>
        </aside>
      </main>
    </div>
  )
}
