import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Check,
  CloudDownload,
  CloudUpload,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import {
  deleteEncryptedBackup,
  getBackupMeta,
  restoreEncryptedBackup,
  saveEncryptedBackup,
  type BackupMeta,
} from '@/lib/backup-client'
import { useT } from '@/i18n'

type Mode = 'idle' | 'save' | 'restore'

export function EncryptedBackup({ userEmail }: { userEmail: string }) {
  const t = useT()
  const [meta, setMeta] = useState<BackupMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<Mode>('idle')
  const [passphrase, setPassphrase] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadMeta = async () => {
    setLoading(true)
    try {
      setMeta(await getBackupMeta())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('backup.errStatus'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadMeta()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const resetForm = () => {
    setMode('idle')
    setPassphrase('')
    setConfirmation('')
    setError('')
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (passphrase.length < 10) {
      setError(t('backup.errShort'))
      return
    }
    if (passphrase !== confirmation) {
      setError(t('backup.errMismatch'))
      return
    }
    setBusy(true)
    try {
      const next = await saveEncryptedBackup(passphrase)
      setMeta(next)
      setSuccess(t('backup.saved'))
      resetForm()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('backup.errSave'))
    } finally {
      setBusy(false)
    }
  }

  const restore = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const name = await restoreEncryptedBackup(passphrase)
      setSuccess(t('backup.restored', { name }))
      setPassphrase('')
      setMode('idle')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('backup.errRestore'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(t('backup.deleteConfirm'))) {
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await deleteEncryptedBackup()
      setMeta({ exists: false })
      setSuccess(t('backup.deleted'))
      resetForm()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('backup.errDelete'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="backup-panel" aria-labelledby="backup-title">
      <div className="backup-panel__head">
        <span className="backup-panel__icon" aria-hidden="true">
          <ShieldCheck size={17} />
        </span>
        <div>
          <h2 id="backup-title">{t('backup.title')}</h2>
          <p>{t('backup.description', { email: userEmail })}</p>
        </div>
        <span className={meta?.exists ? 'site-badge site-badge--success' : 'site-badge'}>
          {loading
            ? t('backup.checking')
            : meta?.exists
              ? t('backup.on')
              : t('backup.notSetUp')}
        </span>
      </div>

      {meta?.exists ? (
        <div className="backup-meta">
          <span>
            <strong>{meta.name || t('backup.defaultName')}</strong>
            {meta.updatedAt
              ? t('backup.updated', { date: new Date(meta.updatedAt).toLocaleString() })
              : ''}
          </span>
          <div className="backup-actions">
            <button
              type="button"
              className="site-btn site-btn--secondary site-btn--sm"
              onClick={() => {
                setMode(mode === 'restore' ? 'idle' : 'restore')
                setError('')
                setSuccess('')
              }}
            >
              <CloudDownload size={14} aria-hidden="true" />
              {t('backup.restore')}
            </button>
            <button
              type="button"
              className="site-btn site-btn--secondary site-btn--sm"
              onClick={() => {
                setMode(mode === 'save' ? 'idle' : 'save')
                setError('')
                setSuccess('')
              }}
            >
              <CloudUpload size={14} aria-hidden="true" />
              {t('backup.replace')}
            </button>
            <button
              type="button"
              className="backup-delete"
              disabled={busy}
              onClick={() => void remove()}
              aria-label={t('backup.deleteAria')}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="site-btn site-btn--primary site-btn--sm"
          onClick={() => {
            setMode('save')
            setError('')
            setSuccess('')
          }}
          disabled={loading}
        >
          <CloudUpload size={14} aria-hidden="true" />
          {t('backup.create')}
        </button>
      )}

      {mode !== 'idle' ? (
        <form className="backup-form" onSubmit={mode === 'save' ? save : restore}>
          <div className="backup-warning">
            <TriangleAlert size={14} aria-hidden="true" />
            <span>
              {mode === 'save' ? t('backup.warningSave') : t('backup.warningRestore')}
            </span>
          </div>
          <div className="backup-form__fields">
            <label>
              <span>{t('backup.passphrase')}</span>
              <div className="backup-form__input">
                <KeyRound size={14} aria-hidden="true" />
                <input
                  type="password"
                  autoComplete={mode === 'save' ? 'new-password' : 'current-password'}
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                  minLength={mode === 'save' ? 10 : 1}
                  required
                  placeholder={mode === 'save' ? t('backup.phMin') : t('backup.phYour')}
                />
              </div>
            </label>
            {mode === 'save' ? (
              <label>
                <span>{t('backup.confirmPassphrase')}</span>
                <div className="backup-form__input">
                  <KeyRound size={14} aria-hidden="true" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    minLength={10}
                    required
                    placeholder={t('backup.phAgain')}
                  />
                </div>
              </label>
            ) : null}
          </div>
          <div className="backup-form__actions">
            <button
              type="submit"
              className="site-btn site-btn--primary site-btn--sm"
              disabled={busy}
            >
              {busy ? <Loader2 size={14} className="auth-spin" aria-hidden="true" /> : null}
              {mode === 'save' ? t('backup.encryptSave') : t('backup.decryptRestore')}
            </button>
            <button
              type="button"
              className="site-btn site-btn--ghost site-btn--sm"
              onClick={resetForm}
              disabled={busy}
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="auth-error" role="alert">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="auth-success" role="status">
          <Check size={15} aria-hidden="true" />
          {success}
        </p>
      ) : null}
    </section>
  )
}
