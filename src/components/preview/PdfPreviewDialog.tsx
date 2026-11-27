import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Loader2, Printer, TriangleAlert } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { DocumentRenderer } from '@/components/templates/DocumentRenderer'
import { useSheetWindow } from '@/components/preview/useSheetWindow'
import { printResumePdf } from '@/lib/pdfExport'
import { prepareResumePdf, type PreparedPdf } from '@/lib/savePdf'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'
import type { ResumeData, ThemeConfig } from '@/types/resume'

/**
 * "Save PDF" with the pages on screen first.
 *
 * The old button generated the file and clicked a detached link after a string
 * of `await`s; Safari treats that as a download that was not started by the
 * reader and blocks it, which is the error the owner reported. Here the file is
 * generated when the dialog opens, and saving is a real `<a download>` the
 * reader clicks — nothing is triggered on their behalf, so every engine allows
 * it. Print stays beside it for the sharpest vector text.
 *
 * The dialog draws the same paginated window the stage draws (`translateY` by
 * one page per sheet), so what is checked here is what the file contains.
 */

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: ResumeData
  theme: ThemeConfig
  /** Page count from the preview measurement; the dialog never re-paginates. */
  pages: number
  pageHeight: number
  pageWidth: number
  /** Name for the print dialog and the saved file (no extension). */
  filename: string
}

type Status = 'idle' | 'preparing' | 'ready' | 'failed'

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
  })
}

export function PdfPreviewDialog({
  open,
  onOpenChange,
  data,
  theme,
  pages,
  pageHeight,
  pageWidth,
  filename,
}: Props) {
  const t = useT()
  const [status, setStatus] = useState<Status>('idle')
  const [prepared, setPrepared] = useState<PreparedPdf | null>(null)
  const preparedRef = useRef<PreparedPdf | null>(null)
  const [availableWidth, setAvailableWidth] = useState(0)
  const [bodyNode, setBodyNode] = useState<HTMLDivElement | null>(null)

  const revoke = useCallback(() => {
    if (preparedRef.current) {
      URL.revokeObjectURL(preparedRef.current.blobUrl)
      preparedRef.current = null
    }
    setPrepared(null)
  }, [])

  // A new blob URL per opening: the document may have changed since last time.
  useEffect(() => {
    if (!open) {
      revoke()
      setStatus('idle')
      return
    }
    let cancelled = false
    revoke()
    setStatus('preparing')
    void prepareResumePdf()
      .then((result) => {
        if (cancelled) {
          URL.revokeObjectURL(result.blobUrl)
          return
        }
        preparedRef.current = result
        setPrepared(result)
        setStatus('ready')
      })
      .catch((error) => {
        if (cancelled) return
        console.error('PDF preview failed', error)
        setStatus('failed')
      })
    return () => {
      cancelled = true
    }
  }, [open, revoke])

  // The sheets are laid out at paper width and scaled down to the dialog, so
  // the page break the reader sees is the one the exporter measured.
  // A callback ref, not an effect on `open`: Radix mounts the content in its
  // own presence pass, one render after this component sees `open`.
  useEffect(() => {
    if (!bodyNode) {
      setAvailableWidth(0)
      return
    }
    const measure = () => setAvailableWidth(bodyNode.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bodyNode)
    return () => observer.disconnect()
  }, [bodyNode])

  const scale = availableWidth > 0 ? Math.min(1, (availableWidth - 4) / pageWidth) : 0
  // No cap: every page is listed. The document inside a sheet is expensive, so
  // only the sheets near the visible area carry it (see `useSheetWindow`); the
  // rest are blank sheets of the right size, and the file always holds every page.
  const sheetCount = pages
  const [sheetFrom, sheetTo] = useSheetWindow(bodyNode, open ? sheetCount : 0)
  const sheetMounted = (index: number) => index >= sheetFrom && index <= sheetTo

  const printNow = useCallback(async () => {
    // The print stylesheet hides #root but not the Radix portal, so close the
    // dialog before handing over to the browser's print pipeline.
    onOpenChange(false)
    await nextPaint()
    try {
      await printResumePdf(filename)
    } catch (error) {
      console.error('Vector PDF print failed', error)
      toast(
        error instanceof Error && error.message.includes('blocked')
          ? t('preview.printBlocked')
          : t('preview.printFailed'),
        'danger',
      )
    }
  }, [filename, onOpenChange, t])

  const failed = status === 'failed'
  const pageLabel = t('preview.pageCount', {
    pages,
    label: t(pages === 1 ? 'preview.page' : 'preview.pages'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t('pdf.previewTitle')}
        description={t('pdf.previewNote')}
        className="dialog--pdf"
        footer={
          <div className="pdf-preview__foot">
            <span className="pdf-preview__meta tabular">{pageLabel}</span>
            <div className="pdf-preview__actions">
              <Button
                variant={failed ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => void printNow()}
                data-testid="pdf-preview-print"
              >
                <Printer size={14} aria-hidden="true" />
                {t('topbar.print')}
              </Button>
              {status === 'ready' && prepared ? (
                <a
                  className={cn('btn', 'btn--primary', 'btn--sm')}
                  href={prepared.blobUrl}
                  download={prepared.filename}
                  data-testid="pdf-save"
                >
                  <Download size={14} aria-hidden="true" />
                  {t('pdf.save')}
                </a>
              ) : (
                <Button variant="primary" size="sm" disabled data-testid="pdf-save">
                  {status === 'preparing' ? (
                    <Loader2 size={14} className="btn__spin" aria-hidden="true" />
                  ) : (
                    <Download size={14} aria-hidden="true" />
                  )}
                  {status === 'preparing' ? t('pdf.preparing') : t('pdf.save')}
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="pdf-preview" ref={setBodyNode}>
          {status !== 'ready' ? (
            <div className="pdf-preview__loading" aria-live="polite">
              {status === 'failed' ? (
                <>
                  <TriangleAlert size={15} aria-hidden="true" />
                  <span>{t('pdf.failedInline')}</span>
                </>
              ) : (
                <>
                  <Loader2 size={15} className="btn__spin" aria-hidden="true" />
                  <span>{t('pdf.preparing')}</span>
                </>
              )}
            </div>
          ) : null}

          {scale > 0 ? (
            <div className="pdf-preview__pages" data-testid="pdf-preview-pages">
              {Array.from({ length: sheetCount }).map((_, index) => (
                <div className="pdf-preview__item" key={index} data-page={index + 1}>
                  <div
                    className="pdf-preview__frame"
                    style={{ width: pageWidth * scale, height: pageHeight * scale }}
                  >
                    <div
                      className="page-sheet page-sheet--window"
                      style={{
                        width: pageWidth,
                        height: pageHeight,
                        transform: `scale(${scale})`,
                        transformOrigin: 'top left',
                      }}
                    >
                      {sheetMounted(index) ? (
                        <div
                          className="stage-pages__flow"
                          style={{ transform: `translateY(-${index * pageHeight}px)` }}
                        >
                          <DocumentRenderer data={data} theme={theme} />
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <span className="pdf-preview__index tabular">
                    {t('preview.pageBreak', { number: index + 1 })}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
