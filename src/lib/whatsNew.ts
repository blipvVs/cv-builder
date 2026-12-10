import type { MessageKey } from '@/i18n'
import { APP_VERSION } from '@/lib/version'

/**
 * One bulletin per version. The dialog shows when the version stored here is
 * not the version being run, and never again until the version changes — a
 * dismissed bulletin is a read receipt, not a nag.
 */
export const WHATS_NEW_STORAGE_KEY = 'cvbuilder.whats-new.v1'

export const WHATS_NEW_ITEMS = [
  {
    id: 'canvas-focus',
    icon: 'cursor',
    titleKey: 'whatsNew.canvas.title',
    bodyKey: 'whatsNew.canvas.body',
  },
  {
    id: 'versions',
    icon: 'layers',
    titleKey: 'whatsNew.versions.title',
    bodyKey: 'whatsNew.versions.body',
  },
  {
    id: 'pdf-text',
    icon: 'file',
    titleKey: 'whatsNew.pdf.title',
    bodyKey: 'whatsNew.pdf.body',
  },
] as const satisfies readonly {
  id: string
  icon: 'cursor' | 'layers' | 'file'
  titleKey: MessageKey
  bodyKey: MessageKey
}[]

export type WhatsNewItem = (typeof WHATS_NEW_ITEMS)[number]

/** The version whose bulletin this browser has already dismissed. */
export function readSeenVersion(): string | null {
  try {
    return window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)
  } catch {
    /* private mode: read as unseen rather than crash the editor */
    return null
  }
}

/** Whether this build has a bulletin this browser has not dismissed yet. */
export function hasUnreadRelease(): boolean {
  return readSeenVersion() !== APP_VERSION
}

export function markReleaseSeen(version = APP_VERSION): void {
  try {
    window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, version)
  } catch {
    /* private mode: the dialog simply appears again next visit */
  }
}
