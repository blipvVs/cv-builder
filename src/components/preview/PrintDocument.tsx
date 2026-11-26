import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { DocumentRenderer } from '@/components/templates/DocumentRenderer'
import { PAGE_DIMENSIONS } from '@/lib/constants'
import type { ResumeData, ThemeConfig } from '@/types/resume'

/**
 * The print surface. It is mounted next to the app (not inside `.app-shell`) so
 * the browser's print pipeline can lay the document out on its own pages:
 * `@media print` hides the whole app and shows only this copy.
 *
 * Why a real DOM copy instead of the old popup: the browser paginates this
 * flow with the same fonts, styles and break rules the user sees, so every
 * glyph stays vector and selectable — and we can test it with `page.pdf()`.
 *
 * The `print-active` class on `<body>` is what collapses the app in print
 * media. It is a class rather than `body:has(.print-root)` on purpose: an
 * engine without `:has()` support drops the whole selector list, which used to
 * print the app *and* this copy side by side.
 *
 * Page geometry comes from `#cvbuilder-page-style`, injected by `PreviewPane`
 * (`@page { size; margin }`). This component does not render it; without that
 * style tag the browser falls back to its default paper size.
 */
export function PrintDocument({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const dimensions = PAGE_DIMENSIONS[theme.pageSize]

  useEffect(() => {
    document.body.classList.add('print-active')
    return () => document.body.classList.remove('print-active')
  }, [])

  return createPortal(
    <div className="print-root" aria-hidden="true" data-print-root={theme.template}>
      <div
        className="page-sheet"
        style={{
          ['--page-width' as string]: `${(dimensions.width - 0.12).toFixed(2)}mm`,
          ['--page-height' as string]: `${dimensions.height}mm`,
        }}
      >
        <DocumentRenderer data={data} theme={theme} />
      </div>
    </div>,
    document.body,
  )
}
