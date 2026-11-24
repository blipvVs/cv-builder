import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { inspectPdf } from '../support/pdf-text'

/**
 * M1：真向量 PDF。
 *
 * 匯出主路徑改成瀏覽器列印管線：`PrintDocument` 在 body 下掛一份 `.print-root`，
 * `@media print` 只顯示它，瀏覽器用真實字型分頁 → PDF 每個字都是文字圖形，
 * 不是點陣圖貼隱形文字層。
 *
 * 這裡用 Chromium 的 `page.pdf()` 直接對列印檢視輸出，再用 pdfjs 讀回內容流：
 *   - 抓得到種子履歷的姓名與職稱（ATS 真的讀得到）
 *   - 沒有任何整頁點陣圖 operator（證明不是 raster 路徑）
 *   - 沒有 rendering mode 3 的隱形文字（舊 fallback 的特徵）
 *   - PDF 頁數與畫面上的頁數標籤一致
 *
 * `page.pdf()` 只有 Chromium 支援，WebKit 這條略過。
 */

// Executive 模板用 CSS 把姓名轉大寫，斷言一律不分大小寫。
const SEED_NAME = 'Elena Marchetti'
const SEED_HEADLINE = 'Senior Product Engineer'

const TEMPLATES = [
  { name: 'Executive', className: 'doc--executive' },
  { name: 'Modern Tech', className: 'doc--modern' },
  { name: 'Split Sidebar', className: 'doc--sidebar' },
  { name: 'Minimal Swiss', className: 'doc--swiss' },
  { name: 'Compact ATS', className: 'doc--compact' },
  { name: 'Bold Banner', className: 'doc--banner' },
  { name: 'Editorial', className: 'doc--editorial' },
  { name: 'Career Timeline', className: 'doc--timeline' },
]

async function openEditor(page: import('@playwright/test').Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

function uiPageCount(page: import('@playwright/test').Page) {
  return page.locator('.pages-label').innerText().then((text) => Number.parseInt(text, 10))
}

test.describe('vector PDF text layer', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'page.pdf() is only available in Chromium',
  )

  test('列印檢視輸出向量文字，姓名與職稱都抽得到', async ({ page }, testInfo) => {
    test.setTimeout(120_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)

    const printRoot = page.locator('.print-root')
    await expect(printRoot).toBeAttached()
    await expect(printRoot).toContainText(SEED_NAME)

    const uiPages = await uiPageCount(page)
    const pdfPath = testInfo.outputPath('vector.pdf')
    // 不要在 page.pdf() 前後呼叫 emulateMedia：Playwright 會沿用目前模擬的
    // media，切成 screen 會把 App 畫面印出來，切成 print 則會讓分頁寬度
    // 用錯視窗寬度。page.pdf() 自己就會用 print media 排版。
    await page.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true })

    const pdf = await inspectPdf(pdfPath)
    expect(pdf.text.toLowerCase(), 'PDF 內沒有姓名').toContain(SEED_NAME.toLowerCase())
    expect(pdf.text.toLowerCase(), 'PDF 內沒有職稱').toContain(SEED_HEADLINE.toLowerCase())
    expect(pdf.textShowOps, 'PDF 沒有可見的文字繪製指令').toBeGreaterThan(0)
    expect(pdf.invisibleTextOps, '文字是隱形文字層，不是真向量').toBe(0)
    expect(pdf.imagePaints, 'PDF 含整頁點陣圖，走到 raster fallback 了').toBe(0)
    expect(pdf.pages, `PDF ${pdf.pages} 頁，畫面顯示 ${uiPages} 頁`).toBe(uiPages)

    await guard.assertClean('列印檢視輸出向量 PDF')
  })

  test('列印時只顯示列印面、App 收起', async ({ page }) => {
    await openEditor(page)
    const printRoot = page.locator('.print-root')
    await expect(printRoot).toBeAttached()
    await expect(printRoot).toBeHidden()

    await page.emulateMedia({ media: 'print' })
    await expect(printRoot).toBeVisible()
    await expect(printRoot.getByText(SEED_HEADLINE).first()).toBeVisible()
    await expect(page.locator('.app-shell')).toBeHidden()
    await page.emulateMedia({ media: 'screen' })
    await expect(printRoot).toBeHidden()
  })

  test('八個模板都能匯出可抽取的文字', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)

    await page.getByRole('button', { name: 'Design', exact: true }).click()
    const printRoot = page.locator('.print-root')

    for (const template of TEMPLATES) {
      await page.getByRole('radio', { name: template.name, exact: true }).click()
      await expect(printRoot.locator('.doc')).toHaveClass(new RegExp(template.className))
      await expect(printRoot).toContainText(SEED_NAME)

      const uiPages = await uiPageCount(page)
      const pdfPath = testInfo.outputPath(`template-${template.className}.pdf`)
      await page.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true })

      const pdf = await inspectPdf(pdfPath)
      expect(pdf.text.toLowerCase(), `${template.name}: 抽不到姓名`).toContain(
        SEED_NAME.toLowerCase(),
      )
      expect(pdf.text.toLowerCase(), `${template.name}: 抽不到職稱`).toContain(
        SEED_HEADLINE.toLowerCase(),
      )
      expect(pdf.imagePaints, `${template.name}: 是點陣圖`).toBe(0)
      expect(pdf.invisibleTextOps, `${template.name}: 只有隱形文字層`).toBe(0)
      expect(pdf.pages, `${template.name}: PDF ${pdf.pages} 頁，畫面 ${uiPages} 頁`).toBe(uiPages)
    }

    await guard.assertClean('八個模板列印匯出')
  })
})
