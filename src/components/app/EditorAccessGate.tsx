import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/marketing/SiteShell'
import { LocalDraftsClaim } from '@/components/app/LocalDraftsClaim'
import { applyPageMeta } from '@/lib/pageMeta'
import {
  accessState,
  isOfflineOpenable,
  parseSessionHint,
  safeEditorNext,
  removeSessionHint,
  writeSessionHint,
  SESSION_HINT_KEY,
  type AccessState,
  type SessionHint,
} from '@/lib/accessGate'
import { getBootScope } from '@/lib/storage'
import { isValidUserId } from '@/lib/storageScope'
import { claimableGuestDrafts, guestHasClaimableDrafts } from '@/lib/storageMigration'
import {
  authClient,
  useSession,
  type AuthCapabilities,
  type SocialProvider,
} from '@/lib/auth-client'
import { useT } from '@/i18n'

/** Same copy as the route fallback in Root.tsx: the gate and the lazy chunk
 *  must look like one continuous boot, never like a blank page. */
export function EditorBootScreen() {
  const t = useT()
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <span className="boot-screen__mark" aria-hidden="true" />
      <span>{t('gate.boot')}</span>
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
  const t = useT()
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
        setError(t('gate.providerError', { provider }))
      }
    } catch {
      setError(t('gate.providerError', { provider }))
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
          {t('gate.backHome')}
        </a>
      </header>

      <main className="auth-main">
        <section className="auth-panel" aria-labelledby="editor-gate-title">
          <span className="site-eyebrow">{t('gate.beta')}</span>
          <h1 id="editor-gate-title">{t('gate.title')}</h1>
          <p className="auth-lead">{t('gate.lead')}</p>

          <div className="auth-providers">
            {offline ? (
              <div className="auth-notice auth-notice--warning" role="status">
                <strong>{t('gate.offlineTitle')}</strong>
                <span>{t('gate.offlineBody')}</span>
              </div>
            ) : state.status === 'loading' ? (
              <div className="auth-loading" role="status">
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                {t('gate.checkingOptions')}
              </div>
            ) : state.status === 'unavailable' ? (
              <div className="auth-notice auth-notice--warning" role="status">
                <strong>{t('gate.unavailableTitle')}</strong>
                <span>{t('gate.unavailableBody')}</span>
                <button
                  type="button"
                  className="site-btn site-btn--secondary"
                  onClick={() => {
                    setState({ status: 'loading' })
                    loadCapabilities()
                  }}
                >
                  {t('common.tryAgain')}
                </button>
              </div>
            ) : configured.length === 0 ? (
              <div className="auth-notice" role="status">
                <strong>{t('gate.notOpenTitle')}</strong>
                <span>{t('gate.notOpenBody')}</span>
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
                <p className="auth-hint">{t('gate.returnHint')}</p>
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
              <strong>{t('gate.localTitle')}</strong>
              <p>{t('gate.localBody')}</p>
              <a href="/privacy" className="auth-local__link">
                {t('gate.readPrivacy')}
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <aside className="auth-aside" aria-label={t('gate.asideLabel')}>
          <div className="auth-aside__top">
            <span className="site-eyebrow site-eyebrow--light">{t('gate.asideEyebrow')}</span>
            <h2>{t('gate.asideTitle')}</h2>
            <p>{t('gate.asideBody')}</p>
          </div>
          <div className="auth-aside__diagram">
            <div className="auth-aside__node">
              <ShieldCheck size={16} aria-hidden="true" />
              <strong>{t('gate.asideLocal')}</strong>
              <span>{t('gate.asideLocalSub')}</span>
            </div>
            <div className="auth-aside__line" aria-hidden="true" />
            <div className="auth-aside__node auth-aside__node--optional">
              <LockKeyhole size={16} aria-hidden="true" />
              <strong>{t('gate.asideAccount')}</strong>
              <span>{t('gate.asideAccountSub')}</span>
            </div>
          </div>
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

interface EditorAccessGateProps {
  children: ReactNode
}

/**
 * A reload into another workspace can only loop if the workspace this page
 * opened still does not match the account, even though the hint already names
 * it — the previous write took, the next boot ignored it. A second reload would
 * repeat that forever, so stop and explain instead.
 */
function wouldLoop(userId: string, bootUserId: string | null): boolean {
  const current = readSessionHint()
  return current?.userId === userId && bootUserId !== userId
}

function StorageBlockedNotice() {
  const t = useT()
  return (
    <div className="auth-page" data-testid="storage-blocked">
      <main className="auth-main">
        <section className="auth-panel" role="alert">
          <h1>{t('gate.storageBlockedTitle')}</h1>
          <p className="auth-lead">{t('gate.storageBlockedBody')}</p>
          <a href="/privacy" className="site-btn site-btn--secondary">
            {t('gate.readPrivacy')}
            <ArrowRight size={14} aria-hidden="true" />
          </a>
        </section>
      </main>
    </div>
  )
}

/**
 * The only place the editor may mount. While the session is unknown it renders
 * the boot screen, so neither the lazy chunk nor the resume store (and its
 * IndexedDB writes) starts for a visitor who will end up on the wall.
 *
 * The database this page opened was fixed at boot from the session hint. When
 * the server confirms a different account, this gate never swaps the loaded
 * document: it writes the hint and reloads into that account's workspace. The
 * one pause before that reload is the signed-out drafts offer, which can only
 * be answered while the guest document is still the one in memory.
 */
export function EditorAccessGate({ children }: EditorAccessGateProps) {
  const { data: session, isPending } = useSession()
  const [hint, setHint] = useState<SessionHint | null>(() =>
    typeof window === 'undefined' ? null : readSessionHint(),
  )
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [claim, setClaim] = useState<{ email: string; userId: string; count: number } | null>(
    null,
  )
  const [blocked, setBlocked] = useState(false)

  // Set once by bootstrapStorage before this module was imported.
  const scope = getBootScope()
  const bootUserId = scope.kind === 'user' ? scope.userId : null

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
    if (isPending) return
    const user = session?.user
    if (!user) return

    if (user.id === bootUserId) {
      // Normally written by the effect that caused the reload; this covers a
      // hint another tab cleared while the session stayed valid. A malformed
      // id would name a database the next boot drops, so treat it as blocked.
      if (!isValidUserId(user.id)) {
        setBlocked(true)
        return
      }
      if (hint?.userId !== user.id) {
        const next: SessionHint = { email: user.email, userId: user.id, confirmedAt: Date.now() }
        if (!writeSessionHint(next)) {
          setBlocked(true)
          return
        }
        setHint(next)
      }
      return
    }

    // The server named a different account than the one this page opened.
    let cancelled = false
    void (async () => {
      if (scope.kind === 'guest') {
        // Signed-out drafts with no access after this point: ask before the
        // page moves on, while they are still the document in memory.
        if (await guestHasClaimableDrafts()) {
          const { count } = await claimableGuestDrafts()
          if (!cancelled && count > 0) {
            setClaim({ email: user.email, userId: user.id, count })
          }
          return
        }
      }
      if (cancelled) return

      // A session id that cannot name a database would write a hint the next
      // boot drops, and reload forever.
      if (!isValidUserId(user.id) || wouldLoop(user.id, bootUserId)) {
        setBlocked(true)
        return
      }

      const next: SessionHint = { email: user.email, userId: user.id, confirmedAt: Date.now() }
      if (!writeSessionHint(next)) {
        setBlocked(true)
        return
      }
      window.location.replace('/app')
    })()

    return () => {
      cancelled = true
    }
  }, [session, isPending, bootUserId, hint, scope])

  useEffect(() => {
    // Only an answer from the server may withdraw the hint. A pending or
    // failed check (offline) says nothing about the session.
    if (isPending || session?.user || !online) return
    removeSessionHint()
    if (hint) setHint(null)
    // The open document belongs to an account the server no longer names.
    // Reload once into the guest workspace rather than keep showing it.
    if (scope.kind === 'user') window.location.replace('/app')
  }, [session, isPending, online, hint, scope])

  useEffect(() => {
    // Cookies are shared by every tab of the origin: signing in elsewhere
    // silently changes who this page is. The memory here still holds the old
    // account's CV, so stop and reload instead of editing the wrong document.
    const check = () => {
      const current = readSessionHint()
      if ((current?.userId ?? null) !== bootUserId) window.location.reload()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_HINT_KEY) check()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [bootUserId])

  const state: AccessState = accessState({
    isPending,
    hasSession: Boolean(session?.user),
    offline: !online,
    hasHint: isOfflineOpenable(hint),
  })

  const t = useT()

  useEffect(() => {
    // The editor is private: never advertise the landing page as its canonical
    // and keep the URL out of the index while the wall is showing too.
    applyPageMeta({ noindex: true })
    if (typeof document !== 'undefined') {
      document.title = t('gate.docTitle')
    }
  }, [t])

  if (blocked) return <StorageBlockedNotice />
  if (state === 'pending') return <EditorBootScreen />
  if (state === 'signedOut') return <SignInWall offline={!online} />
  if (session?.user) {
    if (session.user.id !== bootUserId) {
      if (claim) return <LocalDraftsClaim {...claim} />
      return <EditorBootScreen />
    }
    return <>{children}</>
  }
  return <>{children}</>
}
