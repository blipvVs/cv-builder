import { readFile } from 'node:fs/promises'

/**
 * Inspect a PDF the way an ATS does: pull the text layer, count pages, and look
 * at the drawing operators to tell a real vector document from a raster page
 * with a hidden text layer glued on top.
 *
 * `pdfjs-dist` is already a product dependency, so this runs in CI without
 * poppler (`pdftotext`) — the same content streams either tool reads.
 */

interface TextItem {
  str?: string
  hasEOL?: boolean
}

interface PdfPage {
  getTextContent(): Promise<{ items: TextItem[] }>
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>
  getViewport(options: { scale: number }): { width: number; height: number }
}

interface PdfDocument {
  numPages: number
  getPage(page: number): Promise<PdfPage>
  destroy(): Promise<void>
}

interface PdfjsModule {
  getDocument(options: Record<string, unknown>): { promise: Promise<PdfDocument> }
  OPS: Record<string, number>
}

export interface PdfInspection {
  pages: number
  /** All pages, items joined with single spaces and collapses. */
  text: string
  perPage: string[]
  /** Image-paint operators: a full-page raster export has one per page. */
  imagePaints: number
  /** Text drawn in render mode 3 (invisible) — the old raster text layer. */
  invisibleTextOps: number
  /** Visible glyph runs. Zero here means no selectable text at all. */
  textShowOps: number
  /** Page box in points (1 pt = 1/72 in), for asserting A4 vs Letter. */
  sizes: Array<{ width: number; height: number }>
}

export async function inspectPdf(path: string): Promise<PdfInspection> {
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfjsModule
  const data = new Uint8Array(await readFile(path))
  const doc = await pdfjs.getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise

  const imageOps = new Set(
    [
      'paintImageXObject',
      'paintImageMaskXObject',
      'paintInlineImageXObject',
      'paintImageXObjectRepeat',
      'paintImageMaskXObjectRepeat',
    ]
      .map((name) => pdfjs.OPS[name])
      .filter((value): value is number => typeof value === 'number'),
  )
  const { setTextRenderingMode, showText, showSpacedText } = pdfjs.OPS

  const perPage: string[] = []
  const sizes: Array<{ width: number; height: number }> = []
  let imagePaints = 0
  let invisibleTextOps = 0
  let textShowOps = 0

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    sizes.push({ width: viewport.width, height: viewport.height })
    const content = await page.getTextContent()
    const parts: string[] = []
    for (const item of content.items) {
      const value = item.str ?? ''
      if (value) parts.push(value)
      if (item.hasEOL) parts.push('\n')
    }
    perPage.push(parts.join(' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim())

    const ops = await page.getOperatorList()
    for (let index = 0; index < ops.fnArray.length; index += 1) {
      const fn = ops.fnArray[index]
      if (imageOps.has(fn)) imagePaints += 1
      if (fn === showText || fn === showSpacedText) textShowOps += 1
      if (fn === setTextRenderingMode && ops.argsArray[index]?.[0] === 3) invisibleTextOps += 1
    }
  }

  await doc.destroy()

  return {
    pages: doc.numPages,
    text: perPage.join('\n').replace(/[ \t]+/g, ' ').trim(),
    perPage,
    imagePaints,
    invisibleTextOps,
    textShowOps,
    sizes,
  }
}
