/**
 * Page-count estimate that respects `break-inside: avoid`.
 *
 * The preview used to divide the continuous content height by the page height,
 * which is what the PDF does only when nothing has to move. A work entry that
 * straddles a page boundary is pushed whole to the next page by the print
 * engine, so a document that measures 4.02 pages can print on 5. This walks the
 * unbreakable blocks in document order and adds the distance each one is
 * pushed, which is the part of the browser's pagination that matters here.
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

export function estimatePageCount(
  blocks: readonly UnbreakableBlock[],
  contentHeight: number,
  pageHeight: number,
): number {
  if (!Number.isFinite(pageHeight) || pageHeight <= 0) return 1
  let shift = 0
  let bottom = Math.max(0, contentHeight)

  for (const block of [...blocks].sort((a, b) => a.top - b.top)) {
    if (!Number.isFinite(block.top) || !Number.isFinite(block.height)) continue
    if (block.height <= 0) continue
    // Taller than a page: the browser has to split it anyway, so it cannot be
    // the reason for an extra page.
    if (block.height >= pageHeight - EPSILON) continue

    const baseTop = block.top + shift
    const boundary = (Math.floor(baseTop / pageHeight) + 1) * pageHeight
    if (baseTop < boundary && baseTop + block.height > boundary + EPSILON) {
      shift += boundary - baseTop
    }
    bottom = Math.max(bottom, block.top + shift + block.height)
  }

  return Math.max(1, Math.ceil((bottom - 2) / pageHeight))
}
