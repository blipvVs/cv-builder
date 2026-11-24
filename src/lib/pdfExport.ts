import type { PageSize } from '@/types/resume'
import { PAGE_DIMENSIONS } from '@/lib/constants'

/**
 * PDF export has two paths:
 *
 * 1. `printResumePdf` — the primary export. It prints the dedicated
 *    `.print-root` surface (see `PrintDocument`) through the browser's own
 *    paginator, so every glyph is a real vector text run: selectable in any
 *    viewer and readable by an ATS. The browser shows its print dialog, where
 *    "Save as PDF" produces the file.
 * 2. `downloadResumePdf` — the fallback. A pixel-accurate raster page plus an
 *    invisible text layer, saved directly with no dialog. Kept for browsers
 *    or workflows where the print dialog is unavailable.
 */

export interface PdfExportResult {
  pages: number
  textRuns: number
  replacedRuns: number
}

interface TextRun {
  text: string
  xPx: number
  yPx: number
  fontPx: number
  bold: boolean
  italic: boolean
  serif: boolean
  mono: boolean
  replaced: boolean
}

const UNSUPPORTED_STANDARD_FONT = /[^\x20-\x7E\u00A0-\u00FF\u2010-\u2027\u20AC]/g

function shouldSkip(node: Node, root: HTMLElement): boolean {
  const element = node.parentElement
  if (!element) return true
  const hidden = element.closest(
    '[aria-hidden="true"], .doc-drag-handle, .page-break, .page-gutter, .page-overflow, script, style, noscript',
  )
  if (hidden && hidden !== root && root.contains(hidden)) return true
  const style = window.getComputedStyle(element)
  return style.display === 'none' || style.visibility === 'hidden'
}

function fontTraits(element: HTMLElement) {
  const style = window.getComputedStyle(element)
  const family = style.fontFamily.toLowerCase()
  const weight = Number.parseInt(style.fontWeight, 10)
  return {
    fontPx: Number.parseFloat(style.fontSize) || 16,
    bold: Number.isFinite(weight) ? weight >= 600 : false,
    italic: style.fontStyle === 'italic' || style.fontStyle === 'oblique',
    serif: /(merriweather|lora|georgia|times|serif)/.test(family) && !/sans/.test(family),
    mono: /(mono|consolas|courier|menlo)/.test(family),
  }
}

/**
 * Walk the rendered document and recover word-level geometry. Word ranges are
 * cheaper and more stable than per-character ranges, and grouping by `top`
 * reconstructs visual lines without relying on the DOM structure.
 */
function collectTextRuns(root: HTMLElement): TextRun[] {
  const rootRect = root.getBoundingClientRect()
  if (rootRect.width <= 0 || rootRect.height <= 0) return []

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT
      return shouldSkip(node, root) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    },
  })

  const runs: TextRun[] = []
  let node = walker.nextNode()

  while (node) {
    const textNode = node as Text
    const parent = textNode.parentElement
    if (parent) {
      const traits = fontTraits(parent)
      const tokens = (textNode.nodeValue ?? '').split(/\s+/).filter(Boolean)
      const source = textNode.nodeValue ?? ''
      let cursor = 0
      let line: { text: string; left: number; top: number; right: number } | null = null

      const flush = () => {
        if (!line) return
        const raw = line.text.trim()
        if (!raw) {
          line = null
          return
        }
        const replaced = UNSUPPORTED_STANDARD_FONT.test(raw)
        UNSUPPORTED_STANDARD_FONT.lastIndex = 0
        runs.push({
          text: raw.replace(UNSUPPORTED_STANDARD_FONT, ' ').replace(/\s+/g, ' ').trim(),
          xPx: line.left - rootRect.left,
          yPx: line.top - rootRect.top,
          fontPx: traits.fontPx,
          bold: traits.bold,
          italic: traits.italic,
          serif: traits.serif,
          mono: traits.mono,
          replaced,
        })
        line = null
      }

      for (const token of tokens) {
        const start = source.indexOf(token, cursor)
        if (start < 0) continue
        cursor = start + token.length
        const range = document.createRange()
        range.setStart(textNode, start)
        range.setEnd(textNode, start + token.length)
        const rect = range.getClientRects()[0]
        if (!rect || rect.width <= 0) continue

        if (line && Math.abs(rect.top - line.top) <= Math.max(2, traits.fontPx * 0.3)) {
          line.text += ` ${token}`
          line.right = Math.max(line.right, rect.right)
        } else {
          flush()
          line = { text: token, left: rect.left, top: rect.top, right: rect.right }
        }
      }
      flush()
    }
    node = walker.nextNode()
  }

  return runs
}

function standardFont(traits: Pick<TextRun, 'serif' | 'mono' | 'bold' | 'italic'>) {
  const family = traits.mono ? 'courier' : traits.serif ? 'times' : 'helvetica'
  const style = traits.bold
    ? traits.italic
      ? 'bolditalic'
      : 'bold'
    : traits.italic
      ? 'italic'
      : 'normal'
  return { family, style }
}

export async function downloadResumePdf(
  element: HTMLElement,
  pageSize: PageSize,
  filename: string,
): Promise<PdfExportResult> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ])

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined)
  }
  await new Promise((resolve) => window.setTimeout(resolve, 90))

  const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 2))
  const canvas = await html2canvas(element, {
    backgroundColor: '#ffffff',
    scale,
    useCORS: true,
    logging: false,
  })

  const dimensions = PAGE_DIMENSIONS[pageSize]
  const pageWidthMm = dimensions.widthMm
  const pageHeightMm = dimensions.heightMm
  const pageHeight = Math.max(1, Math.round((canvas.width / pageWidthMm) * pageHeightMm))
  const totalPages = Math.max(1, Math.ceil((canvas.height - 2) / pageHeight))

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: pageSize === 'A4' ? 'a4' : 'letter',
    compress: true,
  })

  for (let page = 0; page < totalPages; page += 1) {
    const sourceY = page * pageHeight
    const sliceHeight = Math.min(pageHeight, canvas.height - sourceY)
    if (sliceHeight <= 0) break

    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = sliceHeight
    const context = slice.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable in this browser.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, slice.width, slice.height)
    context.drawImage(
      canvas,
      0,
      sourceY,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight,
    )

    if (page > 0) pdf.addPage()
    const image = slice.toDataURL('image/jpeg', 0.95)
    const sliceHeightMm = (sliceHeight / canvas.width) * pageWidthMm
    pdf.addImage(image, 'JPEG', 0, 0, pageWidthMm, sliceHeightMm, undefined, 'FAST')
  }

  // Invisible text layer. The canvas keeps the exact typography; the text
  // layer makes the document searchable and parseable.
  const bounds = element.getBoundingClientRect()
  const mmPerPx = bounds.width > 0 ? pageWidthMm / bounds.width : 0.264583
  const runs = mmPerPx > 0 ? collectTextRuns(element) : []
  let placed = 0
  let replacedRuns = 0
  let currentPage = -1
  let currentFont = ''

  for (const run of runs) {
    if (!run.text) continue
    if (run.replaced) replacedRuns += 1

    const yMm = (run.yPx + run.fontPx * 0.8) * mmPerPx
    const pageIndex = Math.max(0, Math.min(totalPages - 1, Math.floor(yMm / pageHeightMm)))
    const localYm = yMm - pageIndex * pageHeightMm
    const xMm = run.xPx * mmPerPx
    if (xMm < 0 || xMm >= pageWidthMm || localYm <= 0 || localYm >= pageHeightMm) continue

    if (pageIndex !== currentPage) {
      pdf.setPage(pageIndex + 1)
      currentPage = pageIndex
      currentFont = ''
    }

    const { family, style } = standardFont(run)
    const fontKey = `${family}:${style}`
    if (fontKey !== currentFont) {
      pdf.setFont(family, style)
      currentFont = fontKey
    }

    const fontSizePt = Math.max(2, run.fontPx * 0.75)
    pdf.setFontSize(fontSizePt)
    pdf.text(run.text, xMm, localYm, {
      baseline: 'alphabetic',
      renderingMode: 'invisible',
    })
    placed += 1
  }

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
  return { pages: totalPages, textRuns: placed, replacedRuns }
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
  })
}

/**
 * Print the dedicated `.print-root` surface in the current document. This is
 * the vector path: `@media print` hides the app, the browser paginates the
 * document with its real fonts and CSS break rules, and every glyph is text.
 *
 * Using the live surface (instead of a detached popup copy) means the printed
 * document is always the one on screen — no style or image wiring to lose —
 * and the same surface is what `page.pdf()` renders in tests.
 */
export async function printResumePdf(filename: string): Promise<void> {
  const root = document.querySelector<HTMLElement>('.print-root')
  if (!root) throw new Error('The print view is not ready yet. Try again in a moment.')

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined)
  }

  await Promise.all(
    Array.from(root.querySelectorAll('img')).map((image) =>
      image.decode().catch(() => undefined),
    ),
  )
  await nextPaint()

  const printable = filename.replace(/\.pdf$/i, '')
  const previousTitle = document.title
  document.title = printable
  const restore = () => {
    document.title = previousTitle
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)

  try {
    window.print()
  } finally {
    restore()
  }
}
