import { useState } from 'react'
import { HardDriveDownload, ShieldCheck, X } from 'lucide-react'
import { exportActiveResumeJson } from '@/lib/backup'
import { toast } from '@/components/ui/toast'

const DISMISS_KEY = 'cvbuilder.storage-notice.v1'

/**
 * One-time, non-blocking reminder that the browser is the only copy. Safari
 * can evict script-writable storage after seven days without a visit, so the
 * backup path must be impossible to miss.
 */
export function StorageNotice() {
  const [visible, setVisible] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) !== '1'
    } catch {
      return true
    }
  })

  if (!visible) return null

  const dismiss = () => {
    setVisible(false)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* private mode */
    }
  }

  return (
    <div className="storage-notice" role="status">
      <span className="storage-notice__icon" aria-hidden="true">
        <ShieldCheck size={15} />
      </span>
      <p className="storage-notice__copy">
        <strong>Your CV is saved in this browser only.</strong>{' '}
        <span>
          Clearing site data, using private mode or switching devices will not carry it over.
          Export a JSON backup to keep a portable copy.
        </span>
      </p>
      <div className="storage-notice__actions">
        <button
          type="button"
          className="storage-notice__button"
          onClick={() => {
            try {
              const filename = exportActiveResumeJson()
              toast(`Backup downloaded — ${filename}`)
            } catch {
              toast('Could not export a backup. Open Drafts & resumes and try again.', 'danger')
            }
          }}
        >
          <HardDriveDownload size={13} aria-hidden="true" />
          Export backup
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Dismiss local storage notice"
          onClick={dismiss}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
