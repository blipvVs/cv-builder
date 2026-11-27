import type { PDFDocument, PDFName, PDFRef } from 'pdf-lib'
import type { PageSize } from '@/types/resume'
import { PAGE_DIMENSIONS } from '@/lib/constants'
import { pageHeightPx } from '@/lib/utils'
import { paginationBudget, planPagination } from '@/lib/pagination'

/**
 * PDF export has two paths:
 *
 * 1. `downloadResumePdf` — the primary export. One click saves a file; there is
 *    no print dialog. Each page is a 3× raster of the paper (JPEG, quality
 *    0.95) plus an invisible, selectable text layer (see "text layer" below).
 *    The page count comes from the same paginator that prints the vector
 *    version, so a block is never cut in half by a page break.
 * 2. `printResumePdf` — the vector path, kept as the secondary export. It
 *    prints the dedicated `.print-root` surface through the browser's own
 *    paginator, so every glyph is a real text run: sharper on paper, but it
 *    goes through the browser's print dialog.
 *
 * Both are local: nothing is uploaded, and neither makes a network request.
 */

export interface PdfExportResult {
  pages: number
  textRuns: number
  bytes: number
}

/** The rendered file itself, for a caller that saves it later (or not at all). */
export interface PdfBuildResult extends PdfExportResult {
  data: Uint8Array
}

interface TextRun {
  text: string
  xPx: number
  yPx: number
  fontPx: number
  /** The element's own font stack, so the text layer can measure real widths. */
  family: string
  bold: boolean
  italic: boolean
}

/** 3× of the 96 dpi CSS pixel grid ≈ 288 dpi on paper. */
const RASTER_SCALE = 3
const JPEG_QUALITY = 0.95
const MM_TO_PT = 72 / 25.4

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
  const weight = Number.parseInt(style.fontWeight, 10)
  return {
    fontPx: Number.parseFloat(style.fontSize) || 16,
    family: style.fontFamily || 'sans-serif',
    bold: Number.isFinite(weight) ? weight >= 600 : false,
    italic: style.fontStyle === 'italic' || style.fontStyle === 'oblique',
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
      let line: { text: string; left: number; top: number } | null = null

      const flush = () => {
        if (!line) return
        const raw = line.text.trim()
        if (raw) {
          runs.push({
            text: raw,
            xPx: line.left - rootRect.left,
            yPx: line.top - rootRect.top,
            ...traits,
          })
        }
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
        } else {
          flush()
          line = { text: token, left: rect.left, top: rect.top }
        }
      }
      flush()
    }
    node = walker.nextNode()
  }

  return runs
}

/* ---------------------------------------------------------- text layer ---- */

/**
 * The invisible text layer is a `Type0` font with `Identity-H` encoding, a
 * `ToUnicode` CMap and **no embedded font program**.
 *
 * Why not embed the webfonts the page uses: the document renders with Noto Sans
 * TC (built in) and *falls back to the operating system* for everything that
 * font does not cover — simplified Chinese, kana, Hangul. Those glyphs have no
 * file this code can read, so an embedded-subset approach silently drops them;
 * `陈大文` came out as ` 大文`. A non-embedded CID font is the standard OCR
 * text-layer shape: the viewer substitutes something for display (invisible
 * anyway, `3 Tr`), and every extractor reads the `ToUnicode` map, so Chinese,
 * Japanese, Korean and Latin all extract exactly as written.
 *
 * The cost is that the glyphs are not vector outlines — the page image is what
 * is painted either way in this path.
 */

/** Character → glyph id map plus the tables a `Type0` font needs. */
class GlyphTable {
  private gids = new Map<string, number>()
  private order: Array<[number, string]> = []
  private widths: Array<[number, number]> = []

  /** `null` for characters that cannot be mapped (non-BMP), so callers skip them. */
  id(char: string, width: number): number | null {
    const existing = this.gids.get(char)
    if (existing !== undefined) return existing
    const hex = utf16Hex(char)
    if (!hex) return null
    const gid = this.order.length + 1
    this.gids.set(char, gid)
    this.order.push([gid, hex])
    this.widths.push([gid, width])
    return gid
  }

  toUnicode(): string {
    return buildToUnicode(this.order)
  }

  widthArray(): Array<number | number[]> {
    return this.widths.flatMap(([gid, width]) => [gid, [width]])
  }
}

/**
 * Add the non-embedded text font to the document and return its reference.
 * Everything is written with pdf-lib's low-level context API: a `Type0` font,
 * a `CIDFontType2` descendant that only declares /DW and /W (no font file), and
 * a `ToUnicode` CMap per glyph id.
 */
function addTextFont(
  pdf: PDFDocument,
  glyphs: GlyphTable,
  PDFNameClass: typeof PDFName,
): PDFRef {
  const context = pdf.context
  const toUnicodeRef = context.register(context.flateStream(glyphs.toUnicode()))
  const descriptor = context.obj({
    Type: 'FontDescriptor',
    FontName: 'Helvetica',
    Flags: 4,
    FontBBox: [0, -200, 1000, 900],
    ItalicAngle: 0,
    Ascent: 900,
    Descent: -200,
    CapHeight: 700,
    StemV: 80,
    MissingWidth: 500,
  })
  const descendant = context.obj({
    Type: 'Font',
    Subtype: 'CIDFontType2',
    BaseFont: 'Helvetica',
    CIDSystemInfo: { Registry: 'Adobe', Ordering: 'Identity', Supplement: 0 },
    FontDescriptor: descriptor,
    CIDToGIDMap: 'Identity',
    DW: 1000,
    W: glyphs.widthArray(),
  })
  const font = context.obj({
    Type: 'Font',
    Subtype: 'Type0',
    BaseFont: 'Helvetica',
    Encoding: 'Identity-H',
    DescendantFonts: [descendant],
    ToUnicode: toUnicodeRef,
  })
  const ref = context.register(font)
  // The name is looked up by the content stream as `/F1`.
  void PDFNameClass
  return ref
}

/** Escape a character as UTF-16BE hex, which is what `ToUnicode` expects. */
function utf16Hex(char: string): string | null {
  const point = char.codePointAt(0) ?? 0
  // Non-BMP (emoji, rare symbols) needs a surrogate pair, and pdf.js drops
  // those from the text layer; skipping one decorative glyph beats emitting a
  // mapping that reads back as nothing.
  if (point > 0xffff) return null
  return point.toString(16).padStart(4, '0').toUpperCase()
}

function buildToUnicode(entries: ReadonlyArray<[number, string]>): string {
  const lines = entries.map(([gid, hex]) => `<${gid.toString(16).padStart(4, '0').toUpperCase()}> <${hex}>`)
  const blocks: string[] = []
  for (let index = 0; index < lines.length; index += 100) {
    const block = lines.slice(index, index + 100)
    blocks.push(`${block.length} beginbfchar\n${block.join('\n')}\nendbfchar`)
  }
  return [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    ...blocks,
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n')
}

/* ---------------------------------------------------------------- export -- */

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
  })
}

/**
 * Every CSS rule the page is using, as text.
 *
 * html2canvas clones the document into an iframe and copies `<style>` elements,
 * but a `<link rel="stylesheet">` is cloned as a link and then raced: the
 * renderer only waits for `document.fonts.ready`, not for the sheet to arrive.
 * On a production build (one 500 KB stylesheet) that race was lost every time
 * and the PDF came out with the browser's default styles — no columns, no
 * accent rail, 32px "name". Inlining the parsed rules into the clone removes
 * the race entirely, and also keeps the order the page itself resolved.
 */
function documentCssText(): string {
  const parts: string[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) parts.push(rule.cssText)
    } catch {
      // A cross-origin sheet cannot be read; the page has none of its own.
    }
  }
  return parts.join('\n')
}

function saveBlob(bytes: Uint8Array, filename: string) {
  const name = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/**
 * Save the paper as a PDF in one click.
 *
 * `surface` must be a laid-out, unclipped copy of the document at its real page
 * width — `savePdf.ts` clones the print surface for exactly that reason. From
 * it this measures the same unbreakable blocks the preview measures, asks
 * `planPagination` for the pages, and paints one raster + one text stream per
 * page, so the file's page count is the sheet count on screen.
 */
export async function buildResumePdf(
  surface: HTMLElement,
  pageSize: PageSize,
): Promise<PdfBuildResult> {
  const [{ default: html2canvas }, { PDFDocument, PDFName }] = await Promise.all([
    import('html2canvas-pro'),
    import('pdf-lib'),
  ])

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined)
  }
  await nextPaint()

  const bounds = surface.getBoundingClientRect()
  if (bounds.width <= 0 || bounds.height <= 0) {
    throw new Error('The page is not laid out yet. Try again in a moment.')
  }

  // Pagination is planned from the same DOM measurement the preview uses, so
  // the file has exactly the sheet count and the same `break-inside: avoid`
  // behaviour as the vector print path.
  const doc = surface.querySelector<HTMLElement>('.doc') ?? surface
  const baseTop = doc.getBoundingClientRect().top
  const blocks = Array.from(doc.querySelectorAll<HTMLElement>('.doc-item, .doc-tl-item'))
    .filter((element) => !element.querySelector('.doc-item, .doc-tl-item'))
    .map((element) => {
      const rect = element.getBoundingClientRect()
      return { top: rect.top - baseTop, height: rect.height }
    })
  const docStyle = window.getComputedStyle(doc)
  const verticalPadding =
    (Number.parseFloat(docStyle.paddingTop) || 0) +
    (Number.parseFloat(docStyle.paddingBottom) || 0)
  const pageHeightCss = pageHeightPx(pageSize)
  const plan = planPagination(
    blocks,
    doc.offsetHeight,
    pageHeightCss,
    paginationBudget(pageHeightCss, verticalPadding),
  )
  const pages = plan.pages

  const canvas = await html2canvas(surface, {
    backgroundColor: '#ffffff',
    scale: RASTER_SCALE,
    useCORS: true,
    logging: false,
    width: Math.ceil(bounds.width),
    height: Math.ceil(bounds.height),
    onclone: async (clone) => {
      const css = documentCssText()
      for (const link of Array.from(clone.querySelectorAll('link[rel="stylesheet"]'))) {
        link.remove()
      }
      const style = clone.createElement('style')
      style.textContent = css
      clone.head?.appendChild(style)
      if (clone.fonts?.ready) await clone.fonts.ready.catch(() => undefined)
    },
  })
  if (!canvas.width || !canvas.height) throw new Error('The page could not be rendered.')

  const { widthMm, heightMm } = PAGE_DIMENSIONS[pageSize]
  const widthPt = widthMm * MM_TO_PT
  const heightPt = heightMm * MM_TO_PT
  // CSS px → canvas rows; the clamp keeps a rounding drift from shifting page 2.
  const rowFactor = canvas.height / Math.max(1, doc.offsetHeight)
  const pageRows = Math.max(1, Math.round(pageHeightCss * rowFactor))

  const pdf = await PDFDocument.create()
  pdf.setProducer('cv-builder')
  pdf.setCreator('cv-builder')

  const slice = document.createElement('canvas')
  const context = slice.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable in this browser.')

  for (const { start, end } of plan.slices) {
    const rowStart = Math.max(0, Math.min(canvas.height - 1, Math.round(start * rowFactor)))
    const rowEnd = Math.max(rowStart + 1, Math.min(canvas.height, Math.round(end * rowFactor)))
    const rows = rowEnd - rowStart

    slice.width = canvas.width
    slice.height = rows
    context.clearRect(0, 0, slice.width, slice.height)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, slice.width, slice.height)
    context.drawImage(canvas, 0, rowStart, canvas.width, rows, 0, 0, canvas.width, rows)

    const jpeg = await new Promise<Uint8Array>((resolve, reject) => {
      slice.toBlob(
        (blob) =>
          blob
            ? blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject)
            : reject(new Error('The page could not be encoded.')),
        'image/jpeg',
        JPEG_QUALITY,
      )
    })

    const image = await pdf.embedJpg(jpeg)
    const drawnHeight = Math.min(heightPt, (rows / pageRows) * heightPt)
    const pdfPage = pdf.addPage([widthPt, heightPt])
    pdfPage.drawImage(image, {
      x: 0,
      y: heightPt - drawnHeight,
      width: widthPt,
      height: drawnHeight,
    })
  }

  // Invisible text layer. The raster keeps the exact typography; this layer is
  // what makes the file selectable, searchable and parseable.
  const mmPerPx = widthMm / bounds.width
  const runs = collectTextRuns(surface)
  const glyphs = new GlyphTable()

  const measure = document.createElement('canvas').getContext('2d')
  const measureWidth = (char: string, run: TextRun) => {
    if (!measure) return 500
    const weight = run.bold ? 700 : 400
    const style = run.italic ? 'italic ' : ''
    measure.font = `${style}${weight} ${Math.max(1, Math.round(run.fontPx))}px ${run.family}`
    const width = measure.measureText(char).width
    if (!Number.isFinite(width) || width <= 0) return 500
    return Math.max(1, Math.round((width / run.fontPx) * 1000))
  }

  // One content stream per page, holding every run on that page in reading
  // order. `3 Tr` paints nothing; the ToUnicode map is what a reader extracts.
  const pagesByIndex = pdf.getPages()
  const ops = pagesByIndex.map(() => [] as string[])
  let placed = 0

  for (const run of runs) {
    if (!run.text) continue
    const baselinePx = run.yPx + run.fontPx * 0.8
    let pageIndex = plan.slices.findIndex((entry) => baselinePx < entry.end)
    if (pageIndex < 0) pageIndex = plan.slices.length - 1
    const pageSlice = plan.slices[pageIndex]
    const fromPageTopMm = (baselinePx - pageSlice.start) * mmPerPx
    if (fromPageTopMm <= 0 || fromPageTopMm >= heightMm) continue

    let encoded = ''
    for (const char of run.text) {
      const gid = glyphs.id(char, measureWidth(char, run))
      if (gid === null) continue
      encoded += gid.toString(16).padStart(4, '0')
    }
    if (!encoded) continue

    const sizePt = Math.max(2, run.fontPx * mmPerPx * MM_TO_PT)
    const x = run.xPx * mmPerPx * MM_TO_PT
    const y = heightPt - fromPageTopMm * MM_TO_PT
    ops[pageIndex].push(
      `/F1 ${sizePt.toFixed(2)} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm <${encoded.toUpperCase()}> Tj`,
    )
    placed += 1
  }

  const fontRef = addTextFont(pdf, glyphs, PDFName)
  pagesByIndex.forEach((page, index) => {
    if (ops[index].length === 0) return
    const content = `BT 3 Tr ${ops[index].join(' ')} ET`
    const streamRef = pdf.context.register(pdf.context.flateStream(content))
    page.node.setFontDictionary(PDFName.of('F1'), fontRef)
    page.node.addContentStream(streamRef)
  })

  const bytes = await pdf.save()
  return { pages, textRuns: placed, bytes: bytes.length, data: bytes }
}

/**
 * `buildResumePdf` plus the old one-click download. Kept for callers that still
 * save immediately; the PDF preview dialog uses the builder and hands the bytes
 * to a real `<a download>` link, which Safari does not block as a download that
 * fired outside a user gesture.
 */
export async function downloadResumePdf(
  surface: HTMLElement,
  pageSize: PageSize,
  filename: string,
): Promise<PdfExportResult> {
  const built = await buildResumePdf(surface, pageSize)
  saveBlob(built.data, filename)
  return { pages: built.pages, textRuns: built.textRuns, bytes: built.bytes }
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
