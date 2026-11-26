import { useState } from 'react'
import { Download, Loader2, MoveRight } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { writeSessionHint } from '@/lib/accessGate'
import { exportVersionJson } from '@/lib/backup'
import { clearScope, adoptScopeIntoUser } from '@/lib/storageMigration'
import { useResumeStore } from '@/store/useResumeStore'
import { useT } from '@/i18n'

/**
 * Shown once, between "the server says this is you" and "the editor opens".
 *
 * `/app` is behind a sign-in, so a workspace created while signed out has no
 * later entry point: after this dialog the only two honest choices are "bring
 * the drafts into the account" and "download them, then remove them from this
 * browser". A "leave them here" option would promise something the product
 * cannot deliver.
 *
 * The editor is not mounted yet, so nothing autosaves while the choice is open.
 * Neither option reloads until the session hint is written — if this browser
 * refuses to store it, the page stays here and says so instead of looping.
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
  const [busy, setBusy] = useState<'bring' | 'download' | null>(null)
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

  const downloadAndClear = async () => {
    setBusy('download')
    setError('')
    try {
      // The store hydrated from the signed-out workspace at boot, so these are
      // the drafts the dialog is talking about. One file per draft.
      const versions = useResumeStore.getState().versions
      for (const version of versions) exportVersionJson(version.id)
      await clearScope({ kind: 'guest' })
    } catch {
      setError(t('guest.exportFailed'))
      setBusy(null)
      return
    }
    finish()
  }

  const countLabel =
    count === 1 ? t('guest.countOne', { count }) : t('guest.countOther', { count })

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        hideClose
        className="guest-claim"
        title={t('guest.title')}
        description={t('guest.body')}
        footer={
          <>
            <button
              type="button"
              className="site-btn site-btn--secondary"
              disabled={busy !== null}
              onClick={() => void downloadAndClear()}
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
