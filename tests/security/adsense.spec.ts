import { expect, test, type Page } from '@playwright/test'
import { stubAdNetwork } from '../support/console-guard'
import { installSignedInSession } from '../support/session'
import {
  CSP_RUNNABLE,
  CSP_URL,
  collectCspViolations,
  describeViolation,
  readCspViolations,
} from '../support/csp'

/**
 * AdSense 上線的兩半，一起驗：
 *
 *   1. 行銷／法律頁：HTML 有 loader（Google 審核看得到），CSP 放行，
 *      廣告單元有 push 進 `adsbygoogle`。
 *   2. 編輯器（`/app*`、`/editor*`）：HTML 一樣有 loader，但 CSP 在瀏覽器層
 *      擋掉，**對 Google 0 請求**、`window.adsbygoogle` 不存在。CV 不會被
 *      廣告程式讀到，這是這輪最重要的斷言。
 *
 * 這一支刻意**不用** `attachConsoleGuard()`：它會 `stubAdNetwork()` 把廣告
 * 網路換成假回應，那就驗不到「真的有沒有發請求」。需要廣告 stub 的案例自己
 * 呼叫，順序在第一次 goto 之前。
 *
 * 跑的是 `tests/support/csp-server.mjs`（讀 `public/_headers` 的真實
 * response header），不是 vite preview：preview 不送 CSP，`/app` 在那裡
 * 本來就會載入廣告，驗不出東西。真正邊界（Cloudflare assets 層）的 header
 * 另外用 wrangler dev 實測，結果寫在 `.handoff/qa-adsense.md`。
 */

/** 廣告網絡主機（含 AdSense loader、廣告 iframe、sodar 回報、同意訊息）。 */
const AD_HOST =
  /^(?:[a-z0-9-]+\.)*(?:googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|googletagservices\.com|googleadservices\.com|adservice\.google\.com|fundingchoicesmessages\.google\.com)$/i

/** 審查要求也要看的 `www.google.com`（AdSense 用它做部分判定）。 */
const GOOGLE_ADS_PATH = /^https:\/\/www\.google\.com\/(?:ads|pagead|recaptcha|_\/scs)/i

function isAdRequest(rawUrl: string) {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return false
  }
  if (!/^https?:$/.test(url.protocol)) return false
  return AD_HOST.test(url.hostname) || GOOGLE_ADS_PATH.test(rawUrl)
}

const ADSENSE_LOADER = 'adsbygoogle.js?client=ca-pub-7950600836091508'
const AD_CLIENT = 'ca-pub-7950600836091508'
const ADS_TXT = 'google.com, pub-7950600836091508, DIRECT, f08c47fec0942fa0'

/** `script-src` 的值，用來確認「放行」與「沒有 unsafe-inline」是同一條政策。 */
function scriptSrc(policy: string) {
  const directive = policy
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('script-src'))
  return directive ?? ''
}

async function openEditor(page: Page, path: string) {
  await installSignedInSession(page.context())
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 45_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

test.describe('AdSense 分流', () => {
  test.skip(!CSP_RUNNABLE, '需要本機 build 的 dist/ 與 csp-server（PLAYWRIGHT_BASE_URL 未設定）')

  test.describe('編輯器：loader 在 HTML 裡，但對 Google 0 請求', () => {
    test.use({ baseURL: CSP_URL, serviceWorkers: 'block' })

    for (const path of ['/app', '/app/doc/1', '/editor', '/editor/doc/1']) {
      test(`${path} 對廣告網絡 0 請求`, async ({ page }) => {
        // Playwright 會為「被 CSP 擋下的嘗試」也送 request 事件，但緊接著
        // requestfailed 的 errorText 是 `csp`——它沒有離開瀏覽器。所以這裡
        // 分兩層記：每一次嘗試，以及它是否真的送出去。
        const adAttempts: Array<{ url: string; request: unknown; blocked: boolean }> = []
        page.on('request', (request) => {
          if (isAdRequest(request.url())) {
            adAttempts.push({ url: request.url(), request, blocked: false })
          }
        })
        page.on('requestfailed', (request) => {
          const attempt = adAttempts.find((entry) => entry.request === request)
          if (attempt) attempt.blocked = (request.failure()?.errorText ?? '') === 'csp'
        })
        page.on('response', (response) => {
          const attempt = adAttempts.find((entry) => entry.request === response.request())
          if (attempt) attempt.blocked = false
        })

        await collectCspViolations(page)
        await openEditor(page, path)

        // loader 是 async 的，被擋下時不會有 request，但也不會永遠「剛好還沒跑」。
        // 給它足夠時間；真的漏擋，這裡會出現 pagead2 的請求。
        await page.waitForTimeout(2_500)

        // 1) 這段 HTML 真的有 loader（Google 審核抓的是這個，不是 JS 注入）。
        const html = await page.content()
        expect(
          html.includes(ADSENSE_LOADER),
          `${path} 的 HTML 沒有 AdSense loader——審核會退回「找不到程式碼」`,
        ).toBe(true)

        // 2) 沒有請求真的送出去。含 loader 本身、廣告 iframe、sodar 回報、
        //    同意訊息；每一次嘗試都必須是 CSP 擋掉的，不能有一個到達 Google。
        const sent = adAttempts.filter((attempt) => !attempt.blocked)
        expect(sent.map((attempt) => attempt.url), `${path} 對廣告網絡發出了請求（CV 會被讀）`).toEqual([])

        // 3) loader 沒有執行，佇列不存在。
        expect(
          await page.evaluate(() => (window as unknown as { adsbygoogle?: unknown }).adsbygoogle),
          `${path} 上 window.adsbygoogle 存在，代表廣告程式已經跑起來`,
        ).toBeUndefined()

        // 4) 而且擋下來的理由必須是 CSP，不是「剛好沒載入」。
        const violations = (await readCspViolations(page)).filter(
          (violation) =>
            violation.directive.startsWith('script-src') &&
            (violation.blockedURI || '').includes('pagead2.googlesyndication.com'),
        )
        expect(
          violations.length,
          `${path} 沒有出現 AdSense 的 script-src 違規，CSP 可能沒有套用`,
        ).toBe(1)
        console.log(
          `[adsense] ${path}: 0 送出，${adAttempts.length} 次嘗試全被 CSP 擋下（violation ${violations.length} 筆）`,
        )
      })
    }
  })

  test.describe('行銷與法律頁：loader 放行、廣告單元有 push', () => {
    test.use({ baseURL: CSP_URL, serviceWorkers: 'block' })

    for (const path of ['/', '/terms', '/privacy', '/contact']) {
      test(`${path} 載入 AdSense 且沒有 CSP 違規`, async ({ page }) => {
        await stubAdNetwork(page)
        await collectCspViolations(page)

        const response = await page.goto(path, { waitUntil: 'load' })
        expect(response?.status(), `${path} 沒有回 200`).toBe(200)

        // 伺服器送出的就是站台政策：script-src 放行 pagead2，且沒有 unsafe-inline。
        const csp = response?.headers()['content-security-policy'] ?? ''
        expect(scriptSrc(csp), `${path} 的 script-src 沒有放行 AdSense`).toContain(
          'https://pagead2.googlesyndication.com',
        )
        expect(scriptSrc(csp), `${path} 的 script-src 含 unsafe-inline`).not.toContain(
          "'unsafe-inline'",
        )

        await expect(
          page.locator(`script[src*="${ADSENSE_LOADER}"]`),
          `${path} 的 HTML 沒有 AdSense loader`,
        ).toHaveCount(1)

        // LandingPage / LegalPage 各掛 1 個單元；沒有掛就等於有 loader 也不會出廣告。
        await expect(page.locator('.adsbygoogle')).toHaveCount(1)
        await expect(page.locator('.adsbygoogle')).toHaveAttribute('data-ad-client', AD_CLIENT)

        await expect
          .poll(
            () =>
              page.evaluate(
                () => (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle?.length ?? -1,
              ),
            { message: `${path} 的 AdSlot 沒有 push 進 adsbygoogle`, timeout: 10_000 },
          )
          .toBeGreaterThan(0)

        const violations = (await readCspViolations(page)).filter(
          (violation) => !/cloudflareinsights\.com/i.test(violation.blockedURI || ''),
        )
        expect(
          violations.map(describeViolation),
          `${path} 在放行 AdSense 後出現 CSP 違規`,
        ).toEqual([])
      })
    }
  })

  test.describe('header 分流（csp-server 依 _headers 產生的真實 response header）', () => {
    test.use({ baseURL: CSP_URL })

    test('站台頁放行 AdSense，編輯器路徑只有一條嚴格政策', async ({ request }) => {
      for (const path of ['/', '/login', '/support', '/terms']) {
        const response = await request.get(path)
        expect(response.status(), `${path} 沒有回 200`).toBe(200)
        const csp = response.headers()['content-security-policy'] ?? ''
        expect(scriptSrc(csp), `${path} 應該走站台政策`).toContain(
          'https://pagead2.googlesyndication.com',
        )
        expect(scriptSrc(csp), `${path} 不該有 unsafe-inline`).not.toContain("'unsafe-inline'")
        // 兩條規則都被套用又沒 detach 時，Cloudflare 會逗號合併成兩條政策。
        expect(csp.split('default-src').length - 1, `${path} 拿到合併後的兩條 CSP`).toBe(1)
      }

      for (const path of ['/app', '/app/', '/app/doc/1', '/editor', '/editor/doc/1']) {
        const response = await request.get(path)
        expect(response.status(), `${path} 沒有回 200`).toBe(200)
        const csp = response.headers()['content-security-policy'] ?? ''
        expect(csp, `${path} 的 CSP 是空的`).toContain("default-src 'self'")
        expect(csp, `${path} 的嚴格政策漏了 AdSense 來源`).not.toMatch(
          /googlesyndication|doubleclick|adtrafficquality|google\.com/i,
        )
        expect(scriptSrc(csp), `${path} 的 script-src 被放寬`).not.toContain("'unsafe-inline'")
        expect(csp.split('default-src').length - 1, `${path} 拿到合併後的兩條 CSP`).toBe(1)

        const reportOnly = response.headers()['content-security-policy-report-only'] ?? ''
        expect(reportOnly, `${path} 的 Report-Only 放行了 AdSense`).not.toMatch(
          /googlesyndication|doubleclick|adtrafficquality/i,
        )
      }
    })

    test('/ads.txt 回 200 且內容正確', async ({ request }) => {
      const response = await request.get('/ads.txt')
      expect(response.status()).toBe(200)
      expect((await response.text()).trim()).toBe(ADS_TXT)
    })
  })
})
