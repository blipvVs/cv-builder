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
 * `page.pdf()` 只有 Chromium 支援，只有需要它的兩條略過；純 DOM/CSS 的
 * 「列印時收起 App」與按鈕 wiring 在兩個引擎都跑。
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

/**
 * 這幾條不碰 `page.pdf()`，只是 DOM/CSS 與按鈕 wiring，所以在 chromium 與
 * webkit 都要跑。`emulateMedia({ media: 'print' })` 那條正是唯一會抓到
 * 「列印時沒收起 App → 印出兩份 CV」的回歸測試，之前跟著 `page.pdf()` 一起
 * 被 skip 掉，等於沒有覆蓋。
 */
test.describe('print surface and entry point', () => {
  test('列印時只顯示列印面、App 收起', async ({ page }) => {
    await openEditor(page)
    const printRoot = page.locator('.print-root')
    await expect(printRoot).toBeAttached()
    await expect(printRoot).toBeHidden()

    await page.emulateMedia({ media: 'print' })
    await expect(printRoot).toBeVisible()
    await expect(printRoot.getByText(SEED_HEADLINE).first()).toBeVisible()
    await expect(page.locator('.app-shell')).toBeHidden()
    await expect(page.locator('#root')).toBeHidden()

    await page.emulateMedia({ media: 'screen' })
    await expect(printRoot).toBeHidden()
    await expect(page.locator('.app-shell')).toBeVisible()
  })

  test('PDF 按鈕呼叫列印一次，檔名進標題後還原', async ({ page }) => {
    const guard = await attachConsoleGuard(page)

    // 真的列印會開原生對話框，headless 下沒有東西可按。stub 掉 window.print，
    // 只驗「有沒有被呼叫、呼叫當下的標題是什麼」——真正產出 PDF 由上面
    // page.pdf() 那幾條負責。
    await page.addInitScript(() => {
      const state = { calls: 0, titleAtPrint: '' }
      Object.defineProperty(window, '__printProbe', { value: state, configurable: true })
      window.print = () => {
        state.calls += 1
        state.titleAtPrint = document.title
      }
    })

    await openEditor(page)
    const originalTitle = await page.title()
    expect(originalTitle).not.toMatch(/_Resume_/)

    await page.getByRole('button', { name: 'PDF', exact: true }).click()

    const probe = () =>
      page.evaluate(
        () =>
          (window as unknown as { __printProbe: { calls: number; titleAtPrint: string } })
            .__printProbe,
      )

    await expect.poll(async () => (await probe()).calls, '列印沒有被呼叫').toBe(1)
    // 「Save as PDF」會拿 document.title 當預設檔名，所以列印時要是檔名。
    expect((await probe()).titleAtPrint).toMatch(/^Elena_Marchetti_Resume_\d{4}-\d{2}-\d{2}$/)
    // finally 會還原，避免列印後分頁標題一直停在檔名。
    await expect.poll(() => page.title(), '標題沒有還原').toBe(originalTitle)

    await guard.assertClean('PDF 按鈕列印 wiring')
  })

  test('匯出選單寫出列印設定', async ({ page }) => {
    await openEditor(page)
    await page.getByRole('button', { name: 'PDF export options' }).click()
    await expect(page.getByText(/Print settings: A4 · Margins None · Headers off/)).toBeVisible()
    await expect(
      page.getByRole('menuitem', { name: /Download image PDF \(fallback\)/ }),
    ).toBeVisible()
  })
})
