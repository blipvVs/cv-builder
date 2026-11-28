import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { attachConsoleGuard } from '../../support/console-guard'
import { stubSignedInSession } from '../../support/session'
import { inspectPdf } from '../../support/pdf-text'
import { PDF_SAVE_READY, savePdfFromPreview } from '../../support/pdf-preview'
import { addSampleDraft } from './helpers'

/**
 * v0.4.1 — one-click "Download PDF", v0.4.3 — check it first.
 *
 * The owner asked for a PDF that saves straight to the device, without the
 * browser's print dialog. v0.4.3 puts a preview in front of that save: the
 * pages are drawn in a dialog and the file is saved from a real
 * `<a download href="blob:…">` there. The file is still a 3× raster of the
 * paper with a real text layer (embedded webfont subsets) on top, so this
 * suite pins the three things a raster export can silently get wrong:
 *
 *   - the page count must equal the sheet count on screen (1 / 2 / 3+),
 *   - the text layer must be selectable and parseable, including CJK,
 *   - the file must stay within the size budget for a CV.
 *
 * The vector print path is covered separately in `../pdf-vector.spec.ts` and
 * must keep passing untouched.
 */

const SEED_NAME = 'Elena Marchetti'
const SEED_HEADLINE = 'Senior Product Engineer'
const SEED_COMPANY = 'Northwind Labs'

const TEMPLATES = [
  'Executive',
  'Modern Tech',
  'Split Sidebar',
  'Minimal Swiss',
  'Compact ATS',
  'Bold Banner',
  'Editorial',
  'Career Timeline',
]

const CJK = {
  'zh-TW': { name: '陳大文', headline: '資深前端工程師' },
  'zh-CN': { name: '陈大文', headline: '资深前端工程师' },
  ja: { name: '山田太郎', headline: 'シニアフロントエンドエンジニア' },
  ko: { name: '김민준', headline: '선임 프론트엔드 엔지니어' },
} as const

async function openEditor(page: import('@playwright/test').Page) {
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
  // v0.4.5 seeds the blank frame, so the demo content these PDF checks pin is
  // added explicitly, exactly as a person would from Drafts & resumes.
  await addSampleDraft(page)
}

function uiPageCount(page: import('@playwright/test').Page) {
  return page.locator('.pages-label').innerText().then((text) => Number.parseInt(text, 10))
}

async function savePdf(
  page: import('@playwright/test').Page,
  testInfo: import('@playwright/test').TestInfo,
  name: string,
) {
  // v0.4.3: the top-bar button opens the preview; the save happens in the
  // dialog from a real `<a download>`, so Safari no longer blocks it.
  return savePdfFromPreview(page, testInfo, name)
}

test.describe('v0.4.1 — Download PDF', () => {

  test('按一下就下載 PDF：文字層有姓名、職稱與第一段經歷', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    const guard = await attachConsoleGuard(page)
    await openEditor(page)

    const uiPages = await uiPageCount(page)
    const { file, suggested } = await savePdf(page, testInfo, 'seed-a4')
    expect(suggested).toContain('Elena_Marchetti')

    const pdf = await inspectPdf(file)
    expect(pdf.pages, `PDF ${pdf.pages} 頁，畫面顯示 ${uiPages} 頁`).toBe(uiPages)
    // Default paper is A4: 210 × 297 mm = 595.28 × 841.89 pt.
    expect(pdf.sizes[0].width).toBeCloseTo(595.28, 0)
    expect(pdf.sizes[0].height).toBeCloseTo(841.89, 0)
    expect(pdf.text.toLowerCase(), '文字層抽不到姓名').toContain(SEED_NAME.toLowerCase())
    expect(pdf.text.toLowerCase(), '文字層抽不到職稱').toContain(SEED_HEADLINE.toLowerCase())
    expect(pdf.text.toLowerCase(), '文字層抽不到第一段經歷').toContain(SEED_COMPANY.toLowerCase())
    // The raster page is the picture; the text layer is what makes it a CV.
    expect(pdf.imagePaints, '每頁應該有一張頁面影像').toBeGreaterThanOrEqual(pdf.pages)
    expect(pdf.textShowOps, '沒有可見或隱形的文字繪製指令').toBeGreaterThan(0)

    // 每頁 ≤ 1.5 MB、整份 ≤ 4 MB（raster 預算；向量版明顯更小）。
    const { size } = await import('node:fs/promises').then((fs) => fs.stat(file))
    const megabytes = size / 1024 / 1024
    expect(megabytes, `${pdf.pages} 頁共 ${megabytes.toFixed(2)} MB`).toBeLessThanOrEqual(
      Math.min(4, pdf.pages * 1.5),
    )

    await guard.assertClean('一鍵下載 PDF')
  })

  test('Letter 紙張：頁數與畫面一致，檔案可解析', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    await openEditor(page)

    await page.getByRole('button', { name: 'Design', exact: true }).click()
    await page.getByRole('group', { name: /Paper size/i }).getByRole('button', { name: 'Letter' }).click()
    await expect(page.locator('.control-value', { hasText: '8.5 × 11 in' })).toBeVisible()

    const uiPages = await uiPageCount(page)
    const { file } = await savePdf(page, testInfo, 'seed-letter')
    const pdf = await inspectPdf(file)
    expect(pdf.pages).toBe(uiPages)
    expect(pdf.text.toLowerCase()).toContain(SEED_NAME.toLowerCase())
    // Letter is 8.5 × 11 in = 612 × 792 pt; A4 would be 595.28 × 841.89.
    expect(pdf.sizes[0].width).toBeCloseTo(612, 0)
    expect(pdf.sizes[0].height).toBeCloseTo(792, 0)
  })

  test('八個模板都能下載並抽出文字', async ({ page }, testInfo) => {
    test.setTimeout(600_000)
    await openEditor(page)
    await page.getByRole('button', { name: 'Design', exact: true }).click()

    for (const template of TEMPLATES) {
      // The PDF dialog takes focus and closing it leaves the Design panel
      // shut, so reopen it once per template instead of once per test.
      const radio = page.getByRole('radio', { name: template, exact: true })
      if (!(await radio.isVisible().catch(() => false))) {
        await page.getByRole('button', { name: 'Design', exact: true }).click()
      }
      await radio.click()
      const uiPages = await uiPageCount(page)
      const { file } = await savePdf(page, testInfo, `template-${template.replace(/\s+/g, '-')}`)
      const pdf = await inspectPdf(file)
      expect(pdf.pages, `${template}: PDF ${pdf.pages} 頁，畫面 ${uiPages} 頁`).toBe(uiPages)
      expect(pdf.text.toLowerCase(), `${template}: 抽不到姓名`).toContain(SEED_NAME.toLowerCase())
      expect(pdf.text.toLowerCase(), `${template}: 抽不到第一段經歷`).toContain(SEED_COMPANY.toLowerCase())
    }
  })

  test('五語系：CJK 姓名與職稱都在文字層，且是表意字不是部首', async ({ page }, testInfo) => {
    test.setTimeout(600_000)
    await openEditor(page)

    for (const [locale, copy] of Object.entries(CJK)) {
      await page.evaluate((value) => {
        window.localStorage.setItem('cvbuilder.locale.v1', value)
      }, locale)
      await page.reload({ waitUntil: 'domcontentloaded' })
      // The preview's aria-label is localised, so wait on the export button.
      await expect(page.getByTestId('download-pdf')).toBeVisible()

      await page.locator('#personal-name').fill(copy.name)
      await page.locator('#personal-headline').fill(copy.headline)

      const { file } = await savePdf(page, testInfo, `locale-${locale}`)
      const pdf = await inspectPdf(file)
      const flat = pdf.text.replace(/\s+/g, '')
      expect(flat, `${locale}: 抽不到姓名 ${copy.name}`).toContain(copy.name.replace(/\s+/g, ''))
      expect(flat, `${locale}: 抽不到職稱 ${copy.headline}`).toContain(
        copy.headline.replace(/\s+/g, ''),
      )

      const radicals = [...flat]
        .map((char) => char.codePointAt(0) ?? 0)
        .filter((point) => point >= 0x2e80 && point <= 0x2fdf)
      expect(radicals, `${locale}: 文字層有康熙部首`).toEqual([])
    }
  })

  test('多頁履歷：頁數等於畫面張數', async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    await openEditor(page)

    // 把摘要加長到跨頁，讓 sheet 數大於 1。
    const longText = Array.from({ length: 24 })
      .map(() => 'Built and shipped a design system used across twelve product teams.')
      .join(' ')
    await page.evaluate((text) => {
      const raw = window.localStorage.getItem('cvbuilder.resume.v1')
      return { raw, text }
    }, longText)

    const summary = page.locator('.doc-summary p').first()
    await summary.click()
    await page.keyboard.press('Control+a')
    await page.keyboard.insertText(longText)
    await page.keyboard.press('Escape')

    await expect.poll(() => uiPageCount(page)).toBeGreaterThan(1)
    const uiPages = await uiPageCount(page)
    const { file } = await savePdf(page, testInfo, 'long')
    const pdf = await inspectPdf(file)
    expect(pdf.pages, `PDF ${pdf.pages} 頁，畫面 ${uiPages} 頁`).toBe(uiPages)
    expect(pdf.text.toLowerCase()).toContain(SEED_NAME.toLowerCase())
  })

  test('產生中對話框顯示進度，ready 後存檔是真正的下載連結', async ({ page }) => {
    test.setTimeout(180_000)
    await openEditor(page)

    await page.getByTestId('download-pdf').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // The top-bar button opens the dialog at once and is never disabled.
    await expect(page.getByTestId('download-pdf')).toBeEnabled()
    // While the raster builds the dialog says so, and the save control is still
    // a disabled <button> rather than a link.
    await expect(dialog.getByText(/Preparing|準備|准备|준비/).first()).toBeVisible()
    await expect(dialog.locator('button[data-testid="pdf-save"]')).toBeDisabled()

    // Once the blob exists, saving is an <a download> the reader clicks; that
    // user gesture is what Safari requires.
    const save = dialog.locator(PDF_SAVE_READY)
    await expect(save).toBeVisible({ timeout: 120_000 })
    await expect(save).toHaveAttribute('href', /^blob:/)
    await expect(save).toHaveAttribute('download', /\.pdf$/)
  })

  test('預覽工具列也有一個下載入口', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    await openEditor(page)

    await page.getByTestId('download-pdf-preview').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const save = page.locator(PDF_SAVE_READY)
    await expect(save).toBeVisible({ timeout: 120_000 })

    const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
    await download.saveAs(testInfo.outputPath('preview-toolbar.pdf'))
    const bytes = await readFile(testInfo.outputPath('preview-toolbar.pdf'))
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  })
})
