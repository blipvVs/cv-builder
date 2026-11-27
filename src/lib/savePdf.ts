import { toast } from '@/components/ui/toast'
import { buildResumePdf, downloadResumePdf, type PdfExportResult } from '@/lib/pdfExport'
import { safeFilename } from '@/lib/utils'
import { useResumeStore } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import type { PageSize } from '@/types/resume'
import type { Translator } from '@/i18n'

/**
 * One-click "Save PDF".
 *
 * The preview on screen is zoomed and clipped into sheets, so it cannot be
 * measured directly. `PrintDocument` already keeps an unclipped copy of the
 * document mounted next to the app (the vector print surface), so this clones
 * that surface into a visible-but-off-screen host and hands it to the exporter.
 *
 * Cloning the print surface — instead of rendering a second React tree — means
 * the PDF is measured from exactly the DOM the vector print path prints, it is
 * ready the moment it is appended, and no component has to keep a duplicate of
 * the document around.
 *
 * The DOM work lives here (not in a component) so the top bar, the preview
 * toolbar and the mobile menu all run the exact same export.
 */

const HOST_CLASS = 'pdf-export-surface'

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
  })
}

export function resumePdfFilename(): string {
  const { data, versions, activeVersionId } = useResumeStore.getState()
  const versionName = versions.find((version) => version.id === activeVersionId)?.name ?? ''
  return safeFilename(data.personal.fullName.trim() || versionName)
}

/**
 * Clone the print surface into a laid-out, off-screen host and run `render`
 * against it. The host is removed afterwards whether the render succeeded or
 * not, so a failed export never leaves a hidden copy of the CV in the page.
 */
async function withPrintSurface<T>(
  render: (sheet: HTMLElement, pageSize: PageSize) => Promise<T>,
): Promise<T> {
  const source = document.querySelector<HTMLElement>('.print-root .page-sheet')
  if (!source) throw new Error('The print view is not ready yet. Try again in a moment.')

  const { theme } = useResumeStore.getState()

  const host = document.createElement('div')
  host.className = HOST_CLASS
  host.setAttribute('aria-hidden', 'true')
  host.setAttribute('data-testid', 'pdf-export-surface')

  const sheet = source.cloneNode(true) as HTMLElement
  sheet.classList.add('page-sheet--measured')
  sheet.style.minHeight = '0'
  host.appendChild(sheet)
  document.body.appendChild(host)

  try {
    if (document.fonts?.ready) await document.fonts.ready.catch(() => undefined)
    await Promise.all(
      Array.from(sheet.querySelectorAll('img')).map((image) =>
        image.decode().catch(() => undefined),
      ),
    )
    await nextPaint()
    return await render(sheet, theme.pageSize)
  } finally {
    host.remove()
  }
}

export async function saveResumePdf(): Promise<PdfExportResult> {
  return withPrintSurface((sheet, pageSize) =>
    downloadResumePdf(sheet, pageSize, resumePdfFilename()),
  )
}

export interface PreparedPdf {
  /** Object URL of the generated file; revoke it when the dialog closes. */
  blobUrl: string
  /** Suggested filename, already ending in `.pdf`. */
  filename: string
  pages: number
}

/**
 * Build the PDF and hand back a blob URL instead of triggering a download.
 *
 * The preview dialog shows the pages first and saves only when the reader
 * presses "Save as PDF". That button is a real `<a download href={blobUrl}>`,
 * so the navigation happens inside the click itself: Safari blocks a click on
 * a detached link that fires after an `await`, which is what the old one-click
 * export did (and why it reported "The PDF could not be created").
 */
export async function prepareResumePdf(): Promise<PreparedPdf> {
  const filename = `${resumePdfFilename()}.pdf`
  return withPrintSurface(async (sheet, pageSize) => {
    const built = await buildResumePdf(sheet, pageSize)
    const blob = new Blob([built.data as unknown as BlobPart], { type: 'application/pdf' })
    return { blobUrl: URL.createObjectURL(blob), filename, pages: built.pages }
  })
}

/**
 * `saveResumePdf` with the busy flag and toast handling the buttons share.
 * Returns false when the export failed, so a caller can react to it.
 */
export async function runSaveResumePdf(t: Translator): Promise<boolean> {
  const { pdfBusy, setPdfBusy } = useUiStore.getState()
  if (pdfBusy) return false
  setPdfBusy(true)
  try {
    const filename = resumePdfFilename()
    const result = await saveResumePdf()
    toast(t('pdf.saved', { file: `${filename}.pdf`, pages: result.pages }), 'success')
    return true
  } catch (error) {
    console.error('PDF export failed', error)
    toast(`${t('pdf.failed')} ${t('pdf.failedHint')}`, 'danger')
    return false
  } finally {
    useUiStore.getState().setPdfBusy(false)
  }
}
