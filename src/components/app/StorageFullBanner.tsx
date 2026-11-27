import { Download, HardDriveDownload, RotateCw, X } from 'lucide-react'
import { exportActiveResumeJson } from '@/lib/backup'
import { toast } from '@/components/ui/toast'
import { saveSnapshot } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import { useT } from '@/i18n'

/**
 * The actionable half of "storage is full".
 *
 * v0.4 has no CV cap, so the only boundary left is IndexedDB quota. When a
 * write fails with QuotaExceededError the top bar alone cannot say what to do;
 * this banner offers the three honest ways out: keep a copy, make room, retry.
 * It appears only for a quota failure — other write errors keep the compact
 * "could not save" badge rather than blame storage.
 */
export function StorageFullBanner({ onOpenVersions }: { onOpenVersions: () => void }) {
  const t = useT()
  const saveError = useUiStore((state) => state.saveError)
  const setSaveError = useUiStore((state) => state.setSaveError)

  if (saveError !== 'quota') return null

  const downloadAll = () => {
    try {
      const filename = exportActiveResumeJson()
      toast(t('storage.downloaded', { file: filename }))
    } catch {
      toast(t('storage.failed'), 'danger')
    }
  }

  const retry = () => {
    void saveSnapshot().then((ok) => {
      toast(ok ? t('app.saved') : t('app.saveFailed'), ok ? 'success' : 'danger')
    })
  }

  return (
    <div className="storage-full" role="alert" data-testid="storage-full">
      <HardDriveDownload size={16} className="storage-full__icon" aria-hidden="true" />
      <div className="storage-full__copy">
        <strong>{t('storage.fullTitle')}</strong>
        <span>{t('storage.fullBody')}</span>
      </div>
      <div className="storage-full__actions">
        <button type="button" className="site-btn site-btn--secondary site-btn--sm" onClick={downloadAll}>
          <Download size={13} aria-hidden="true" />
          {t('storage.fullDownload')}
        </button>
        <button type="button" className="site-btn site-btn--secondary site-btn--sm" onClick={onOpenVersions}>
          {t('storage.fullManage')}
        </button>
        <button type="button" className="site-btn site-btn--primary site-btn--sm" onClick={retry}>
          <RotateCw size={13} aria-hidden="true" />
          {t('storage.fullRetry')}
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={t('storage.dismiss')}
          onClick={() => setSaveError(null)}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
