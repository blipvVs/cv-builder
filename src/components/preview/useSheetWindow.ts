import { useEffect, useState } from 'react'

/** Sheets drawn beyond the visible area, so scrolling does not show blanks. */
const OVERSCAN = 2

/**
 * Which page sheets are worth drawing right now.
 *
 * Every sheet holds a complete copy of the document (`DocumentRenderer`) that is
 * shifted up by one page height and clipped, so the number of sheets is the one
 * thing that can take the tab down: a large import measures hundreds of pages,
 * and mounting a full DOM per page crashed the renderer. The sheet boxes
 * themselves are cheap, so every page keeps its box and its number; only the
 * copies near the visible area carry the document. Scrolling brings the next
 * ones in, and the export never reads this — the PDF still holds every page.
 *
 * Returns the inclusive index range to mount, plus the index of the sheet that
 * holds keyboard focus (or -1). Page 0 is always mounted because it is the node
 * the preview measures the document with.
 *
 * The focused sheet must stay mounted: removing a sheet with an uncommitted
 * inline edit does not fire `blur`, so the edit never reaches the store and the
 * typed text is gone when the sheet comes back. Keeping that one sheet alive
 * costs one copy of the document and leaves every other sheet lazy.
 */
export function useSheetWindow(
  node: HTMLElement | null,
  count: number,
): [number, number, number] {
  const [range, setRange] = useState<[number, number]>([0, OVERSCAN])
  const [focused, setFocused] = useState(-1)

  useEffect(() => {
    if (!node || count <= 0) return
    let frame = 0

    /** The sheet the caret sits in, as an index, or -1 when focus is elsewhere. */
    const focusedIndex = () => {
      const active = document.activeElement
      if (!active || active === node || !node.contains(active)) return -1
      const sheet = active.closest<HTMLElement>('[data-page]')
      if (!sheet || !node.contains(sheet)) return -1
      const index = Number(sheet.dataset.page) - 1
      return Number.isInteger(index) && index >= 0 && index < count ? index : -1
    }

    const update = () => {
      frame = 0
      const stride = node.scrollHeight / count
      if (!Number.isFinite(stride) || stride <= 0) return
      const visibleTop = node.scrollTop
      const visibleBottom = visibleTop + node.clientHeight
      const first = Math.max(0, Math.floor(visibleTop / stride) - OVERSCAN)
      const last = Math.min(count - 1, Math.ceil(visibleBottom / stride) + OVERSCAN)
      setRange((current) =>
        current[0] === first && current[1] === last ? current : [first, last],
      )
      setFocused((current) => {
        const next = focusedIndex()
        return current === next ? current : next
      })
    }

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    update()
    node.addEventListener('scroll', schedule, { passive: true })
    // Typing into a sheet and then leaving it (or tabbing to another sheet) moves
    // the sheet that has to stay alive; focusout fires before focusin lands, so
    // both re-run the check a frame later.
    node.addEventListener('focusin', schedule)
    node.addEventListener('focusout', schedule)
    const observer = new ResizeObserver(schedule)
    observer.observe(node)
    // Fonts and images land after the first paint and change nothing about the
    // box sizes, but the container can settle a frame later; one deferred pass
    // keeps the window honest without watching every mutation.
    const settle = window.setTimeout(update, 120)

    return () => {
      node.removeEventListener('scroll', schedule)
      node.removeEventListener('focusin', schedule)
      node.removeEventListener('focusout', schedule)
      observer.disconnect()
      window.clearTimeout(settle)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [node, count])

  const last = Math.max(0, count - 1)
  return [
    Math.min(range[0], last),
    Math.min(range[1], last),
    focused >= 0 && focused <= last ? focused : -1,
  ]
}
