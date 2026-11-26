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

type Mode = 'idle' | 'save' | 'restore'

export function EncryptedBackup({ userEmail }: { userEmail: string }) {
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
      setError(caught instanceof Error ? caught.message : 'Could not read the backup status.')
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
      setError('Use a passphrase of at least 10 characters.')
      return
    }
    if (passphrase !== confirmation) {
      setError('The passphrases do not match.')
      return
    }
    setBusy(true)
    try {
      const next = await saveEncryptedBackup(passphrase)
      setMeta(next)
      setSuccess('Encrypted backup saved. The server only received ciphertext.')
      resetForm()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The backup could not be saved.')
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
      setSuccess(`Restored “${name}” and opened it as a new local version.`)
      setPassphrase('')
      setMode('idle')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The backup could not be restored.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete the encrypted cloud backup for this account? This cannot be undone.')) {
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await deleteEncryptedBackup()
      setMeta({ exists: false })
      setSuccess('The encrypted cloud backup was deleted.')
      resetForm()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The backup could not be deleted.')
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
          <h2 id="backup-title">Encrypted cloud backup</h2>
          <p>
            Optional. The backup is encrypted in this tab with your passphrase before it reaches
            the server. Signed in as {userEmail}.
          </p>
        </div>
        <span className={meta?.exists ? 'site-badge site-badge--success' : 'site-badge'}>
          {loading ? 'Checking…' : meta?.exists ? 'Backup on' : 'Not set up'}
        </span>
      </div>

      {meta?.exists ? (
        <div className="backup-meta">
          <span>
            <strong>{meta.name || 'Encrypted backup'}</strong>
            {meta.updatedAt ? ` · updated ${new Date(meta.updatedAt).toLocaleString()}` : ''}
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
              Restore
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
              Replace
            </button>
            <button
              type="button"
              className="backup-delete"
              disabled={busy}
              onClick={() => void remove()}
              aria-label="Delete encrypted cloud backup"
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
          Create encrypted backup
        </button>
      )}

      {mode !== 'idle' ? (
        <form className="backup-form" onSubmit={mode === 'save' ? save : restore}>
          <div className="backup-warning">
            <TriangleAlert size={14} aria-hidden="true" />
            <span>
              {mode === 'save'
                ? 'If you forget this passphrase, nobody — including us — can decrypt the backup.'
                : 'Enter the passphrase you used when creating this backup.'}
            </span>
          </div>
          <div className="backup-form__fields">
            <label>
              <span>Passphrase</span>
              <div className="backup-form__input">
                <KeyRound size={14} aria-hidden="true" />
                <input
                  type="password"
                  autoComplete={mode === 'save' ? 'new-password' : 'current-password'}
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                  minLength={mode === 'save' ? 10 : 1}
                  required
                  placeholder={mode === 'save' ? 'At least 10 characters' : 'Your passphrase'}
                />
              </div>
            </label>
            {mode === 'save' ? (
              <label>
                <span>Confirm passphrase</span>
                <div className="backup-form__input">
                  <KeyRound size={14} aria-hidden="true" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    minLength={10}
                    required
                    placeholder="Type it again"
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
              {mode === 'save' ? 'Encrypt & save' : 'Decrypt & restore'}
            </button>
            <button
              type="button"
              className="site-btn site-btn--ghost site-btn--sm"
              onClick={resetForm}
              disabled={busy}
            >
              Cancel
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
