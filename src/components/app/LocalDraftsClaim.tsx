import { useState } from 'react'
import { Download, Loader2, MoveRight } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { writeSessionHint } from '@/lib/accessGate'
import { exportVersionJson } from '@/lib/backup'
import { adoptScopeIntoUser } from '@/lib/storageMigration'
import { useResumeStore } from '@/store/useResumeStore'
import { useT } from '@/i18n'

/**
 * Shown once, between "the server says this is you" and "the editor opens",
 * and only when the signed-out workspace still holds drafts.
 *
 * v0.4 makes the move optional. Signing in is not a migration: the default is
 * to leave the guest drafts where they are and open the account's own
 * workspace, and closing the dialog (Escape, the overlay) means exactly that.
 * Nothing here may block the sign-in — the account workspace exists either way.
 *
 * The editor is not mounted yet, so nothing autosaves while the choice is open.
 * Every path writes the session hint first; if this browser refuses to store
 * it, the page stays here and says so instead of looping.
 */
export function LocalDraftsClaim({
  email,
  userId,
  count,
}: {
  email: string
  userId: string
  count: number
}) {
  const t = useT()
  const [busy, setBusy] = useState<'bring' | 'download' | 'skip' | null>(null)
  const [error, setError] = useState('')

  const finish = () => {
    if (!writeSessionHint({ email, userId, confirmedAt: Date.now() })) {
      setError(t('gate.storageBlockedBody'))
      setBusy(null)
      return
    }
    window.location.replace('/app')
  }

  const bring = async () => {
    setBusy('bring')
    setError('')
    try {
      await adoptScopeIntoUser({ from: { kind: 'guest' }, to: { kind: 'user', userId } })
    } catch {
      setError(t('guest.moveFailed'))
      setBusy(null)
      return
    }
    finish()
  }

  /** Leave the guest workspace untouched and open the account. */
  const skip = () => {
    setBusy('skip')
    setError('')
    finish()
  }

  /**
   * "Save a copy" only downloads: the guest drafts stay where they are, so a
   * blocked download can never lose the only copy. This is a convenience, not
   * a migration step.
   */
  const downloadCopies = () => {
    setBusy('download')
    setError('')
    try {
      const versions = useResumeStore.getState().versions
      for (const version of versions) exportVersionJson(version.id)
    } catch {
      setError(t('guest.exportFailed'))
      setBusy(null)
      return
    }
    setBusy(null)
  }

  const countLabel =
    count === 1 ? t('guest.countOne', { count }) : t('guest.countOther', { count })

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) skip()
      }}
    >
      <DialogContent
        className="guest-claim"
        title={t('guest.title')}
        description={t('guest.body')}
        footer={
          <>
            <button
              type="button"
              className="site-btn site-btn--secondary"
              disabled={busy !== null}
              onClick={downloadCopies}
            >
              {busy === 'download' ? (
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
              ) : (
                <Download size={15} aria-hidden="true" />
              )}
              {t('guest.exportTitle')}
            </button>
            <button
              type="button"
              className="site-btn site-btn--primary"
              disabled={busy !== null}
              autoFocus
              onClick={() => void skip()}
            >
              {busy === 'skip' ? (
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
              ) : null}
              {t('guest.laterCta')}
            </button>
            <button
              type="button"
              className="site-btn site-btn--secondary"
              disabled={busy !== null}
              onClick={() => void bring()}
            >
              {busy === 'bring' ? (
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
              ) : (
                <MoveRight size={15} aria-hidden="true" />
              )}
              {t('guest.bringTitle', { email })}
            </button>
          </>
        }
      >
        <p className="guest-claim__count" role="status">
          {countLabel}
        </p>
        <div className="guest-claim__option">
          <strong>{t('guest.bringTitle', { email })}</strong>
          <p>{t('guest.bringBody')}</p>
        </div>
        <div className="guest-claim__option">
          <strong>{t('guest.laterTitle')}</strong>
          <p>{t('guest.laterBody')}</p>
        </div>
        <div className="guest-claim__option">
          <strong>{t('guest.exportTitle')}</strong>
          <p>{t('guest.exportBody')}</p>
        </div>
        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
