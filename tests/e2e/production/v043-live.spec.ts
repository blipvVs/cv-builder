import { expect, test } from '@playwright/test'
import { inspectPdf } from '../../support/pdf-text'
import { PDF_SAVE_READY, previewSheetCount } from '../../support/pdf-preview'
import { addSampleDraft, openGuestEditor } from '../v04/helpers'
import { previewPageCount, previewPageLabel } from '../v03/helpers'

/**
 * v0.4.3 live checks — the two things only the deployed build can prove.
 *
 * v0.4.6 opens a first visit on the demo CV — now drawn as placeholders — so
 * both tests still add the demo from Drafts & resumes explicitly: the 1.5-page
 * sample is what puts the one-page warning on screen, and the PDF button opens
 * the preview dialog.
 */

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

test.describe('live v0.4.3 — save a real PDF and shrink to one page', () => {
  test('the dialog saves a real PDF whose page count matches the preview', async ({
    page,
  }, testInfo) => {
    test.setTimeout(300_000)
    await openGuestEditor(page)
    await addSampleDraft(page)

    const pages = await previewPageCount(page)
    expect(pages, 'the default sample runs past one page').toBeGreaterThan(1)

    await page.getByTestId('download-pdf').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('[data-testid="pdf-preview-pages"]')).toBeVisible({
      timeout: 60_000,
    })
    expect(await previewSheetCount(page), 'the dialog draws a sheet per page').toBe(pages)

    const save = page.locator(PDF_SAVE_READY)
    await expect(save, 'the save control is a real blob download link').toHaveAttribute(
      'href',
      /^blob:/,
      { timeout: 120_000 },
    )
    const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
    expect(download.suggestedFilename(), '下載檔名不是 .pdf').toMatch(/\.pdf$/)

    const file = testInfo.outputPath('live-save.pdf')
    await download.saveAs(file)

    const pdf = await inspectPdf(file)
    expect(pdf.pages, `saved ${pdf.pages} pages, preview said ${pages}`).toBe(pages)
    expect(pdf.text).toContain('Elena')

    await testInfo.attach('live-pdf', { path: file, contentType: 'application/pdf' })
  })

  test('Shrink to fit on the live sample clears the warning and makes it one page', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    await openGuestEditor(page)
    await addSampleDraft(page)

    const warning = page.locator('.page-warning')
    await expect(warning, 'the default sample shows the one-page warning').toBeVisible()
    expect(await previewPageCount(page)).toBeGreaterThan(1)

    await warning.getByRole('button', { name: /Shrink to fit|縮小至符合|缩小至适应/ }).click()

    await expect.poll(() => previewPageCount(page), { timeout: 60_000 }).toBe(1)
    await expect(warning, 'the warning disappears with the second page').toBeHidden()
    expect(await previewPageLabel(page)).toMatch(/^1\s/)
  })
})
