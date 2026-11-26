import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { installSignedInSession } from '../support/session'
import {
  CSP_RUNNABLE,
  CSP_URL,
  collectCspViolations,
  describeViolation,
  readCspViolations,
} from '../support/csp'

/**
 * M1 ③：把 `public/_headers` 裡那條**正式** CSP 原封不動當成真實 response
 * header 送出（tests/support/csp-server.mjs），再跑一輪使用者流程，斷言
 * `securitypolicyviolation` 一次都沒響。
 *
 * 這不是 meta 標籤，也不是手抄的政策：伺服器在啟動時直接讀 `_headers`，
 * 政策改了這裡自動跟上。若哪天真的擋到功能，失敗訊息會帶 directive、
 * blockedURI、sourceFile，不需要猜。
 */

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

const CJK_NAME = '陳大文'
const CJK_HEADLINE = '資深前端工程師'
const CJK_PASTE = `${CJK_NAME}｜${CJK_HEADLINE}。`.repeat(40)

const IMPORT_FIXTURE = {
  app: 'cv-builder',
  schemaVersion: 1,
  personal: {
    fullName: 'QA CSP Candidate',
    headline: 'Release Engineer',
    email: 'qa.csp@example.com',
    phone: '+852 5555 0199',
    location: 'Hong Kong',
    website: '',
    linkedin: '',
    github: '',
    photo: null,
    photoShape: 'circle',
    photoPosition: 50,
    photoVisible: true,
  },
  sections: [
    {
      id: 'csp-summary',
      type: 'summary',
      title: 'Summary',
      visible: true,
      content: '<p>Checks that the enforced policy never blocks a real flow.</p>',
      layout: 'timeline',
      density: 1,
      items: [],
    },
  ],
}

async function assertNoViolations(page: Page, step: string) {
  const violations = await readCspViolations(page)
  console.log(`[csp] ${step}: ${violations.length} violation(s)`)
  expect(
    violations.map(describeViolation),
    `${step}：CSP violation（directive / blockedURI / sourceFile）`,
  ).toEqual([])
}

async function openEditor(page: Page) {
  // The editor is behind a sign-in; this build has no auth Worker, so the
  // session is answered inside the page. This suite allows service workers, and
  // the first load now signs in and reloads into the account workspace — a
  // reload Playwright's request routing does not reliably see once a worker
  // controls the page (WebKit especially). The fetch override survives both.
  await installSignedInSession(page.context())
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 45_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

test.describe('enforced CSP: zero violations', () => {
  test.skip(!CSP_RUNNABLE, 'CSP 測試需要本機 build 的 dist/（PLAYWRIGHT_BASE_URL 未設定）')
  // SW 註冊要真的跑，所以這一組不套用全站的 serviceWorkers: 'block'。
  test.use({ baseURL: CSP_URL, serviceWorkers: 'allow' })

  test.beforeEach(async ({ page }) => {
    await collectCspViolations(page)
  })

  test('0. 收集器自我檢查：故意注入 inline script，必須抓到 violation', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => {
      const script = document.createElement('script')
      script.textContent = 'window.__cspSelfCheck = true'
      document.head.appendChild(script)
    })
    await expect
      .poll(async () => (await readCspViolations(page)).length, {
        message: 'securitypolicyviolation 沒有被觸發，後面的 0 違規斷言會失去意義',
        timeout: 10_000,
      })
      .toBeGreaterThan(0)
    const list = await readCspViolations(page)
    expect(list.some((violation) => violation.directive.startsWith('script-src'))).toBe(true)
    console.log(`[csp] 自我檢查抓到 ${list.length} 個故意違規`)
  })

  test('1. 首頁載入與 light/dark 切換（theme-init + localStorage）', async ({ page }) => {
    const guard = await attachConsoleGuard(page)

    await page.goto('/', { waitUntil: 'load' })
    await expect(page.getByRole('heading', { level: 1 })).toContainText('A CV that never')
    await assertNoViolations(page, '首頁載入')

    const toggle = page.locator('button[aria-label^="Switch to "]').first()
    await expect(toggle).toBeVisible()
    const startedDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    )
    await toggle.click()
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.classList.contains('dark')),
      )
      .toBe(!startedDark)
    const stored = await page.evaluate(() => localStorage.getItem('cvbuilder.ui.v1'))
    expect(stored, '主題沒有寫進 localStorage').toContain(!startedDark ? 'dark' : 'light')
    await assertNoViolations(page, '主題切換')

    // 重新載入讓 theme-init.js 依 localStorage 先上色，再切回來一次。
    await page.reload({ waitUntil: 'load' })
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.classList.contains('dark')),
      )
      .toBe(!startedDark)
    await page.locator('button[aria-label^="Switch to "]').first().click()
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.classList.contains('dark')),
      )
      .toBe(startedDark)
    await assertNoViolations(page, '重新載入後主題還原')
    await guard.assertClean('CSP 首頁與主題')
  })

  test('2. /app 載入、建立空白履歷、八個模板各切一次', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await openEditor(page)
    await assertNoViolations(page, '/app 載入')

    // 建立新履歷：TopBar 的版本按鈕 → New blank
    await page.locator('.version-btn').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'New blank', exact: true }).click()
    await expect(page.getByRole('dialog')).toContainText('Untitled Resume')
    await page.getByRole('button', { name: 'Close dialog' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await assertNoViolations(page, '建立空白履歷')

    await page.getByRole('button', { name: 'Design', exact: true }).click()
    await expect(page.getByRole('radiogroup', { name: 'Resume template' })).toBeVisible()
    const preview = page.locator('[aria-label="Resume preview"]')
    for (const template of TEMPLATES) {
      const radio = page.getByRole('radio', { name: template, exact: true })
      await radio.click()
      await expect(radio).toHaveAttribute('aria-checked', 'true')
      await expect(preview.locator('.doc')).toBeVisible()
      await assertNoViolations(page, `模板 ${template}`)
    }

    await guard.assertClean('CSP /app 與模板')
  })

  test('3. 列印面：emulateMedia(print) + CJK 姓名渲染', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await openEditor(page)

    await page.locator('#personal-name').fill(CJK_NAME)
    await page.locator('#personal-headline').fill(CJK_HEADLINE)
    const printRoot = page.locator('.print-root')
    await expect(printRoot).toContainText(CJK_NAME)

    await page.emulateMedia({ media: 'print' })
    await expect(printRoot).toBeVisible()
    await expect(printRoot.getByText(CJK_NAME).first()).toBeVisible()
    await assertNoViolations(page, '列印面渲染')

    await page.emulateMedia({ media: 'screen' })
    await expect(printRoot).toBeHidden()
    await assertNoViolations(page, '回到螢幕')
    await guard.assertClean('CSP 列印面')
  })

  test('4. 匯入 JSON 備份、匯出 JSON 備份', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await openEditor(page)

    await page.getByRole('button', { name: 'Upload PDF' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.locator('#cv-file').setInputFiles({
      name: 'csp-fixture.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(IMPORT_FIXTURE)),
    })
    await expect(dialog.getByText('QA CSP Candidate', { exact: false }).first()).toBeVisible({
      timeout: 20_000,
    })
    await dialog.getByRole('button', { name: /Open draft & continue|Import & save draft/ }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('#personal-name')).toHaveValue('QA CSP Candidate')
    await assertNoViolations(page, '匯入 JSON')

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.locator('.version-btn').click()
    await page.getByRole('button', { name: 'Export JSON', exact: true }).click()
    const download = await downloadPromise
    expect(await download.failure()).toBeNull()
    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(chunk as Buffer)
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      app?: string
      personal?: { fullName?: string }
    }
    expect(parsed.app).toBe('cv-builder')
    expect(parsed.personal?.fullName).toBe('QA CSP Candidate')
    await assertNoViolations(page, '匯出 JSON')
    await guard.assertClean('CSP 匯入與匯出 JSON')
  })

  // 這條要攔 /api/cv 的請求；WebKit 一旦有 service worker 控制頁面，SW 發出的
  // 請求就繞過 Playwright 的 route，所以這一組把 SW 關掉。CSP 標頭照樣生效。
  test.describe('backup crypto on a controlled page', () => {
    test.use({ serviceWorkers: 'block' })

    test('5. 加密備份：在本機加密與解密（Web Crypto，不外傳明文）', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    const passphrase = 'correct horse battery staple'
    let storedCiphertext = ''
    let storedIv = ''
    let storedSalt = ''

    // 只模擬 Worker 的 HTTP 回應；加解密仍是頁面裡真正的 backup-client 與
    // Web Crypto，明文不會出現在任何 request body。
    await page.route('**/api/auth/get-session*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          session: {
            id: 'csp-session',
            userId: 'csp-user',
            expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          user: {
            id: 'csp-user',
            name: 'CSP User',
            email: 'csp@example.com',
            emailVerified: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        }),
      }),
    )
    await page.route('**/api/auth/capabilities', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          providers: { google: false, github: false, linkedin: false },
          magicLink: false,
        }),
      }),
    )
    await page.route('**/api/cv/**', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const method = request.method()

      if (url.pathname === '/api/cv/list') {
        const now = Date.now()
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            documents: storedCiphertext
              ? [
                  {
                    id: 'doc_csp',
                    name: 'Encrypted backup',
                    version: 1,
                    createdAt: now,
                    updatedAt: now,
                    size: storedCiphertext.length,
                  },
                ]
              : [],
            limits: {
              maxDocuments: 10,
              maxDocumentCharacters: 1_200_000,
              maxTotalCharacters: 8_000_000,
            },
            usage: {
              documents: storedCiphertext ? 1 : 0,
              characters: storedCiphertext.length,
            },
            legacyMigration: 'not-needed',
          }),
        })
        return
      }

      if (method === 'PUT') {
        const body = request.postDataJSON() as {
          ciphertext: string
          iv: string
          salt: string
          name: string
        }
        storedCiphertext = body.ciphertext
        storedIv = body.iv
        storedSalt = body.salt
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            id: 'doc_csp',
            updatedAt: Date.now(),
            createdAt: Date.now(),
            version: 1,
            name: body.name,
            usage: { documents: 1, characters: storedCiphertext.length },
          }),
        })
        return
      }
      if (method === 'DELETE') {
        storedCiphertext = ''
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true }),
        })
        return
      }
      if (url.pathname.endsWith('/download')) {
        await route.fulfill(
          storedCiphertext
            ? {
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                  exists: true,
                  id: 'doc_csp',
                  ciphertext: storedCiphertext,
                  iv: storedIv,
                  salt: storedSalt,
                  version: 1,
                  name: 'Encrypted backup',
                  updatedAt: Date.now(),
                }),
              }
            : {
                status: 404,
                contentType: 'application/json',
                body: JSON.stringify({ error: 'No such document.', code: 'not_found' }),
              },
        )
        return
      }
      await route.fulfill({ status: 404, body: '{}' })
    })

    // The account view now lives behind `?manage=1`: a signed-in visitor who
    // lands on plain `/login` is sent to the editor instead.
    await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Encrypted cloud backup' })).toBeVisible()
    await page.getByRole('button', { name: 'New cloud copy' }).click()
    await page.getByPlaceholder('At least 10 characters').fill(passphrase)
    await page.getByPlaceholder('Type it again').fill(passphrase)
    await page.getByRole('button', { name: 'Encrypt & save' }).click()
    await expect(
      page.getByText('Encrypted backup saved. The server only received ciphertext.'),
    ).toBeVisible({ timeout: 30_000 })
    expect(storedCiphertext.length).toBeGreaterThan(100)
    expect(storedCiphertext).not.toContain('Elena')
    expect(storedCiphertext).not.toContain('Marchetti')
    expect(storedCiphertext).not.toContain(passphrase)
    expect(storedSalt.length).toBeGreaterThan(10)
    await assertNoViolations(page, '加密備份（本機加密）')

    await page.getByRole('button', { name: 'Restore' }).click()
    await page.getByPlaceholder('Your passphrase').fill(passphrase)
    await page.getByRole('button', { name: 'Decrypt & restore' }).click()
    await expect(page.getByText(/Restored “.*” and opened it as a new local version\./)).toBeVisible(
      { timeout: 30_000 },
    )
    await assertNoViolations(page, '解密備份（本機解密）')
    await guard.assertClean('CSP 加密備份')
    })
  })

  test('6. 大量 CJK 文字：Noto 子集下載 + 預覽重繪', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    const cjkFonts: string[] = []
    page.on('response', (response) => {
      const url = response.url()
      if (/noto-(sans|serif)-tc.*\.woff2/.test(url)) cjkFonts.push(url)
    })

    await openEditor(page)
    const editor = page.locator('.tiptap').first()
    await editor.click()
    await page.keyboard.insertText(CJK_PASTE)
    await expect(editor).toContainText(CJK_NAME)
    await expect
      .poll(() => cjkFonts.length, { message: '沒有下載 Noto TC 子集', timeout: 20_000 })
      .toBeGreaterThan(0)
    console.log(`[csp] Noto TC 子集請求：${cjkFonts.length} 個`)
    await assertNoViolations(page, '大量 CJK 文字')
    await guard.assertClean('CSP CJK 字型')
  })

  test('7. service worker 註冊與啟用（worker-src self blob:）', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' })
    // registration 在 load 之後才送出，ready 解析時 active 可能還在 activating。
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const reg = await Promise.race([
              navigator.serviceWorker.ready,
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 5_000)),
            ])
            return reg?.active?.state ?? 'none'
          }),
        { message: 'service worker 沒有 activate', timeout: 20_000 },
      )
      .toBe('activated')
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    expect(scope).toContain('127.0.0.1')
    await assertNoViolations(page, 'service worker 註冊')
  })
})
