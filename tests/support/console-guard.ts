import { expect, type Page } from '@playwright/test'

/**
 * Console 守門員：每一條 smoke / E2E 都要掛。
 *
 * 抓三種東西：
 *   - console.error / console.warn? 只抓 error（warn 太多第三方噪音）
 *   - 未捕捉例外（pageerror）
 *   - 未處理的 promise rejection（window.unhandledrejection）
 *
 * 唯一允許的例外：`/api/auth/*`。preview / 靜態站沒有 auth Worker，
 * 前端已經把「auth server 不在」畫成 UI 狀態，但 better-auth client 仍會
 * 留下網路層錯誤。正式站有 Worker，這個例外在 production 不該出現——
 * 所以它是「preview 專用白名單」，不是一般性放寬。
 */
const AUTH_WORKER_ABSENT = /\/api\/auth\//i

/**
 * Cloudflare's edge adds RUM and a challenge bootstrap. Those are not our
 * scripts and their console noise is not a regression; the CSP policy allows
 * the RUM origins and intentionally blocks the inline challenge bootstrap
 * (docs/CSP.md §9). Local previews never load them.
 */
const CLOUDFLARE_INJECTED =
  /cloudflareinsights\.com|\/cdn-cgi\/challenge-platform\/|static\.cloudflareinsights\.com/i

/**
 * The AdSense loader is in `index.html` for every page. `/app` is served with a
 * CSP that blocks it on purpose (docs/CSP.md §10), so the browser logs one
 * "Refused to load the script" error there — the intended state, not a
 * regression. Everything else still has to be clean.
 */
const ADSENSE_BLOCKED = /pagead2\.googlesyndication\.com/i

function isIgnoredNoise(text: string, location: string) {
  return AUTH_WORKER_ABSENT.test(text) || AUTH_WORKER_ABSENT.test(location) ||
    CLOUDFLARE_INJECTED.test(text) || CLOUDFLARE_INJECTED.test(location) ||
    ADSENSE_BLOCKED.test(text) || ADSENSE_BLOCKED.test(location)
}

/**
 * Google's ad network, reached only from the marketing and legal pages.
 *
 * Tests answer it with an inert stub: CI and offline runs must not depend on
 * Google being reachable, and the suite should not send page URLs to an ad
 * network. The stub only provides the queue the page pushes into, so no
 * creative, frame or beacon is ever created.
 */
const AD_NETWORK =
  /^https:\/\/(?:[a-z0-9-]+\.)*(?:googlesyndication\.com|doubleclick\.net|adtrafficquality\.google|googletagservices\.com|adservice\.google\.com|fundingchoicesmessages\.google\.com)\//i

export async function stubAdNetwork(page: Page) {
  await page.route(AD_NETWORK, (route) => {
    if (route.request().resourceType() === 'script') {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: 'window.adsbygoogle = window.adsbygoogle || [];',
      })
    }
    return route.fulfill({ status: 204, body: '' })
  })
}

export interface PageGuard {
  consoleErrors: string[]
  pageErrors: string[]
  rejections: string[]
  assertClean(context: string): Promise<void>
}

function describe(message: string, location: string) {
  return location ? `${message}  @ ${location}` : message
}

export async function attachConsoleGuard(page: Page): Promise<PageGuard> {
  // Registered before the first goto: the ad loader is in index.html on every
  // page, so this has to be in place before the document is fetched.
  await stubAdNetwork(page)

  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const rejections: string[] = []
  const seen = new Set<string>()

  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    const location = message.location()?.url ?? ''
    if (isIgnoredNoise(text, location)) return
    const line = describe(text, location)
    if (seen.has(line)) return
    seen.add(line)
    consoleErrors.push(line)
  })

  page.on('pageerror', (error) => {
    const line = error.stack || error.message
    if (isIgnoredNoise(line, '')) return
    pageErrors.push(line)
  })

  // addInitScript 必須在第一次 goto 之前執行。
  await page.addInitScript(() => {
    const bucket: string[] = []
    Object.defineProperty(window, '__qaRejections', { value: bucket, configurable: true })
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason
      bucket.push(
        reason && typeof reason === 'object' && 'stack' in reason
          ? String((reason as Error).stack)
          : String(reason),
      )
    })
  })

  return {
    consoleErrors,
    pageErrors,
    rejections,
    async assertClean(context: string) {
      const collected = await page
        .evaluate(() => (window as unknown as { __qaRejections?: string[] }).__qaRejections ?? [])
        .catch(() => [] as string[])
      rejections.push(
        ...collected.filter((line) => !isIgnoredNoise(line, '') && !rejections.includes(line)),
      )

      expect
        .soft(pageErrors, `${context}：未捕捉例外`)
        .toEqual([])
      expect
        .soft(consoleErrors, `${context}：console.error`)
        .toEqual([])
      expect
        .soft(rejections, `${context}：未處理的 promise rejection`)
        .toEqual([])
    },
  }
}
