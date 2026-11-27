import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import { inspectPdf } from '../../support/pdf-text'
import { savePdfFromPreview } from '../../support/pdf-preview'
import {
  importFixture,
  openEditor,
  pendingV03,
  previewPageCount,
  printPdf,
  resumeFixture,
} from './helpers'

/**
 * Requirement 10 — a CV may run past one page.
 *
 * v0.4.3 removed the page budget. Multi-page means four things, and all four
 * are asserted:
 *   1. the preview really paginates (one `.page-sheet` per page, not one sheet
 *      with markers), so the page count is not a guess;
 *   2. the printed PDF has the same number of pages;
 *   3. nothing is clipped at the break — the first and the last entry both
 *      appear in the PDF text;
 *   4. the over-one-page warning is shown, but saving is still allowed: the
 *      dialog's own `<a download>` produces the same page count.
 */

test.describe('requirement 10 — multi-page CVs without a page cap', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'page.pdf() is Chromium-only')

  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000)
    await stubSignedInSession(page)
    await openEditor(page)
  })

  test('a long CV paginates in the preview and prints the same number of pages', async ({
    page,
  }, testInfo) => {
    pendingV03('#10')
    await importFixture(
      page,
      resumeFixture({ fullName: 'Long Form Candidate', experience: 12, headline: 'Staff Engineer' }),
    )

    const pages = await previewPageCount(page)
    expect(pages, 'the long fixture should need more than one page').toBeGreaterThan(1)
    // True pagination on screen: one sheet per page.
    await expect(page.locator('.stage .page-sheet')).toHaveCount(pages)

    const pdf = await printPdf(page, testInfo, 'multi-page.pdf')
    console.log(`[v03] #10 preview=${pages} pdf=${pdf.pages}`)
    expect(pdf.pages, `preview said ${pages}, print produced ${pdf.pages}`).toBe(pages)

    // Not clipped at the break: the first and the last entry survive.
    expect(pdf.text).toContain('Role 1 · Long Form Candidate')
    expect(pdf.text).toContain(`Role ${12} · Long Form Candidate`)
  })

  test('past one page the warning shows, but the PDF still saves every page', async ({
    page,
  }, testInfo) => {
    pendingV03('#10')
    await importFixture(
      page,
      resumeFixture({ fullName: 'Budget Candidate', experience: 12 }),
    )

    const pages = await previewPageCount(page)
    expect(pages, 'the 12-entry fixture should need more than one page').toBeGreaterThan(1)

    // The warning is a notice, not a gate: it appears and editing/exporting
    // stays possible. It must never come back as a hard cap.
    const warning = page.locator('.page-warning')
    await expect(warning).toBeVisible()
    await expect(warning.getByRole('button', { name: /Shrink to fit|縮小至符合/ })).toBeVisible()
    await expect(page.locator('.pages-label')).not.toContainText('/')

    const { file } = await savePdfFromPreview(page, testInfo, 'multi-page-save')
    const saved = await inspectPdf(file)
    expect(saved.pages, `dialog saved ${saved.pages} pages, preview said ${pages}`).toBe(pages)
    expect(saved.text).toContain('Role 1 · Budget Candidate')
    expect(saved.text).toContain('Role 12 · Budget Candidate')
  })
})
