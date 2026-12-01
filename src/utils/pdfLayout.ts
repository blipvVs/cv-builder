import type { SectionType, TemplateId } from '@/types/resume'

/**
 * One text line as the importer saw it. PDF lines carry the coordinates the
 * text extractor measured; DOCX/text lines have zeros, which means "no layout
 * information" rather than "top-left of the page".
 */
export interface ParsedLine {
  text: string
  x: number
  y: number
  page: number
  /** Printable width of the page the line sits on; 0 when unknown. */
  pageWidth?: number
}

/** A cell of raw text before row grouping. */
export interface GeometryCell {
  text: string
  x: number
  width: number
  y: number
  page: number
  pageWidth: number
}

export interface ColumnLayout {
  /** Lines left of this x belong to the rail (the narrower column). */
  splitX: number
  pageWidth: number
  railSide: 'left' | 'right'
  /** Rail width as a fraction of the page width. */
  ratio: number
  contactInRail: boolean
}

/**
 * Low-cost description of the source document's layout. Only produced from
 * real PDF coordinates; a DOCX or pasted text never claims to know one.
 */
export interface LayoutHint {
  hasGeometry: boolean
  twoColumn: boolean
  sidebarSide: 'left' | 'right' | null
  sidebarRatio: number | null
  contactInSidebar: boolean
  sectionOrder: SectionType[]
}

export interface TemplateSuggestion {
  /** Applied without asking when confidence clears the threshold. */
  applied: TemplateId | null
  /** Best guess; the review screen highlights it when it has to ask. */
  recommended: TemplateId
  score: number
  confident: boolean
}

const CONTACT_RE = /@|https?:\/\/|www\.|\+\d[\d\s().-]{6,}\d/i

/**
 * Find a document-wide column split from PDF cell coordinates.
 *
 * The split only exists when a wide x gap separates two stacks of lines that
 * both carry real content. A single-column CV's right-aligned dates also sit
 * far to the right, so the rail must hold a meaningful share of the text
 * (15–45%): dates are a few percent and are rejected. Anything doubtful
 * returns null, and the importer then keeps the plain reading order instead of
 * guessing a layout.
 */
export function detectColumns(cells: GeometryCell[]): ColumnLayout | null {
  const valid = cells.filter((cell) => cell.text.trim() && cell.pageWidth > 0)
  if (!valid.length) return null
  const page1 = valid.filter((cell) => cell.page === 1)
  const sample = page1.length >= 8 ? page1 : valid
  const pageWidth = sample[0].pageWidth
  const xs = [...new Set(sample.map((cell) => Math.round(cell.x)))].sort((a, b) => a - b)

  let best: { splitX: number; left: GeometryCell[]; right: GeometryCell[] } | null = null
  for (let index = 0; index < xs.length - 1; index += 1) {
    const gap = xs[index + 1] - xs[index]
    if (gap < pageWidth * 0.15) continue
    const splitX = (xs[index] + xs[index + 1]) / 2
    const left = sample.filter((cell) => cell.x < splitX)
    const right = sample.filter((cell) => cell.x >= splitX)
    if (left.length < 5 || right.length < 5) continue
    if (!best || Math.min(left.length, right.length) > Math.min(best.left.length, best.right.length)) {
      best = { splitX, left, right }
    }
  }
  if (!best) return null

  const characters = (list: GeometryCell[]) =>
    list.reduce((total, cell) => total + cell.text.trim().length, 0)
  const leftChars = characters(best.left)
  const rightChars = characters(best.right)
  const total = leftChars + rightChars
  if (!total) return null

  const railIsLeft = leftChars <= rightChars
  const railChars = railIsLeft ? leftChars : rightChars
  const share = railChars / total
  if (share < 0.15 || share > 0.45) return null
  // Both stacks must have several lines; one date column does not a rail make.
  const railCells = railIsLeft ? best.left : best.right
  if (railCells.length < 6) return null

  const railWidth = railIsLeft ? best.splitX : pageWidth - best.splitX
  return {
    splitX: best.splitX,
    pageWidth,
    railSide: railIsLeft ? 'left' : 'right',
    ratio: railWidth / pageWidth,
    contactInRail: railCells.some((cell) => CONTACT_RE.test(cell.text)),
  }
}

export function layoutHintFrom(
  columns: ColumnLayout | null,
  sectionOrder: SectionType[],
): LayoutHint {
  if (!columns) {
    return {
      hasGeometry: false,
      twoColumn: false,
      sidebarSide: null,
      sidebarRatio: null,
      contactInSidebar: false,
      sectionOrder,
    }
  }
  return {
    hasGeometry: true,
    twoColumn: true,
    sidebarSide: columns.railSide,
    sidebarRatio: Number(columns.ratio.toFixed(3)),
    contactInSidebar: columns.contactInRail,
    sectionOrder,
  }
}

/**
 * Score the detected layout against the eight templates. Only a two-column
 * document with a left rail matches an existing layout strongly enough to be
 * applied silently; everything else asks, with the closest candidate starred.
 */
export function suggestTemplate(hint: LayoutHint): TemplateSuggestion {
  if (hint.twoColumn && hint.sidebarSide === 'left') {
    return { applied: 'sidebar', recommended: 'sidebar', score: 0.95, confident: true }
  }
  if (hint.twoColumn) {
    // The renderer only draws a left rail, so a right rail is close but not a
    // silent match — the person gets the picker with Sidebar preselected.
    return { applied: null, recommended: 'sidebar', score: 0.6, confident: false }
  }
  return { applied: null, recommended: 'executive', score: 0.35, confident: false }
}
