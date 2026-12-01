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
  /**
   * Measured width of the line. PDF lines carry the extent their cells cover,
   * so a later pass can rebuild the occupied columns without the raw cells.
   * Zero or missing means "no geometry" (DOCX/text).
   */
  width?: number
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
 * Split positions where the page has a vertical band that no cell crosses.
 *
 * The old detector compared neighbouring text starts and needed a 15% gap,
 * which never appears in a rail built from skill chips (starts at 19/22/27/45…)
 * even though the rail and the body are separated by a real gutter. Measuring
 * the occupied [x, x+width] intervals finds that gutter directly.
 */
function bandSplits(sample: GeometryCell[], pageWidth: number): number[] {
  const bins = new Uint8Array(Math.ceil(pageWidth) + 2)
  for (const cell of sample) {
    const start = Math.max(0, Math.floor(cell.x))
    const end = Math.min(bins.length, Math.ceil(cell.x + cell.width))
    for (let x = start; x < end; x += 1) bins[x] = 1
  }

  const splits: number[] = []
  let start = -1
  for (let x = 0; x <= bins.length; x += 1) {
    const occupied = x < bins.length && bins[x] === 1
    if (!occupied) {
      if (start < 0) start = x
      continue
    }
    if (start < 0) continue
    const width = x - start
    const centre = start + width / 2
    const wideEnough = width >= pageWidth * 0.03
    const insidePage = centre >= pageWidth * 0.25 && centre <= pageWidth * 0.75
    if (wideEnough && insidePage) splits.push(centre)
    start = -1
  }
  return splits
}

/** Split positions from gaps between text starts; used when no widths exist. */
function gapSplits(sample: GeometryCell[], pageWidth: number): number[] {
  const xs = [...new Set(sample.map((cell) => Math.round(cell.x)))].sort((a, b) => a - b)
  const splits: number[] = []
  for (let index = 0; index < xs.length - 1; index += 1) {
    if (xs[index + 1] - xs[index] < pageWidth * 0.15) continue
    splits.push((xs[index] + xs[index + 1]) / 2)
  }
  return splits
}

function columnAt(
  sample: GeometryCell[],
  splitX: number,
  pageWidth: number,
): ColumnLayout | null {
  const left = sample.filter((cell) => cell.x < splitX)
  const right = sample.filter((cell) => cell.x >= splitX)
  if (left.length < 5 || right.length < 5) return null

  const characters = (list: GeometryCell[]) =>
    list.reduce((total, cell) => total + cell.text.trim().length, 0)
  const leftChars = characters(left)
  const rightChars = characters(right)
  const total = leftChars + rightChars
  if (!total) return null

  const railIsLeft = leftChars <= rightChars
  const railChars = railIsLeft ? leftChars : rightChars
  const share = railChars / total
  if (share < 0.15 || share > 0.45) return null
  // Both stacks must have several lines; one date column does not a rail make.
  const railCells = railIsLeft ? left : right
  if (railCells.length < 6) return null

  const railWidth = railIsLeft ? splitX : pageWidth - splitX
  if (railWidth / pageWidth > 0.45) return null

  return {
    splitX,
    pageWidth,
    railSide: railIsLeft ? 'left' : 'right',
    ratio: railWidth / pageWidth,
    contactInRail: railCells.some((cell) => CONTACT_RE.test(cell.text)),
  }
}

/**
 * Find a document-wide column split from PDF cell coordinates.
 *
 * A split only exists when a vertical band free of text separates two stacks
 * that both carry real content. A single-column CV's right-aligned dates also
 * sit far to the right, so the rail must hold a meaningful share of the text
 * (15–45%) and be at most 45% of the page wide: dates are a few percent and
 * are rejected. Anything doubtful returns null, and the importer then keeps
 * the plain reading order instead of guessing a layout.
 */
export function detectColumns(cells: GeometryCell[]): ColumnLayout | null {
  const valid = cells.filter((cell) => cell.text.trim() && cell.pageWidth > 0)
  if (!valid.length) return null
  const page1 = valid.filter((cell) => cell.page === 1)
  const sample = page1.length >= 8 ? page1 : valid
  const pageWidth = sample[0].pageWidth

  const measured = sample.filter((cell) => cell.width > 0).length
  const splits =
    measured >= Math.max(6, sample.length * 0.6)
      ? bandSplits(sample, pageWidth)
      : gapSplits(sample, pageWidth)

  let best: ColumnLayout | null = null
  let bestBalance = -Infinity
  for (const splitX of splits) {
    const layout = columnAt(sample, splitX, pageWidth)
    if (!layout) continue
    const left = sample.filter((cell) => cell.x < splitX).length
    const right = sample.length - left
    const balance = Math.min(left, right)
    if (balance > bestBalance) {
      best = layout
      bestBalance = balance
    }
  }
  return best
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
