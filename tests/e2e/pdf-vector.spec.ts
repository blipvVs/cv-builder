import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubSignedInSession } from '../support/session'
import { inspectPdf } from '../support/pdf-text'
import { addSampleDraft } from './v04/helpers'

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

// 中文的文字層檢查用。刻意只用台灣常用字，且「大」「文」「工」「人」正是
// macOS 系統字型會映到康熙部首的那幾個。
const CJK_NAME = '陳大文'
const CJK_HEADLINE = '資深前端工程師'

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
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
  // v0.4.5 seeds the blank frame; the demo content these text-layer checks
  // read back is added from Drafts & resumes like a person would.
  await addSampleDraft(page)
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

  /**
   * 中文的回歸測試。Chromium 產 PDF 的 ToUnicode 映射取自字型的 cmap；macOS
   * 的系統中文字型（PingFang／Hiragino／Heiti）把「大」「文」「工」「人」
   * 同時對到康熙部首 U+2F24／U+2F42／U+2F2F／U+2F08，Chromium 取較低碼位，
   * 於是文字層變成「陳⼤⽂」。逐字比對的 ATS 就讀不到。文件字型堆疊現在把
   * 自帶的 Noto Sans TC 放在拉丁字型之後，它的 cmap 沒有部首別名。
   *
   * 這條會紅的兩個方向都實測過：改回只用系統字型會抽出 3 個部首；字型堆疊
   * 修好後是 0。斷言用「碼位範圍」而不是比字串，才抓得到這種同形異碼。
   */
  test('中文姓名的文字層是表意字，不是康熙部首', async ({ page }, testInfo) => {
    test.setTimeout(120_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)

    await page.locator('#personal-name').fill(CJK_NAME)
    await page.locator('#personal-headline').fill(CJK_HEADLINE)
    const printRoot = page.locator('.print-root')
    await expect(printRoot).toContainText(CJK_NAME)

    const uiPages = await uiPageCount(page)
    const pdfPath = testInfo.outputPath('vector-cjk.pdf')
    await page.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true })

    const pdf = await inspectPdf(pdfPath)
    // 每個字可能是獨立的 text run（pdfjs 會用空白接起來），中文沒有空白，
    // 比對前統一去掉空白。
    const flat = pdf.text.replace(/\s+/g, '')
    const codePoints = [...flat].map((char) => char.codePointAt(0) ?? 0)
    const radicals = codePoints
      .filter((point) => point >= 0x2e80 && point <= 0x2fdf)
      .map((point) => `${String.fromCodePoint(point)}=U+${point.toString(16).toUpperCase()}`)
    const ideographs = codePoints.filter(
      (point) => (point >= 0x4e00 && point <= 0x9fff) || (point >= 0x3400 && point <= 0x4dbf),
    )

    expect(radicals.join(' '), `文字層有康熙部首：${radicals.join(' ')}`).toBe('')
    expect(ideographs.length, '文字層沒有表意字').toBeGreaterThan(0)
    expect(flat, '抽不到中文姓名').toContain(CJK_NAME)
    expect(flat, '抽不到中文職稱').toContain(CJK_HEADLINE)
    expect(pdf.imagePaints, '中文列印走到點陣圖了').toBe(0)
    expect(pdf.pages, `PDF ${pdf.pages} 頁，畫面 ${uiPages} 頁`).toBe(uiPages)

    await guard.assertClean('中文列印文字層')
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

    // 這一行才是 `print-active` 的 wiring 斷言。少了它，`body.print-active
    // #root { display: none }` 被拿掉時這條測試仍然會綠：`.app-shell` 在
    // @media print 本來就無條件收起，#root 因此塌成零高度，`toBeHidden()`
    // 照樣通過。也就是說下面幾條守的是版面，不是 class 有沒有被掛上。
    await expect(page.locator('body')).toHaveClass(/\bprint-active\b/)

    await page.emulateMedia({ media: 'print' })
    await expect(printRoot).toBeVisible()
    await expect(printRoot.getByText(SEED_HEADLINE).first()).toBeVisible()
    await expect(page.locator('.app-shell')).toBeHidden()
    await expect(page.locator('#root')).toBeHidden()

    await page.emulateMedia({ media: 'screen' })
    await expect(printRoot).toBeHidden()
    await expect(page.locator('.app-shell')).toBeVisible()
    await expect(page.locator('body')).toHaveClass(/\bprint-active\b/)
  })

  test('列印（向量）按鈕呼叫列印一次，檔名進標題後還原', async ({ page }) => {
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

    // v0.4.1: the primary button downloads a PDF directly; the vector print
    // path is the secondary icon in the preview toolbar.
    await page.getByRole('button', { name: 'Print or save a vector PDF', exact: true }).click()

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

  test('匯出是兩個明確動作：直接下載 PDF，列印向量版', async ({ page }) => {
    await openEditor(page)
    // v0.4.1: one primary "Download PDF" in the top bar, one in the preview
    // toolbar, and the vector print as the secondary path. No export menu.
    await expect(page.getByTestId('download-pdf')).toHaveText(/Download PDF/)
    await expect(page.getByTestId('download-pdf-preview')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Print or save a vector PDF' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'PDF export options' })).toHaveCount(0)
    await expect(page.getByRole('menuitem', { name: /Download image PDF/ })).toHaveCount(0)
  })
})
