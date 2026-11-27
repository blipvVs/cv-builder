import { expect, type Page, type TestInfo } from '@playwright/test'

/**
 * v0.4.3 — the PDF dialog.
 *
 * Clicking either PDF button no longer downloads straight away: it opens a
 * dialog that draws every page and offers "Print" beside "Save as PDF". The
 * save control is a real `<a download href="blob:…">`, which is what keeps
 * Safari from blocking the navigation as a script-initiated download.
 *
 * Every PDF assertion in the suite goes through these two helpers so a future
 * change to the flow is one edit, not eight.
 */

export const PDF_PAGES = '[data-testid="pdf-preview-pages"]'
export const PDF_SAVE_READY = 'a[data-testid="pdf-save"]'

/** Open the dialog from the top bar (or the mobile menu) and wait for the pages. */
export async function openPdfPreview(page: Page, { waitForFile = true } = {}) {
  await page.getByTestId('download-pdf').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator(PDF_PAGES)).toBeVisible({ timeout: 30_000 })
  if (waitForFile) {
    // Building the 3× raster takes a few seconds; the link replaces the
    // disabled button only once the blob exists.
    await expect(page.locator(PDF_SAVE_READY)).toBeVisible({ timeout: 120_000 })
  }
  return dialog
}

/** How many pages the dialog draws (one `.page-sheet` per page). */
export async function previewSheetCount(page: Page): Promise<number> {
  return page.locator(`${PDF_PAGES} .page-sheet`).count()
}

export interface SavedPdf {
  file: string
  suggested: string
}

/**
 * Click the top-bar PDF button, wait for the dialog, then click its save link
 * and keep the download. Returns the saved path and the suggested filename.
 *
 * The dialog is closed afterwards: it is a preview the reader can save from
 * repeatedly, but a test that goes on to touch the editor must not leave a
 * modal covering it.
 */
export async function savePdfFromPreview(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<SavedPdf> {
  await openPdfPreview(page)
  const save = page.locator(PDF_SAVE_READY)
  await expect(save, 'the save control must be a real download link').toHaveAttribute(
    'href',
    /^blob:/,
  )
  const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
  expect(download.suggestedFilename(), '下載檔名不是 .pdf').toMatch(/\.pdf$/)
  const file = testInfo.outputPath(`${name}.pdf`)
  await download.saveAs(file)
  await closePdfPreview(page)
  return { file, suggested: download.suggestedFilename() }
}

/** Close the dialog with Escape so a later `page.pdf()` does not print it. */
export async function closePdfPreview(page: Page) {
  const dialog = page.getByRole('dialog')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
}
