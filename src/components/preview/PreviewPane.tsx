import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import {
  Check,
  FileDown,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  TriangleAlert,
  Wand2,
} from 'lucide-react'
import { DocumentRenderer } from '@/components/templates/DocumentRenderer'
import { InlineEditProvider } from '@/components/preview/inlineEditing'
import { InlineFormatBar } from '@/components/preview/InlineFormatBar'
import { PdfPreviewDialog } from '@/components/preview/PdfPreviewDialog'
import { PrintDocument } from '@/components/preview/PrintDocument'
import { useSheetWindow } from '@/components/preview/useSheetWindow'
import { useResumeStore } from '@/store/useResumeStore'
import { useUiStore } from '@/store/useUiStore'
import { PAGE_DIMENSIONS, TEMPLATES } from '@/lib/constants'
import { clamp, pageHeightPx, pageWidthPx, safeFilename } from '@/lib/utils'
import { planPagination, paginationBudget } from '@/lib/pagination'
import { printResumePdf } from '@/lib/pdfExport'
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from '@/components/ui/dropdown'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { useT } from '@/i18n'
import { atsLabel, templateName } from '@/i18n/content'

const ZOOM_STEPS = [0.5, 0.75, 0.9, 1]
const PX_PER_MM = 96 / 25.4
/** The product targets one page; more is allowed and always warned about. */
const PAGE_TARGET = 1

/**
 * What the block-aware paginator makes of the document flow, plus the budget it
 * planned against. The page label, the over-one-page warning and `fitPage` all
 * read this one function, so "fits one page" means the same thing to the count
 * and to the button that clears it. (They used to disagree by 1.5 px: the button
 * stopped at +2 px while the plan needed +0.5 px, so a click that said "100 %
 * filled" left the label on 2 pages.)
 */
function measureDocument(node: HTMLElement, pageHeight: number) {
  // Match the print engine: an entry that cannot be split is pushed whole, which
  // is where "1/1 on screen, 2 in the PDF" came from. `zoom` scales the measured
  // rects, so divide it back out.
  const scale = useUiStore.getState().zoom || 1
  const base = node.getBoundingClientRect().top
  const blocks = Array.from(node.querySelectorAll<HTMLElement>('.doc-item, .doc-tl-item'))
    .filter((element) => !element.querySelector('.doc-item, .doc-tl-item'))
    .map((element) => {
      const rect = element.getBoundingClientRect()
      return { top: (rect.top - base) / scale, height: rect.height / scale }
    })
  // The printed page does not hold a full page of content: the document's own
  // vertical padding plus the slack the engine wastes at every break make the
  // real budget smaller. Dividing by the full page height under-counted long
  // CVs by a page, so the over-one-page warning never appeared.
  const doc = node.firstElementChild as HTMLElement | null
  const docStyle = doc ? window.getComputedStyle(doc) : null
  const verticalPadding = docStyle
    ? (Number.parseFloat(docStyle.paddingTop) || 0) +
      (Number.parseFloat(docStyle.paddingBottom) || 0)
    : 0
  const budget = paginationBudget(pageHeight, verticalPadding)
  const height = node.offsetHeight
  // A document that fits one real page is one page, whatever the conservative
  // budget says: this is the shape the owner reported (1 on screen, 2 printed)
  // and it must never over-count.
  const fitsOnePage = height <= pageHeight + 0.5
  return {
    height,
    budget: fitsOnePage ? pageHeight : budget,
    pages: fitsOnePage ? 1 : planPagination(blocks, height, pageHeight, budget).pages,
  }
}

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
  const focusEditorSection = useUiStore((state) => state.focusEditorSection)

  const stageRef = useRef<HTMLDivElement>(null)
  const [stageNode, setStageNode] = useState<HTMLDivElement | null>(null)
  const attachStage = useCallback((node: HTMLDivElement | null) => {
    stageRef.current = node
    setStageNode(node)
  }, [])

  const contentRef = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState(0)
  const [measuredPages, setMeasuredPages] = useState(1)
  const [pageBudget, setPageBudget] = useState(0)
  const [fitting, setFitting] = useState(false)
  const [pdfOpen, setPdfOpen] = useState(false)
  const fitAttempts = useRef(0)

  const dimensions = PAGE_DIMENSIONS[theme.pageSize]
  const pageHeight = pageHeightPx(theme.pageSize)
  const pageWidth = pageWidthPx(theme.pageSize)
  const pages = contentHeight === 0 ? 1 : measuredPages
  // There is no page cap: every page gets a sheet. Each sheet copies the whole
  // document and clips it, though, so only the sheets near the visible area carry
  // the document (see `useSheetWindow`) — a 5 MB import measures hundreds of pages
  // and mounting them all crashed the renderer. The boxes, numbers and the export
  // are unaffected.
  const sheetCount = pages
  const [sheetFrom, sheetTo, focusedSheet] = useSheetWindow(stageNode, sheetCount)
  const sheetMounted = (index: number) =>
    index === 0 || index === focusedSheet || (index >= sheetFrom && index <= sheetTo)
  const overLimit = pages > PAGE_TARGET
  const budgetPerPage = pageBudget > 0 ? pageBudget : pageHeight
  const overflowPx = Math.max(0, contentHeight - budgetPerPage * PAGE_TARGET)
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

  const measureContent = useCallback(() => {
    const node = contentRef.current
    if (!node) return
    const plan = measureDocument(node, pageHeight)
    setContentHeight(plan.height)
    setPageBudget(plan.budget)
    setMeasuredPages(plan.pages)
  }, [pageHeight])

  useEffect(() => {
    const node = contentRef.current
    if (!node) return
    measureContent()
    const observer = new ResizeObserver(() => measureContent())
    observer.observe(node)
    return () => observer.disconnect()
  }, [measureContent])

  // Zoom changes the measured rectangles but not the document's layout height.
  useEffect(() => {
    const frame = requestAnimationFrame(() => measureContent())
    return () => cancelAnimationFrame(frame)
  }, [zoom, measureContent])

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
    // Fixed target of one page: multi-page drafts stay valid, this is the
    // "make it fit one page" action, not a cap.
    const pageTarget = pageHeight
    const startingVersion = useResumeStore.getState().activeVersionId
    setFitting(true)
    fitAttempts.current = 0
    densityAdjusted.current = false
    // Shrinking only: once the document was over a page, the button never grows
    // it back, so the label cannot flip 1 → 2 under the reader's hand.
    let shrinking = false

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

      const plan = measureDocument(node, pageTarget)
      const current = plan.height
      const overPage = plan.pages > 1
      if (overPage) shrinking = true
      const under = !shrinking && current < pageTarget * 0.97
      if ((!overPage && !under) || fitAttempts.current >= 22) {
        setFitting(false)
        const fill = Math.round((current / pageTarget) * 100)
        if (overPage) {
          toast(
            t('preview.stillLong', {
              mm: Math.ceil((current - plan.budget) / PX_PER_MM),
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
  }, [pageHeight, updateTheme, t])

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

  const openPdf = useCallback(() => setPdfOpen(true), [])

  /**
   * Clicking a block on the paper brings the same block in the left panel into
   * view. The nearest marker wins, so clicking one entry scrolls to the section
   * that holds it, and clicking the name header scrolls to "Profile".
   */
  const onCanvasClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const block = (event.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-section-id]',
    )
    const id = block?.dataset.sectionId
    if (id) focusEditorSection(id)
  }

  useEffect(() => {
    const handler = () => setPdfOpen(true)
    window.addEventListener('cvbuilder:pdf-preview', handler)
    return () => window.removeEventListener('cvbuilder:pdf-preview', handler)
  }, [])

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
            className="icon-btn icon-btn--pdf"
            aria-label={t('pdf.downloadTitle')}
            title={t('pdf.downloadHint')}
            onClick={openPdf}
            data-testid="download-pdf-preview"
          >
            <FileDown size={14} aria-hidden="true" />
          </button>
          <span className="stage-divider" aria-hidden="true" />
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
            {t('preview.pageCount', {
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
              <strong>{t('preview.overOne')}</strong>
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

        <div className="stage-scroll scroll-area" ref={attachStage} onClick={onCanvasClick}>
          <div className="stage-inner">
            {/* True pagination: one sheet per page. Every sheet holds the same
                document, shifted up by its page offset and clipped to the page
                height, so the count is the real page count instead of a marker
                drawn over one long sheet. */}
            <div
              className="stage-pages"
              style={{
                ['--page-width' as string]: `${(dimensions.width - 0.12).toFixed(2)}mm`,
                ['--page-height' as string]: `${dimensions.height}mm`,
                zoom,
              }}
            >
              {Array.from({ length: sheetCount }).map((_, index) => (
                <div
                  className="page-sheet page-sheet--window"
                  key={index}
                  data-page={index + 1}
                  style={{
                    ['--page-width' as string]: `${(dimensions.width - 0.12).toFixed(2)}mm`,
                    ['--page-height' as string]: `${pageHeight}px`,
                    height: `${pageHeight}px`,
                    overflow: 'hidden',
                  }}
                >
                  {sheetMounted(index) ? (
                    <div
                      ref={index === 0 ? contentRef : undefined}
                      className="stage-pages__flow"
                      style={{ transform: `translateY(-${index * pageHeight}px)` }}
                    >
                      <InlineEditProvider enabled={inlineEdit}>
                        <DocumentRenderer data={data} theme={theme} />
                      </InlineEditProvider>
                    </div>
                  ) : null}
                  <span
                    className="page-chip page-chip--sheet"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <PrintDocument data={data} theme={theme} />
      <PdfPreviewDialog
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        data={data}
        theme={theme}
        pages={pages}
        pageHeight={pageHeight}
        pageWidth={pageWidth}
        filename={safeFilename(data.personal.fullName)}
      />
    </>
  )
}

/** Open the browser print dialog for a vector PDF. */
export function triggerVectorPdf() {
  window.dispatchEvent(new Event('cvbuilder:print-pdf'))
}

/** Open the PDF preview dialog (page check, then Save as PDF or Print). */
export function openPdfPreview() {
  window.dispatchEvent(new Event('cvbuilder:pdf-preview'))
}
