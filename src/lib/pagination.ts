/**
 * Pagination that respects `break-inside: avoid`.
 *
 * Dividing the continuous content height by the page height is what the print
 * engine does only when nothing has to move. A work entry that straddles a page
 * boundary is pushed whole to the next page, so a document that measures 4.02
 * pages can print on 5. This walks the unbreakable blocks in document order,
 * pushes each one that would be cut, and returns the page count together with
 * the slices — the preview reads the count, the one-click PDF export paints the
 * slices, so the two cannot disagree.
 *
 * It stays pure so the arithmetic can be pinned without a browser.
 */
export interface UnbreakableBlock {
  /** Distance from the top of the document flow, in CSS px, unzoomed. */
  top: number
  /** Rendered height, in CSS px, unzoomed. */
  height: number
}

const EPSILON = 0.5

/** One page of the flow: `start` is where the page begins, `end` is the last
 *  row it shows. `end - start` is never more than the page height. */
export interface PageSlice {
  start: number
  end: number
}

export interface PaginationPlan {
  pages: number
  slices: PageSlice[]
}

/** What the print engine really gets out of one page: the document's own
 *  vertical padding only applies once, but the engine also wastes slack at
 *  every break, so the estimate uses a slightly smaller budget. */
export function paginationBudget(pageHeight: number, verticalPadding: number): number {
  return Math.max(pageHeight - verticalPadding, pageHeight / 2)
}

/**
 * The page count and the slices a renderer has to draw. The preview shows the
 * count as its page label; the one-click PDF export paints the slices.
 *
 * A block that would be cut by a page break is moved to the next page, which
 * leaves white space at the bottom of the previous one — exactly what the
 * browser's print paginator does with `break-inside: avoid`.
 */
export function planPagination(
  blocks: readonly UnbreakableBlock[],
  contentHeight: number,
  pageHeight: number,
  budget: number = pageHeight,
): PaginationPlan {
  const height = Math.max(1, contentHeight)
  if (!Number.isFinite(pageHeight) || pageHeight <= 0 || height <= pageHeight + EPSILON) {
    return { pages: 1, slices: [{ start: 0, end: height }] }
  }
  const limit = Math.min(budget, pageHeight)
  const unbreakable = [...blocks]
    .filter((block) => Number.isFinite(block.top) && Number.isFinite(block.height))
    .filter((block) => block.height > 0 && block.height < pageHeight - EPSILON)
    .sort((a, b) => a.top - b.top)

  const slices: PageSlice[] = []
  let start = 0
  // More pages than this means the measurement is broken, not that the CV is
  // 500 pages long.
  for (let guard = 0; guard < 500; guard += 1) {
    const naturalEnd = start + limit
    const cut = unbreakable.find(
      (block) =>
        block.top > start + EPSILON &&
        block.top < naturalEnd - EPSILON &&
        block.top + block.height > naturalEnd + EPSILON,
    )
    const end = Math.min(cut ? cut.top : naturalEnd, height)
    slices.push({ start, end })
    if (end >= height - EPSILON) break
    start = end
  }
  return { pages: Math.max(1, slices.length), slices }
}
