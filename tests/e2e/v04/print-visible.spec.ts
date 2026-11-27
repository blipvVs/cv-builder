import { expect, test, type Page } from '@playwright/test'
import { openGuestEditor } from './helpers'

/**
 * v0.4.2 — Print and one-click Download side by side.
 *
 * The owner reported only seeing "Download PDF" on the desktop. The print path
 * (browser dialog → Save as PDF, vector text) existed all along but its entry
 * point sat in a mobile-only ⋯ menu. This spec pins the desktop layout from
 * the sizes the owner actually uses down to the breakpoint, because adding the
 * button once clipped the download button at 1200–1279px.
 *
 * The header is a flex row with `ml-auto`: `scrollWidth === clientWidth` is the
 * cheap way to catch a button that is pushed past the right edge and clipped.
 * That assertion alone missed the 1200px case during the first review, so the
 * download button's right edge is checked against the viewport as well.
 */

const WIDE_WIDTHS = [1440, 1280, 1200] as const

function printCalls(page: Page) {
  return page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)
}

/** Counts real `window.print` calls instead of stopping the dialog. */
async function stubPrint(page: Page) {
  await page.addInitScript(() => {
    ;(window as unknown as { __printCalls: number }).__printCalls = 0
    window.print = () => {
      ;(window as unknown as { __printCalls: number }).__printCalls += 1
    }
  })
}

async function topbarMetrics(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector<HTMLElement>('.topbar')
    const download = document.querySelector<HTMLElement>('[data-testid="download-pdf"]')
    if (!header || !download) throw new Error('topbar or download button missing')
    const rect = download.getBoundingClientRect()
    return {
      scrollWidth: header.scrollWidth,
      clientWidth: header.clientWidth,
      downloadRight: rect.x + rect.width,
      downloadLeft: rect.x,
      viewport: window.innerWidth,
    }
  })
}

test.describe('v0.4.2 — print beside download on the desktop top bar', () => {
  test('both buttons stay visible with no header overflow at 1440 / 1280 / 1200', async ({
    page,
  }) => {
    await stubPrint(page)
    await openGuestEditor(page)

    for (const width of WIDE_WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      // Let the flex row settle after the resize before measuring.
      await page.waitForTimeout(150)

      const print = page.getByTestId('print-pdf')
      const download = page.getByTestId('download-pdf')
      await expect(print, `print button at ${width}px`).toBeVisible()
      await expect(download, `download button at ${width}px`).toBeVisible()

      const metrics = await topbarMetrics(page)
      expect(metrics.scrollWidth, `header overflow at ${width}px`).toBe(metrics.clientWidth)
      expect(
        metrics.downloadLeft,
        `download button starts inside the viewport at ${width}px`,
      ).toBeGreaterThanOrEqual(0)
      expect(
        metrics.downloadRight,
        `download button right edge is not clipped at ${width}px`,
      ).toBeLessThanOrEqual(metrics.viewport + 0.5)
    }
  })

  test('the desktop print button reaches the browser print dialog exactly once', async ({ page }) => {
    await stubPrint(page)
    await openGuestEditor(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(150)

    await page.getByTestId('print-pdf').click()

    // printResumePdf waits for fonts and images before calling window.print().
    await expect.poll(() => printCalls(page), { timeout: 15_000 }).toBe(1)
    await expect(page.getByTestId('print-pdf')).toBeVisible()
  })

  test('phones only show Download and print from the ⋯ menu', async ({ page }) => {
    await stubPrint(page)
    await openGuestEditor(page)
    await page.setViewportSize({ width: 360, height: 800 })
    await page.waitForTimeout(150)

    await expect(page.getByTestId('print-pdf')).toBeHidden()
    await expect(page.getByTestId('download-pdf')).toBeVisible()

    const more = page.getByRole('button', { name: 'More actions' })
    await expect(more).toBeVisible()
    await more.click()

    const item = page.getByRole('menuitem', { name: 'Print / Save as PDF' })
    await expect(item).toBeVisible()

    await item.click()
    await expect.poll(() => printCalls(page), { timeout: 15_000 }).toBe(1)
  })

  test('640px is the breakpoint: both export buttons appear as icons', async ({ page }) => {
    await stubPrint(page)
    await openGuestEditor(page)

    await page.setViewportSize({ width: 639, height: 900 })
    await page.waitForTimeout(150)
    await expect(page.getByTestId('print-pdf')).toBeHidden()
    await expect(page.getByTestId('download-pdf')).toBeVisible()

    for (const width of [640, 768, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(150)
      await expect(page.getByTestId('print-pdf')).toBeVisible()
      await expect(page.getByTestId('download-pdf')).toBeVisible()

      const metrics = await topbarMetrics(page)
      expect(metrics.scrollWidth, `header overflow at ${width}px`).toBe(
        metrics.clientWidth,
      )
      expect(
        metrics.downloadRight,
        `download button right edge is not clipped at ${width}px`,
      ).toBeLessThanOrEqual(metrics.viewport + 0.5)
    }

    await page.setViewportSize({ width: 1025, height: 900 })
    await page.waitForTimeout(150)
    await expect(page.getByTestId('print-pdf')).toBeVisible()
  })
})
