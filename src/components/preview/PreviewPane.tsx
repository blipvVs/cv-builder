import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Maximize2, Minus, Pencil, Plus, Printer, ShieldCheck, TriangleAlert, Wand2 } from 'lucide-react'
import { DocumentRenderer } from '@/components/templates/DocumentRenderer'
import { InlineEditProvider } from '@/components/preview/inlineEditing'
import { InlineFormatBar } from '@/components/preview/InlineFormatBar'
import { PrintDocument } from '@/components/preview/PrintDocument'
import { useResumeStore } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import { PAGE_DIMENSIONS, PAGE_LIMIT, TEMPLATES } from '@/lib/constants'
import { clamp, pageHeightPx, pageWidthPx, safeFilename } from '@/lib/utils'
import { downloadResumePdf, printResumePdf } from '@/lib/pdfExport'
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from '@/components/ui/dropdown'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { useT } from '@/i18n'
import { atsLabel, templateName } from '@/i18n/content'

const ZOOM_STEPS = [0.5, 0.75, 0.9, 1]
const PX_PER_MM = 96 / 25.4

export function PreviewPane() {
  const t = useT()
  const data = useResumeStore((state) => state.data)
  const theme = useResumeStore((state) => state.theme)
  const updateTheme = useResumeStore((state) => state.updateTheme)
  const zoom = useUiStore((state) => state.zoom)
  const setZoom = useUiStore((state) => state.setZoom)
  const fitRequest = useUiStore((state) => state.fitRequest)
  const designOpen = useUiStore((state) => state.designOpen)
  const mobileView = useUiStore((state) => state.mobileView)
  const setPageCount = useUiStore((state) => state.setPageCount)
  const inlineEdit = useUiStore((state) => state.inlineEdit)
  const setInlineEdit = useUiStore((state) => state.setInlineEdit)
  const editorWidth = useUiStore((state) => state.editorWidth)

  const stageRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState(0)
  const [fitting, setFitting] = useState(false)
  const fitAttempts = useRef(0)

  const dimensions = PAGE_DIMENSIONS[theme.pageSize]
  const pageHeight = pageHeightPx(theme.pageSize)
  const pageWidth = pageWidthPx(theme.pageSize)
  const pageLimit = PAGE_LIMIT
  const pages = Math.max(1, Math.ceil((contentHeight - 2) / pageHeight))
  const overLimit = pageLimit > 0 && pages > pageLimit
  const overflowPx = pageLimit > 0 ? Math.max(0, contentHeight - pageHeight * pageLimit) : 0
  const overflowMm = Math.ceil(overflowPx / PX_PER_MM)
  const template = TEMPLATES.find((entry) => entry.id === theme.template) ?? TEMPLATES[0]

  useEffect(() => {
    setPageCount(contentHeight === 0 ? 0 : pages)
  }, [contentHeight, pages, setPageCount])

  useEffect(() => {
    const element = document.getElementById('cvbuilder-page-style') as HTMLStyleElement | null
    const style = element ?? document.createElement('style')
    if (!element) {
      style.id = 'cvbuilder-page-style'
      document.head.appendChild(style)
    }
    style.textContent = `@page { size: ${theme.pageSize}; margin: 0; }`
  }, [theme.pageSize])

  useEffect(() => {
    const node = contentRef.current
    if (!node) return
    const measure = () => setContentHeight(node.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const fit = useCallback(() => {
    const stage = stageRef.current
    if (!stage) return
    // Hidden stages (mobile edit view, print emulation) report zero width — keep the last zoom.
    if (stage.clientWidth < 240) return
    const available = stage.clientWidth - (window.innerWidth <= 560 ? 32 : 72)
    setZoom(clamp(Number((available / pageWidth).toFixed(2)), 0.3, 1.25))
  }, [pageWidth, setZoom])

  const densityAdjusted = useRef(false)

  /**
   * One-click page fill. Scales every text size (the document is em-based), line
   * height, section spacing and section density up when the page is empty and
   * down when it overflows.
   */
  const fitPage = useCallback(() => {
    const budget = pageLimit > 0 ? pageLimit : 1
    const pageTarget = pageHeight * budget
    const startingVersion = useResumeStore.getState().activeVersionId
    setFitting(true)
    fitAttempts.current = 0
    densityAdjusted.current = false

    const step = () => {
      if (useResumeStore.getState().activeVersionId !== startingVersion) {
        setFitting(false)
        return
      }
      const node = contentRef.current
      if (!node) {
        setFitting(false)
        return
      }
      if (node.offsetHeight === 0) {
        setFitting(false)
        toast(t('preview.switchPreview'), 'danger')
        return
      }

      const current = node.offsetHeight
      const overPage = current > pageTarget + 2
      const under = current < pageTarget * 0.97
      if ((!overPage && !under) || fitAttempts.current >= 22) {
        setFitting(false)
        const fill = Math.round((current / pageTarget) * 100)
        if (overPage) {
          toast(
            t('preview.stillLong', {
              mm: Math.ceil((current - pageTarget) / PX_PER_MM),
            }),
            'danger',
          )
        } else if (fill < 92) {
          toast(t('preview.pageFillLow', { percent: fill }), 'info')
        } else {
          toast(t('preview.filled', { percent: fill }))
        }
        return
      }

      const fillTarget = pageTarget * (under ? 0.985 : 0.97)
      const ratio = clamp(fillTarget / current, 0.9, 1.06)
      const currentTheme = useResumeStore.getState().theme
      const nextSize = clamp(Number((currentTheme.fontSize * ratio).toFixed(2)), 8, 12)
      const nextLeading = clamp(
        Number((currentTheme.lineHeight * Math.pow(ratio, 0.45)).toFixed(2)),
        1.05,
        1.6,
      )
      const nextSpacing = clamp(
        Number((currentTheme.sectionSpacing * Math.pow(ratio, 0.55)).toFixed(2)),
        0.5,
        1.6,
      )
      const nextMargin =
        ratio < 0.985 && currentTheme.margin !== 'compact'
          ? 'compact'
          : currentTheme.margin
      const unchanged =
        nextSize === currentTheme.fontSize &&
        nextLeading === currentTheme.lineHeight &&
        nextSpacing === currentTheme.sectionSpacing &&
        nextMargin === currentTheme.margin

      if (unchanged) {
        const state = useResumeStore.getState()
        const shouldLoosen = under
        const canAdjust = state.data.sections.some((section) =>
          shouldLoosen ? (section.density ?? 1) < 1.27 : (section.density ?? 1) > 0.73,
        )
        if (!densityAdjusted.current && canAdjust) {
          densityAdjusted.current = true
          const density = shouldLoosen ? 1.28 : 0.72
          state.data.sections.forEach((section) => state.updateSection(section.id, { density }))
          fitAttempts.current += 1
          window.requestAnimationFrame(() => window.requestAnimationFrame(step))
          return
        }

        setFitting(false)
        const fill = Math.round((current / pageTarget) * 100)
        if (shouldLoosen) {
          toast(t('preview.pageFillLow', { percent: fill }), 'info')
        } else {
          toast(t('preview.tooLongSmallest'), 'danger')
        }
        return
      }

      updateTheme({
        fontSize: nextSize,
        lineHeight: nextLeading,
        sectionSpacing: nextSpacing,
        margin: nextMargin,
      })
      fitAttempts.current += 1
      window.requestAnimationFrame(() => window.requestAnimationFrame(step))
    }

    window.requestAnimationFrame(() => window.requestAnimationFrame(step))
  }, [pageHeight, pageLimit, updateTheme, t])

  useEffect(() => {
    fit()
    const handleResize = () => fit()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [fit])

  useEffect(() => {
    if (fitRequest > 0) fit()
  }, [fitRequest, fit])

  useEffect(() => {
    const handler = () => fitPage()
    window.addEventListener('cvbuilder:fit-page', handler)
    return () => window.removeEventListener('cvbuilder:fit-page', handler)
  }, [fitPage])

  // Re-fit when the available canvas changes (design panel, mobile preview).
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => fit()))
    return () => cancelAnimationFrame(frame)
  }, [designOpen, mobileView, fit])

  // After the editor divider settles, zoom the page back into view.
  useEffect(() => {
    const timer = window.setTimeout(() => fit(), 140)
    return () => window.clearTimeout(timer)
  }, [editorWidth, fit])

  const downloadingRef = useRef(false)

  const downloadPdf = useCallback(async () => {
    if (downloadingRef.current) return
    const sheet = exportRef.current?.querySelector<HTMLElement>('.page-sheet')
    if (!sheet) {
      toast(t('preview.pdfNotReady'), 'danger')
      return
    }
    downloadingRef.current = true
    toast(t('preview.preparing'), 'info')
    try {
      const result = await downloadResumePdf(sheet, theme.pageSize, safeFilename(data.personal.fullName))
      if (result.replacedRuns > 0) {
        toast(t('preview.pdfFallback'), 'info')
      } else {
        toast(t('preview.pdfOk'))
      }
    } catch (error) {
      console.error('PDF export failed', error)
      toast(t('preview.pdfFailed'), 'danger')
    } finally {
      downloadingRef.current = false
    }
  }, [data.personal.fullName, theme.pageSize, t])

  const printPdf = useCallback(async () => {
    try {
      toast(t('preview.printHint', { size: theme.pageSize }), 'info')
      await printResumePdf(safeFilename(data.personal.fullName))
    } catch (error) {
      console.error('Vector PDF print failed', error)
      toast(
        error instanceof Error && error.message.includes('blocked')
          ? t('preview.printBlocked')
          : t('preview.printFailed'),
        'danger',
      )
    }
  }, [data.personal.fullName, theme.pageSize, t])

  useEffect(() => {
    const handler = () => {
      void downloadPdf()
    }
    window.addEventListener('cvbuilder:download-pdf', handler)
    return () => window.removeEventListener('cvbuilder:download-pdf', handler)
  }, [downloadPdf])

  useEffect(() => {
    const handler = () => {
      void printPdf()
    }
    window.addEventListener('cvbuilder:print-pdf', handler)
    return () => window.removeEventListener('cvbuilder:print-pdf', handler)
  }, [printPdf])

  return (
    <>
      <div className="stage" aria-label={t('preview.aria')} data-over-limit={overLimit}>
        <div className="stage-toolbar" role="toolbar" aria-label={t('preview.controls')}>
          <button
            className="icon-btn"
            aria-label={t('preview.zoomOut')}
            onClick={() => setZoom(clamp(Number((zoom - 0.05).toFixed(2)), 0.3, 1.5))}
            disabled={zoom <= 0.3}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <Dropdown>
            <DropdownTrigger asChild>
              <button
                className="stage-toolbar__val tabular"
                aria-label={t('preview.zoomPercent', { percent: Math.round(zoom * 100) })}
              >
                {Math.round(zoom * 100)}%
              </button>
            </DropdownTrigger>
            <DropdownContent align="center">
              {ZOOM_STEPS.map((step) => (
                <DropdownItem
                  key={step}
                  className="menu__item"
                  onSelect={() => setZoom(step)}
                >
                  <span className="w-4">
                    {Math.abs(zoom - step) < 0.005 ? <Check size={12} aria-hidden="true" /> : null}
                  </span>
                  {Math.round(step * 100)}%
                </DropdownItem>
              ))}
              <DropdownItem className="menu__item" onSelect={fit}>
                <span className="w-4" />
                {t('preview.fitToScreen')}
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
          <button
            className="icon-btn"
            aria-label={t('preview.zoomIn')}
            onClick={() => setZoom(clamp(Number((zoom + 0.05).toFixed(2)), 0.3, 1.5))}
            disabled={zoom >= 1.5}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <span className="stage-divider" aria-hidden="true" />
          <button
            className="icon-btn fit-btn"
            aria-label={t('preview.fitPreview')}
            onClick={fit}
          >
            <Maximize2 size={14} aria-hidden="true" />
          </button>
          <button
            className="icon-btn"
            aria-label={t('preview.fillPage')}
            title={t('preview.fillTitle')}
            onClick={fitPage}
            disabled={fitting}
            data-active={fitting}
          >
            <Wand2 size={14} aria-hidden="true" />
          </button>
          <button
            className="icon-btn"
            aria-label={t('preview.printVector')}
            title={t('preview.printVectorTitle')}
            onClick={() => void printPdf()}
          >
            <Printer size={14} aria-hidden="true" />
          </button>
          <span className="stage-divider" aria-hidden="true" />
          <button
            className="icon-btn"
            data-active={inlineEdit}
            aria-label={inlineEdit ? t('preview.inlineOff') : t('preview.inlineOn')}
            aria-pressed={inlineEdit}
            title={inlineEdit ? t('preview.inlineHintOn') : t('preview.inlineHintOff')}
            onClick={() => setInlineEdit(!inlineEdit)}
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
          <span className="stage-divider" aria-hidden="true" />
          <span
            className="pages-label px-2 font-mono text-[10px] text-ink-3 tabular"
            data-over={overLimit}
            aria-live="polite"
          >
            {pageLimit > 0
              ? t('preview.pageCountRatio', {
                  pages,
                  limit: pageLimit,
                  label: t(pageLimit === 1 ? 'preview.page' : 'preview.pages'),
                })
              : t('preview.pageCount', {
                  pages,
                  label: t(pages === 1 ? 'preview.page' : 'preview.pages'),
                })}
          </span>
        </div>

        {overLimit ? (
          <div className="page-warning" role="alert">
            <span className="page-warning__icon" aria-hidden="true">
              <TriangleAlert size={15} />
            </span>
            <div className="page-warning__copy">
              <strong>
                {pageLimit === 1
                  ? t('preview.overOne')
                  : t('preview.overMany', { limit: pageLimit })}
              </strong>
              <span>{t('preview.overBody', { pages, mm: overflowMm })}</span>
            </div>
            <div className="page-warning__actions">
              <Button variant="primary" size="sm" onClick={fitPage} disabled={fitting}>
                <Wand2 size={13} aria-hidden="true" />
                {fitting ? t('preview.resizing') : t('preview.shrink')}
              </Button>
            </div>
          </div>
        ) : null}

        <InlineFormatBar />

        {!designOpen ? (
        <div className="stage-meta">
          <span className="chip chip--accent hide-md">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
            {templateName(t, template.id)}
          </span>
          <span
            className={
              template.ats === 'Excellent'
                ? 'chip chip--success hide-md'
                : 'chip hide-md'
            }
            title={
              template.ats === 'Excellent'
                ? t('preview.atsExcellentTitle')
                : t('preview.atsReviewTitle')
            }
          >
            {template.ats === 'Excellent' ? (
              <ShieldCheck size={12} aria-hidden="true" />
            ) : (
              <TriangleAlert size={12} aria-hidden="true" />
            )}
            {atsLabel(t, template.ats)}
          </span>
          <span className="chip hide-md">{theme.pageSize}</span>
        </div>
        ) : null}

        <div className="stage-scroll scroll-area" ref={stageRef}>
          <div className="stage-inner">
            <div
              className="page-sheet"
              style={{
                ['--page-width' as string]: `${dimensions.width}mm`,
                ['--page-height' as string]: `${dimensions.height}mm`,
                zoom,
              }}
            >
              <div ref={contentRef}>
                <InlineEditProvider enabled={inlineEdit}>
                  <DocumentRenderer data={data} theme={theme} />
                </InlineEditProvider>
              </div>
              {overLimit ? (
                <div
                  className="page-overflow"
                  style={{
                    top: `${pageHeight * pageLimit}px`,
                    height: `${Math.max(0, contentHeight - pageHeight * pageLimit)}px`,
                  }}
                  aria-hidden="true"
                >
                  <span>{t('preview.outside', { limit: pageLimit })}</span>
                </div>
              ) : null}
              {Array.from({ length: Math.max(0, pages - 1) }).map((_, index) => (
                <div
                  key={index}
                  className="page-break"
                  data-over={pageLimit > 0 && index + 2 > pageLimit}
                  style={{ top: `${(index + 1) * pageHeight}px` }}
                  aria-hidden="true"
                >
                  <span>{t('preview.pageBreak', { number: index + 2 })}</span>
                </div>
              ))}
              <div className="page-gutter" aria-hidden="true">
                {Array.from({ length: pages }).map((_, index) => (
                  <span
                    key={index}
                    className="page-chip"
                    data-over={pageLimit > 0 && index + 1 > pageLimit}
                    style={{ top: `${index * pageHeight + pageHeight / 2}px` }}
                  >
                    {index + 1}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {createPortal(
        <div className="pdf-export-root" ref={exportRef} aria-hidden="true" inert>
          <div
            className="page-sheet"
            style={{
              ['--page-width' as string]: `${dimensions.width}mm`,
              ['--page-height' as string]: `${dimensions.height}mm`,
            }}
          >
            <DocumentRenderer data={data} theme={theme} />
          </div>
        </div>,
        document.body,
      )}

      <PrintDocument data={data} theme={theme} />
    </>
  )
}

/** Trigger the direct PDF download from anywhere in the app. */
export function triggerPdfDownload() {
  window.dispatchEvent(new Event('cvbuilder:download-pdf'))
}

/** Open the browser print dialog for a vector PDF. */
export function triggerVectorPdf() {
  window.dispatchEvent(new Event('cvbuilder:print-pdf'))
}
