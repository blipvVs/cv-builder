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
 */
export function PrintDocument({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const dimensions = PAGE_DIMENSIONS[theme.pageSize]

  return createPortal(
    <div className="print-root" aria-hidden="true" data-print-root={theme.template}>
      <div
        className="page-sheet"
        style={{
          ['--page-width' as string]: `${dimensions.width}mm`,
          ['--page-height' as string]: `${dimensions.height}mm`,
        }}
      >
        <DocumentRenderer data={data} theme={theme} />
      </div>
    </div>,
    document.body,
  )
}
