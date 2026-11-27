import { expect, test } from '@playwright/test'
import { PDF_PAGES, openPdfPreview, previewSheetCount } from '../../support/pdf-preview'
import { importFixture, previewPageCount, resumeFixture } from '../v03/helpers'
import { openGuestEditor } from './helpers'

/**
 * v0.4.3 — a long CV keeps every page, and only the sheets near the reader are
 * drawn.
 *
 * Every sheet holds a complete copy of the document (`DocumentRenderer`),
 * shifted up and clipped, so mounting one per page crashed the renderer on a
 * 5 MB import. The fix keeps the box, the number and the place in the PDF for
 * every page and mounts the document only near the visible area. These tests
 * pin the two things that could go wrong with that: a page that never fills in
 * when scrolled to, and an edit that disappears when its sheet is recycled.
 */

const LONG = resumeFixture({
  fullName: 'Long Career Candidate',
  experience: 40,
  headline: 'Principal Engineer',
})

const STAGE_SCROLL = '.stage-scroll'

/** Sheet boxes: one per page, drawn or not. */
function sheetBoxes(page: import('@playwright/test').Page) {
  return page.locator('.stage-pages .page-sheet')
}

/** Sheets that currently carry the document. */
function mountedSheets(page: import('@playwright/test').Page) {
  return page.locator('.stage-pages .page-sheet .stage-pages__flow')
}

async function scrollStageTo(page: import('@playwright/test').Page, top: number) {
  await page.locator(STAGE_SCROLL).evaluate((node, value) => {
    node.scrollTop = value
  }, top)
}

async function pageOffsetTop(page: import('@playwright/test').Page, index: number) {
  return sheetBoxes(page)
    .nth(index)
    .evaluate((node) => (node as HTMLElement).offsetTop)
}

test.describe('v0.4.3 — long CV sheets', () => {
  test('every page keeps its box, later pages fill in on scroll, and the dialog draws them all', async ({
    page,
  }, testInfo) => {
    test.setTimeout(300_000)
    await openGuestEditor(page)
    await importFixture(page, LONG)

    const pages = await previewPageCount(page)
    expect(pages, 'a 40-entry CV should run well past one page').toBeGreaterThan(3)

    // Every page is a real sheet: box, number, and its place in the export.
    await expect(sheetBoxes(page)).toHaveCount(pages)
    expect(await page.locator('.page-chip--sheet').count()).toBe(pages)

    // Only a window is drawn, not the whole document per page.
    const drawnAtTop = await mountedSheets(page).count()
    expect(drawnAtTop, 'the whole CV should not be mounted at once').toBeLessThan(pages)

    // Scrolling to a page that was blank brings its document in.
    const middle = Math.min(pages - 1, Math.floor(pages / 2))
    const middleTop = await pageOffsetTop(page, middle)
    await scrollStageTo(page, middleTop - 100)
    await expect
      .poll(
        async () =>
          sheetBoxes(page)
            .nth(middle)
            .locator('.stage-pages__flow')
            .count(),
        { timeout: 30_000 },
      )
      .toBe(1)

    // The last page fills in too, and shows the last entry's text.
    const lastTop = await pageOffsetTop(page, pages - 1)
    await scrollStageTo(page, lastTop - 100)
    await expect
      .poll(
        async () =>
          sheetBoxes(page)
            .nth(pages - 1)
            .locator('.stage-pages__flow')
            .count(),
        { timeout: 30_000 },
      )
      .toBe(1)
    await expect(
      sheetBoxes(page).nth(pages - 1).locator('.stage-pages__flow'),
    ).toContainText('Role 40 · Long Career Candidate')

    // The dialog lists every page as well, and the file keeps all of them.
    await scrollStageTo(page, 0)
    await openPdfPreview(page)
    expect(await previewSheetCount(page), 'the dialog draws a sheet per page').toBe(pages)
    await expect(page.locator(`${PDF_PAGES} .page-sheet`).last()).toBeVisible()

    // The dialog draws lazily too: the last page is blank until it is scrolled
    // into view, then it carries the document — and the last entry with it.
    const dialogLast = page.locator(`${PDF_PAGES} .page-sheet`).last()
    await page.locator(PDF_PAGES).evaluate((node) => {
      node.scrollTop = node.scrollHeight
    })
    await expect
      .poll(async () => dialogLast.locator('.stage-pages__flow').count(), { timeout: 30_000 })
      .toBe(1)
    await expect(dialogLast.locator('.stage-pages__flow')).toContainText(
      'Role 40 · Long Career Candidate',
    )

    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()

    await testInfo.attach('long-cv-pages', {
      body: String(pages),
      contentType: 'text/plain',
    })
  })

  test('an edit on a recycled sheet survives scrolling away and back', async ({ page }) => {
    test.setTimeout(300_000)
    await openGuestEditor(page)
    await importFixture(page, LONG)

    const pages = await previewPageCount(page)
    expect(pages).toBeGreaterThan(3)

    // Commit an edit on page 1 (the always-mounted measuring sheet).
    const name = page.locator('.stage-pages__flow').first().locator('.inline-editable').first()
    await name.click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Edited In Preview')
    await page.keyboard.press('Enter')
    await expect(page.locator('.stage-pages__flow').first()).toContainText('Edited In Preview')

    // Scroll to the end so the middle sheets are recycled, then back.
    const lastTop = await pageOffsetTop(page, pages - 1)
    await scrollStageTo(page, lastTop)
    await page.waitForTimeout(400)
    await scrollStageTo(page, 0)
    await page.waitForTimeout(400)

    await expect(
      page.locator('.stage-pages__flow').first(),
      'the committed edit must survive sheet recycling',
    ).toContainText('Edited In Preview')
    await expect(page.locator('.pages-label')).toBeVisible()
  })
})
