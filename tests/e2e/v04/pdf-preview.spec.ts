import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { inspectPdf } from '../../support/pdf-text'
import {
  openPdfPreview,
  PDF_SAVE_READY,
  previewSheetCount,
} from '../../support/pdf-preview'
import { importFixture, previewPageCount, previewPageLabel, resumeFixture } from '../v03/helpers'
import { addSampleDraft, openGuestEditor } from './helpers'

/**
 * v0.4.3 — the PDF dialog and the one-page warning.
 *
 * The owner's three requirements, asserted on both engines:
 *
 *   1. clicking PDF opens a preview of the real pages, with Print and
 *      "Save as PDF" side by side (the save being a real `<a download>`);
 *   2. there is no page cap — a CV may run to any number of pages;
 *   3. past one page a warning appears with "Shrink to fit", but nothing is
 *      blocked, and the dialog still draws (and exports) every page.
 *
 * The default sample is 1.5 pages, so it is replaced with a short fixture for
 * the one-page case and a 12-entry fixture for the multi-page cases.
 */

const LOCALES = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko'] as const

const ONE_PAGE = resumeFixture({
  fullName: 'One Page Candidate',
  experience: 1,
  headline: 'QA Lead',
})

const MULTI_PAGE = resumeFixture({
  fullName: 'Preview Candidate',
  experience: 12,
  headline: 'Staff Engineer',
})

function printCalls(page: Page) {
  return page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)
}

async function stubPrint(page: Page) {
  await page.addInitScript(() => {
    ;(window as unknown as { __printCalls: number }).__printCalls = 0
    window.print = () => {
      ;(window as unknown as { __printCalls: number }).__printCalls += 1
    }
  })
}

/** Click the save link in the dialog that is already open. */
async function saveFromOpenDialog(page: Page, testInfo: TestInfo, name: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator(PDF_SAVE_READY).click(),
  ])
  expect(download.suggestedFilename(), '下載檔名不是 .pdf').toMatch(/\.pdf$/)
  const file = testInfo.outputPath(`${name}.pdf`)
  await download.saveAs(file)
  return file
}

test.describe('v0.4.3 — PDF preview dialog', () => {
  test('one page: no warning, one sheet in the dialog, one-page PDF', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    await openGuestEditor(page)
    await importFixture(page, ONE_PAGE)

    expect(await previewPageCount(page), 'the short fixture should fit one page').toBe(1)
    const label = await previewPageLabel(page)
    expect(label, 'one page is announced without a budget').toMatch(/^1\s/)
    expect(label, 'no denominator is announced').not.toContain('/')
    await expect(page.locator('.page-warning')).toBeHidden()

    const dialog = await openPdfPreview(page)
    expect(await previewSheetCount(page), 'the dialog draws the one page').toBe(1)
    const file = await saveFromOpenDialog(page, testInfo, 'preview-1-page')
    await expect(dialog.locator(PDF_SAVE_READY)).toBeVisible()

    const pdf = await inspectPdf(file)
    expect(pdf.pages, 'the saved file has one page').toBe(1)
    expect(pdf.text.toLowerCase()).toContain('one page candidate')
  })

  test('two pages: warning shows, saving is not blocked, every page is drawn and saved', async ({
    page,
  }, testInfo) => {
    test.setTimeout(300_000)
    await openGuestEditor(page)
    await importFixture(page, MULTI_PAGE)

    const pages = await previewPageCount(page)
    expect(pages, 'the 12-entry fixture should run past one page').toBeGreaterThan(1)

    const label = await previewPageLabel(page)
    expect(label, 'the counter has no denominator').not.toContain('/')
    expect(label, `expected the label to start with ${pages}`).toMatch(new RegExp(`^${pages}\\s`))

    const warning = page.locator('.page-warning')
    await expect(warning, 'past one page, the warning must show').toBeVisible()
    await expect(
      warning.getByRole('button', { name: /Shrink to fit|縮小至符合|缩小至适应/ }),
      'the warning offers a one-click fix',
    ).toBeVisible()

    // Not blocked: the editor still exports, and the dialog draws every page.
    await openPdfPreview(page)
    expect(await previewSheetCount(page), 'the dialog draws every page, not just the first').toBe(
      pages,
    )
    const file = await saveFromOpenDialog(page, testInfo, 'preview-multi-page')

    const pdf = await inspectPdf(file)
    expect(pdf.pages, `saved ${pdf.pages} pages, preview said ${pages}`).toBe(pages)
    expect(pdf.text).toContain('Role 1 · Preview Candidate')
    expect(pdf.text).toContain(`Role ${12} · Preview Candidate`)
  })

  test('Shrink to fit brings a two-page CV back to one page and clears the warning', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    // The default sample is the "just over one page" case the button is for.
    // A 12-entry CV is too long to compress to one page at the smallest type,
    // so it is not a valid input for this assertion.
    await openGuestEditor(page)
    await addSampleDraft(page)

    const warning = page.locator('.page-warning')
    await expect(warning).toBeVisible()
    expect(await previewPageCount(page)).toBeGreaterThan(1)

    await warning.getByRole('button', { name: /Shrink to fit|縮小至符合|缩小至适应/ }).click()

    await expect
      .poll(() => previewPageCount(page), { timeout: 60_000 })
      .toBe(1)
    await expect(warning, 'the warning disappears with the second page').toBeHidden()
    expect(await previewPageLabel(page)).toMatch(/^1\s/)
  })

  test('Print in the dialog closes it and prints exactly once', async ({ page }) => {
    test.setTimeout(180_000)
    await stubPrint(page)
    await openGuestEditor(page)

    await openPdfPreview(page)
    await page.getByTestId('pdf-preview-print').click()

    await expect(page.getByRole('dialog')).toBeHidden()
    await expect.poll(() => printCalls(page), { timeout: 30_000 }).toBe(1)
  })

  test('no locale announces a three-page budget', async ({ page }) => {
    test.setTimeout(600_000)
    await openGuestEditor(page)
    await importFixture(page, MULTI_PAGE)

    for (const locale of LOCALES) {
      await page.evaluate((value) => {
        window.localStorage.setItem('cvbuilder.locale.v1', value)
      }, locale)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
      await expect(page.locator('.pages-label')).toBeVisible()

      const label = await previewPageLabel(page)
      const warning = page.locator('.page-warning')
      const warningText = (await warning.count()) > 0 ? await warning.innerText() : ''

      for (const text of [label, warningText]) {
        expect(text, `${locale}: the counter still has a denominator`).not.toContain('/')
        expect(text, `${locale}: the old three-page budget is still announced`).not.toMatch(
          /3\s*pages?/i,
        )
        expect(text, `${locale}: 三頁 budget text is still shown`).not.toContain('三頁')
      }
      expect(label, `${locale}: no page count`).toMatch(/^\d+\s/)
    }

    // Leave the app on the default locale for whatever runs next.
    await page.evaluate(() => window.localStorage.removeItem('cvbuilder.locale.v1'))
  })
})
