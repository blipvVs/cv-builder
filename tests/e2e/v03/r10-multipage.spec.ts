import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import {
  importFixture,
  openEditor,
  PAGE_CAP,
  pendingV03,
  previewPageCount,
  previewPageLimit,
  printPdf,
  resumeFixture,
} from './helpers'

/**
 * Requirement 10 — a CV may run to three pages.
 *
 * Multi-page means three things, and all three are asserted:
 *   1. the preview really paginates (one `.page-sheet` per page, not one sheet
 *      with markers), so the page count is not a guess;
 *   2. the printed PDF has the same number of pages;
 *   3. nothing is clipped at the break — the first and the last entry both
 *      appear in the PDF text.
 */

test.describe('requirement 10 — multi-page CVs up to three pages', () => {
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
    console.log(`[v03] #10 preview=${pages} pdf=${pdf.pages} limit=${await previewPageLimit(page)}`)
    expect(pdf.pages, `preview said ${pages}, print produced ${pdf.pages}`).toBe(pages)
    expect(pages, 'the agreed budget is three pages').toBeLessThanOrEqual(PAGE_CAP)
    expect(await previewPageLimit(page)).toBe(PAGE_CAP)

    // Not clipped at the break: the first and the last entry survive.
    expect(pdf.text).toContain('Role 1 · Long Form Candidate')
    expect(pdf.text).toContain(`Role ${12} · Long Form Candidate`)
  })

  test('the page budget is announced, not enforced silently', async ({ page }) => {
    pendingV03('#10')
    await importFixture(
      page,
      resumeFixture({ fullName: 'Budget Candidate', experience: 12 }),
    )
    await expect(page.locator('.pages-label')).toContainText(`/ ${PAGE_CAP} pages`)
  })
})
