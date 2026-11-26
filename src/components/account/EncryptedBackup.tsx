import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Check,
  CloudDownload,
  CloudUpload,
  Download,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useT, useLocale } from '@/i18n'
import { formatBytes } from '@/lib/formatBytes'
import { VERSION_SOFT_CAP, canAddVersion } from '@/lib/versionLimits'
import { useResumeStore } from '@/store/useResumeStore'
import {
  CloudBackupError,
  deleteCloudDocument,
  downloadCloudDocumentJson,
  listCloudDocuments,
  restoreCloudDocument,
  saveEncryptedBackupDocument,
  type CloudDocumentList,
  type CloudDocumentMeta,
} from '@/lib/backup-client'

type FormState =
  | { kind: 'save'; targetId?: string }
  | { kind: 'secret'; target: CloudDocumentMeta; action: 'restore' | 'download' }

function todayIso(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function EncryptedBackup({ userEmail }: { userEmail: string }) {
  const t = useT()
  const { locale } = useLocale()
  const versions = useResumeStore((state) => state.versions)
  const activeVersionId = useResumeStore((state) => state.activeVersionId)

  const [data, setData] = useState<CloudDocumentList | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState<number | null>(null)
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState<FormState | null>(null)
  const [label, setLabel] = useState('')
  const [draftId, setDraftId] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<CloudDocumentMeta | null>(null)

  const atDraftCap = !canAddVersion(versions.length)
  const defaultLabel = () => t('backup.docNameDefault', { date: todayIso() })

  const report = (caught: unknown, fallback: string) => {
    if (caught instanceof CloudBackupError) {
      setError(caught.message)
      setErrorStatus(caught.status)
      return
    }
    setError(caught instanceof Error ? caught.message : fallback)
    setErrorStatus(null)
  }

  const load = async () => {
    setLoading(true)
    try {
      setData(await listCloudDocuments())
      setError('')
      setErrorStatus(null)
    } catch (caught) {
      report(caught, t('backup.errList'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const resetForm = () => {
    setForm(null)
    setLabel('')
    setDraftId('')
    setPassphrase('')
    setConfirmation('')
    setError('')
    setErrorStatus(null)
  }

  const openSave = (target?: CloudDocumentMeta) => {
    setForm({ kind: 'save', targetId: target?.id })
    setLabel(target?.name || defaultLabel())
    setDraftId(activeVersionId)
    setPassphrase('')
    setConfirmation('')
    setError('')
    setErrorStatus(null)
    setSuccess('')
  }

  const openSecret = (target: CloudDocumentMeta, action: 'restore' | 'download') => {
    setForm({ kind: 'secret', target, action })
    setPassphrase('')
    setConfirmation('')
    setError('')
    setErrorStatus(null)
    setSuccess('')
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!form || form.kind !== 'save') return
    setError('')
    setErrorStatus(null)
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
      const result = await saveEncryptedBackupDocument(passphrase, {
        name: label.trim() || defaultLabel(),
        versionId: draftId || undefined,
        documentId: form.targetId,
      })
      const shownName = result.name || result.id
      setSuccess(
        form.targetId
          ? t('backup.cloudReplaced', { name: shownName })
          : t('backup.saved'),
      )
      resetForm()
      await load()
    } catch (caught) {
      report(caught, t('backup.errSave'))
    } finally {
      setBusy(false)
    }
  }

  const useSecret = async (event: FormEvent) => {
    event.preventDefault()
    if (!form || form.kind !== 'secret') return
    setError('')
    setErrorStatus(null)
    setSuccess('')
    if (form.action === 'restore' && atDraftCap) {
      setError(t('backup.errDraftLimit', { limit: VERSION_SOFT_CAP }))
      return
    }
    setBusy(true)
    try {
      if (form.action === 'restore') {
        const name = await restoreCloudDocument(form.target.id, passphrase)
        setSuccess(t('backup.restored', { name }))
      } else {
        const filename = await downloadCloudDocumentJson(form.target.id, passphrase)
        setSuccess(t('backup.downloaded', { name: filename }))
      }
      resetForm()
    } catch (caught) {
      report(caught, form.action === 'restore' ? t('backup.errRestore') : t('backup.errDownload'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return
    setBusy(true)
    setError('')
    setErrorStatus(null)
    setSuccess('')
    try {
      await deleteCloudDocument(deleteTarget.id)
      setSuccess(t('backup.deleted'))
      setDeleteTarget(null)
      resetForm()
      await load()
    } catch (caught) {
      report(caught, t('backup.errDelete'))
    } finally {
      setBusy(false)
    }
  }

  const documents = data?.documents ?? []
  const countLabel = data?.limits
    ? t('backup.cloudCount', {
        count: documents.length,
        limit: data.limits.maxDocuments,
      })
    : ''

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
        <span className={documents.length ? 'site-badge site-badge--success' : 'site-badge'}>
          {loading ? t('backup.checking') : documents.length ? countLabel : t('backup.notSetUp')}
        </span>
      </div>

      <p className="backup-device-note">{t('backup.deviceVsCloud')}</p>

      {data?.legacyMigration === 'failed' ? (
        <div className="notice notice--warn mt-3" role="status">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{t('backup.legacyFailed')}</p>
        </div>
      ) : null}

      {loading && !data ? (
        <p className="backup-loading" role="status">
          <Loader2 size={14} className="auth-spin" aria-hidden="true" />
          {t('backup.checking')}
        </p>
      ) : null}

      {!loading && documents.length === 0 ? (
        <div className="backup-empty">
          <p>{t('backup.empty')}</p>
          <button
            type="button"
            className="site-btn site-btn--primary site-btn--sm"
            onClick={() => openSave()}
          >
            <CloudUpload size={14} aria-hidden="true" />
            {t('backup.newCopy')}
          </button>
        </div>
      ) : null}

      {documents.length ? (
        <div className="backup-list">
          {documents.map((document) => (
            <div className="backup-doc" key={document.id}>
              <div className="backup-doc__meta">
                <span className="backup-doc__name">
                  {document.name || t('backup.defaultName')}
                </span>
                <span className="backup-doc__detail">
                  {t('backup.updated', {
                    date: new Date(document.updatedAt).toLocaleString(),
                  })}
                  {' · '}
                  {formatBytes(document.size, locale)}
                </span>
              </div>
              <div className="backup-doc__actions">
                <button
                  type="button"
                  className="site-btn site-btn--secondary site-btn--sm"
                  disabled={busy || atDraftCap}
                  title={
                    atDraftCap
                      ? t('backup.errDraftLimit', { limit: VERSION_SOFT_CAP })
                      : undefined
                  }
                  onClick={() => openSecret(document, 'restore')}
                >
                  <CloudDownload size={14} aria-hidden="true" />
                  {t('backup.restoreCopy')}
                </button>
                <button
                  type="button"
                  className="site-btn site-btn--secondary site-btn--sm"
                  disabled={busy}
                  onClick={() => openSecret(document, 'download')}
                >
                  <Download size={14} aria-hidden="true" />
                  {t('backup.downloadCopy')}
                </button>
                <button
                  type="button"
                  className="site-btn site-btn--secondary site-btn--sm"
                  disabled={busy}
                  onClick={() => openSave(document)}
                >
                  <CloudUpload size={14} aria-hidden="true" />
                  {t('backup.replaceCopy')}
                </button>
                <button
                  type="button"
                  className="backup-delete"
                  disabled={busy}
                  onClick={() => setDeleteTarget(document)}
                  aria-label={t('backup.deleteCopyAria', {
                    name: document.name || t('backup.defaultName'),
                  })}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {documents.length ? (
        <button
          type="button"
          className="site-btn site-btn--primary site-btn--sm"
          onClick={() => openSave()}
          disabled={busy}
        >
          <CloudUpload size={14} aria-hidden="true" />
          {t('backup.newCopy')}
        </button>
      ) : null}

      {form ? (
        <form className="backup-form" onSubmit={form.kind === 'save' ? save : useSecret}>
          <div className="backup-warning">
            <TriangleAlert size={14} aria-hidden="true" />
            <span>
              {form.kind === 'save' ? t('backup.warningSave') : t('backup.warningRestore')}
            </span>
          </div>

          {form.kind === 'save' ? (
            <>
              <div className="backup-form__fields">
                <label>
                  <span>{t('backup.docName')}</span>
                  <div className="backup-form__input">
                    <input
                      type="text"
                      value={label}
                      maxLength={120}
                      onChange={(event) => setLabel(event.target.value)}
                      placeholder={defaultLabel()}
                    />
                  </div>
                </label>
                <label>
                  <span>{t('backup.pickDraft')}</span>
                  <div className="backup-form__input">
                    <select
                      value={draftId}
                      onChange={(event) => setDraftId(event.target.value)}
                    >
                      {versions.map((version) => (
                        <option key={version.id} value={version.id}>
                          {version.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>
              </div>
              <p className="backup-form__hint">{t('backup.docNameNotEncrypted')}</p>
            </>
          ) : null}

          <div className="backup-form__fields">
            <label>
              <span>{t('backup.passphrase')}</span>
              <div className="backup-form__input">
                <KeyRound size={14} aria-hidden="true" />
                <input
                  type="password"
                  autoComplete={form.kind === 'save' ? 'new-password' : 'current-password'}
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                  minLength={form.kind === 'save' ? 10 : 1}
                  required
                  placeholder={
                    form.kind === 'save' ? t('backup.phMin') : t('backup.phYour')
                  }
                />
              </div>
            </label>
            {form.kind === 'save' ? (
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
              {form.kind === 'save'
                ? form.targetId
                  ? t('backup.replaceCopy')
                  : t('backup.encryptSave')
                : form.action === 'restore'
                  ? t('backup.decryptRestore')
                  : t('backup.downloadCopy')}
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
          {errorStatus === 401 ? (
            <>
              {' '}
              <a href="/login">{t('backup.errExpiredAction')}</a>
            </>
          ) : null}
        </p>
      ) : null}
      {success ? (
        <p className="auth-success" role="status">
          <Check size={15} aria-hidden="true" />
          {success}
        </p>
      ) : null}

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent
          title={t('backup.deleteDocTitle')}
          description={t('backup.deleteDocBody', {
            name: deleteTarget?.name || t('backup.defaultName'),
          })}
          footer={
            <>
              <button
                type="button"
                className="site-btn site-btn--secondary site-btn--sm"
                onClick={() => setDeleteTarget(null)}
                disabled={busy}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="site-btn site-btn--danger site-btn--sm"
                onClick={() => void remove()}
                disabled={busy}
              >
                {busy ? <Loader2 size={14} className="auth-spin" aria-hidden="true" /> : null}
                {t('common.delete')}
              </button>
            </>
          }
        >
          <p className="text-[12px] leading-relaxed text-ink-2">
            {t('backup.deleteDocHint')}
          </p>
        </DialogContent>
      </Dialog>
    </section>
  )
}
