import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import { closePdfPreview, openPdfPreview, previewSheetCount } from '../../support/pdf-preview'
import {
  importFixture,
  openEditor,
  pendingV03,
  previewPageCount,
  previewPageLabel,
  printPdf,
  resumeFixture,
} from './helpers'

/**
 * Requirement 9 — one page on screen prints as one page.
 *
 * The bug the owner saw: the preview said 1/1 and the print dialog produced a
 * second, blank sheet. "Looks right" cannot catch that, so the assertion is the
 * page count of the real print output (`page.pdf()`), compared with the number
 * the preview announces.
 *
 * v0.4.3 removed the page budget: the label is `1 page`, with no denominator,
 * and the PDF dialog draws the same pages the print pipeline outputs.
 *
 * Chromium only: `page.pdf()` is the only way to read the browser's own
 * pagination, and it exists in one engine.
 */

test.describe('requirement 9 — preview pages equal printed pages', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'page.pdf() is Chromium-only')
  test.beforeEach(async ({ page }) => {
    test.setTimeout(180_000)
    await stubSignedInSession(page)
    await openEditor(page)
  })

  test('a one-page CV prints exactly one page', async ({ page }, testInfo) => {
    pendingV03('#9')
    await importFixture(
      page,
      resumeFixture({ fullName: 'One Page Candidate', experience: 1, headline: 'QA Lead' }),
    )

    const preview = await previewPageCount(page)
    expect(preview, 'the short CV should fit one page').toBe(1)
    await expect(page.locator('.page-warning')).toBeHidden()

    // No budget is announced any more: `1 page`, never `1 / 3`.
    expect(await previewPageLabel(page)).not.toContain('/')

    await openPdfPreview(page)
    const dialogPages = await previewSheetCount(page)
    expect(dialogPages, 'the dialog draws one sheet per page').toBe(preview)
    await closePdfPreview(page)

    const pdf = await printPdf(page, testInfo, 'one-page.pdf')
    console.log(`[v03] #9 preview=${preview} dialog=${dialogPages} pdf=${pdf.pages}`)
    expect(pdf.pages, `preview said ${preview}, print produced ${pdf.pages} pages`).toBe(preview)
    expect(pdf.text).toContain('One Page Candidate')
  })

  test('the vector print path is still reachable beside the direct download', async ({ page }) => {
    pendingV03('#9')
    // The print dialog is no longer the only export: v0.4.1 adds a direct
    // "Download PDF", and this test now guards that print stayed available.
    await expect(page.getByRole('button', { name: /PDF export options/ })).toHaveCount(0)
    await expect(page.getByTestId('download-pdf')).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Print \/ Save as PDF|Print or save a vector PDF/ }).first(),
    ).toBeVisible()
  })
})
