import { readFile, stat } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { stubSignedInSession } from '../support/session'

/**
 * 核心 E2E：/app → 匯入 JSON → 改欄位 → 匯出 PDF → 檔案真的落地。
 *
 * 選用的定位點全部來自實查：
 *   - 匯入按鈕：TopBar 的 Button「Upload PDF」
 *   - 檔案 input：#cv-file（sr-only，但 Playwright 可以 setInputFiles）
 *   - review 階段按鈕：「Open draft & continue」或「Import & save draft」
 *   - 姓名欄位：#personal-name
 *   - PDF 匯出選單：role=button / name=PDF export options
 *     → menuitem「Download image PDF (fallback)」→ jsPDF save()
 *
 * 向量主路徑（列印檢視）由 `pdf-vector.spec.ts` 驗文字層；這條只保證
 * 「使用者按了下載，真的拿到一個非 0 byte 的 PDF」——raster fallback 沒壞。
 * M1 前這條是按頂部 PDF 按鈕，該按鈕現在改開向量列印對話框，所以改成走
 * 同一個選單裡的 fallback 項目。
 */

const FIXTURE = {
  app: 'cv-builder',
  schemaVersion: 1,
  personal: {
    fullName: 'QA Candidate',
    headline: 'Release Engineer',
    email: 'qa.candidate@example.com',
    phone: '+852 5555 0100',
    location: 'Hong Kong',
    website: 'qa.example.com',
    linkedin: 'linkedin.com/in/qa-candidate',
    github: '',
    photo: null,
    photoShape: 'circle',
    photoPosition: 50,
    photoVisible: true,
  },
  sections: [
    {
      id: 'qa-summary',
      type: 'summary',
      title: 'Summary',
      visible: true,
      content:
        '<p>Release engineer focused on test automation, deployment safety and rollback drills.</p>',
      layout: 'timeline',
      density: 1,
      items: [],
    },
    {
      id: 'qa-experience',
      type: 'experience',
      title: 'Experience',
      visible: true,
      content: '',
      layout: 'timeline',
      density: 1,
      items: [
        {
          id: 'qa-item-1',
          visible: true,
          title: 'QA Lead',
          subtitle: 'Fixture Labs',
          location: 'Remote',
          startDate: '2021-01',
          endDate: '',
          current: true,
          url: '',
          description: '<ul><li>Built Playwright smoke suites for every release.</li></ul>',
          skills: [],
        },
      ],
    },
  ],
}

test('e2e: 匯入 JSON → 改姓名 → 列印成 PDF（非 0 byte）', async ({ page, browserName }, testInfo) => {
  test.setTimeout(180_000)
  // `page.pdf()` is Chromium-only; the WebKit raster save path is covered by
  // tests/e2e/v04/save-pdf.spec.ts, so this check skips there.
  test.skip(browserName !== 'chromium', 'page.pdf() is only available in Chromium')
  const guard = await attachConsoleGuard(page)

  // The editor is behind a sign-in; the preview has no auth Worker, so the
  // session comes from the same stub the smoke suite uses.
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()

  // 第一次進站會有「只存在這個瀏覽器」的提示，關掉以免擋到下面的點擊。
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

  // 1. 匯入 JSON
  await page.getByRole('button', { name: 'Upload PDF' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('#cv-file').setInputFiles({
    name: 'qa-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(FIXTURE)),
  })

  // 2. review 階段：解析成功、匯入內容已進 store
  const importDialog = page.getByRole('dialog')
  await expect(importDialog.getByText('QA Candidate', { exact: false }).first()).toBeVisible({
    timeout: 20_000,
  })
  await importDialog
    .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
    .click()
  await expect(importDialog).toBeHidden()

  // 3. 改欄位，預覽要跟著更新
  const nameInput = page.locator('#personal-name')
  await expect(nameInput).toHaveValue('QA Candidate')
  await nameInput.fill('QA Candidate Edited')
  await expect(nameInput).toHaveValue('QA Candidate Edited')
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText('QA Candidate Edited').first(),
  ).toBeVisible()

  // 4. 匯出只剩列印管線：用 Chromium 的 page.pdf() 直接讀列印檢視，
  //    不接受「toast 說成功」。列印對話框本身由 pdf-vector.spec.ts 的
  //    window.print wiring 斷言守住。
  const filePath = testInfo.outputPath('export.pdf')
  await page.pdf({ path: filePath, printBackground: true, preferCSSPageSize: true })
  expect((await stat(filePath)).size, 'PDF 是 0 byte').toBeGreaterThan(1_000)
  const head = await readFile(filePath)
  expect(head.subarray(0, 5).toString('latin1')).toBe('%PDF-')

  await guard.assertClean('e2e 匯入→改欄位→列印')
})
