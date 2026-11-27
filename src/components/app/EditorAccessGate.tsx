import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { LocalDraftsClaim } from '@/components/app/LocalDraftsClaim'
import { applyPageMeta } from '@/lib/pageMeta'
import {
  accessState,
  isOfflineOpenable,
  parseSessionHint,
  removeSessionHint,
  writeSessionHint,
  SESSION_HINT_KEY,
  type AccessState,
  type SessionHint,
} from '@/lib/accessGate'
import { claimableGuestDrafts } from '@/lib/storageMigration'
import { getBootScope } from '@/lib/storage'
import { isValidUserId } from '@/lib/storageScope'
import { useSession } from '@/lib/auth-client'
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

function readSessionHint(): SessionHint | null {
  try {
    return parseSessionHint(window.localStorage.getItem(SESSION_HINT_KEY))
  } catch {
    return null
  }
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
  const [blocked, setBlocked] = useState(false)
  // Drafts waiting in the signed-out workspace, on offer before the reload into
  // the account the server just named.
  const [claimCount, setClaimCount] = useState(0)
  const claimChecked = useRef(false)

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
    // Move to that account's workspace directly. The guest drafts stay in the
    // guest database untouched, so signing out again returns to them; nothing
    // from one account is ever shown under another account's session.
    let cancelled = false
    void (async () => {
      if (cancelled) return

      // A session id that cannot name a database would write a hint the next
      // boot drops, and reload forever.
      if (!isValidUserId(user.id) || wouldLoop(user.id, bootUserId)) {
        setBlocked(true)
        return
      }

      const next: SessionHint = { email: user.email, userId: user.id, confirmedAt: Date.now() }

      // This page booted into the signed-out workspace, so the drafts the person
      // just made are still here and this is the last moment they can be asked
      // about: after the reload, `/app` opens the account's database and the
      // guest one is unreachable from the editor. Offer the choice instead of
      // reloading, once, and only when there is something to offer.
      if (bootUserId === null && !claimChecked.current) {
        claimChecked.current = true
        let count = 0
        try {
          count = (await claimableGuestDrafts()).count
        } catch {
          count = 0
        }
        if (cancelled) return
        if (count > 0) {
          setClaimCount(count)
          return
        }
      }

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
      document.title = t('app.title')
    }
  }, [t])

  if (blocked) return <StorageBlockedNotice />
  if (state === 'pending') return <EditorBootScreen />
  // The signed-out drafts, on offer before this tab moves into the account the
  // server just named. The editor is not mounted yet, so nothing autosaves while
  // the choice is open; the dialog writes the hint and reloads when it is done.
  if (claimCount > 0 && session?.user && session.user.id !== bootUserId) {
    return (
      <LocalDraftsClaim
        email={session.user.email}
        userId={session.user.id}
        count={claimCount}
      />
    )
  }
  // Do not flash an account's workspace while the server's "no session" is
  // being turned into a reload into the guest database.
  if (state === 'signedOut' && scope.kind === 'user') return <EditorBootScreen />
  // A signed-out visitor edits the guest workspace (no CV cap, no wall). The
  // account is offered from the top bar instead of blocking the editor.
  if (session?.user) {
    if (session.user.id !== bootUserId) return <EditorBootScreen />
    return <>{children}</>
  }
  return <>{children}</>
}
