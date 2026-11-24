import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'

/**
 * M1 ⑨ — the offline shell.
 *
 * The other specs block service workers on purpose (a stale cache makes CI
 * assertions lie). This spec is the one place that turns them on, via
 * `test.use`, so no existing spec changes behaviour.
 *
 * `public/sw.js` contract being tested:
 *   - navigations are network-first, falling back to the cached /index.html
 *   - /assets/ and /fonts/ are cache-first, and successful responses are stored
 *   - the document itself (versions + active id) lives in IndexedDB, so it
 *     must survive a reload with the network down.
 */

test.use({ serviceWorkers: 'allow' })

const CACHE = 'cvbuilder-shell-v1'
const NAME = 'Offline Candidate'
const EDITED = 'Offline Candidate Edited'

interface CacheReport {
  caches: string[]
  total: number
  assets: number
  fonts: number
  hasIndex: boolean
}

async function cacheReport(page: Page): Promise<CacheReport> {
  return page.evaluate(async (cacheName) => {
    const names = await caches.keys()
    if (!names.includes(cacheName)) return { caches: names, total: 0, assets: 0, fonts: 0, hasIndex: false }
    const cache = await caches.open(cacheName)
    const requests = await cache.keys()
    return {
      caches: names,
      total: requests.length,
      assets: requests.filter((request) => new URL(request.url).pathname.startsWith('/assets/')).length,
      fonts: requests.filter((request) => new URL(request.url).pathname.startsWith('/fonts/')).length,
      hasIndex: requests.some((request) => new URL(request.url).pathname === '/index.html'),
    }
  }, CACHE)
}

async function waitForController(page: Page) {
  await page.waitForFunction(
    () => Boolean(navigator.serviceWorker?.controller),
    undefined,
    { timeout: 30_000 },
  )
}

async function openEditor(page: Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  // SW interception adds an extra hop on a cold profile; Chromium occasionally
  // needs longer than the suite default for the lazy /app chunk.
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

async function saveDraft(page: Page) {
  await page.getByRole('button', { name: 'Save draft now' }).click()
  await expect(page.getByText('Draft saved locally.')).toBeVisible({ timeout: 15_000 })
}

async function expectEditorWithName(page: Page, name: string) {
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('#personal-name')).toHaveValue(name, { timeout: 60_000 })
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText(name).first(),
  ).toBeVisible({ timeout: 60_000 })
}

test('⑨ 離線：SW 快取 /app、斷網 reload 仍可編輯、新分頁也可開、復網正常', async ({
  page,
  context,
}) => {
  test.setTimeout(240_000)
  const guard = await attachConsoleGuard(page)

  // 1. Online load, then a second load so the shell controls the page and the
  //    hashed assets are fetched *through* the worker and cached. A first load
  //    alone caches nothing under /assets/ because the worker is not active yet.
  await openEditor(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitForController(page)

  await expect
    .poll(async () => (await cacheReport(page)).assets, { timeout: 60_000 })
    .toBeGreaterThan(0)
  const warm = await cacheReport(page)
  console.log(`[sw] after warm load: ${warm.total} entries (${warm.assets} assets, index=${warm.hasIndex})`)
  expect(warm.hasIndex, 'SW 沒有快取 /index.html，離線導覽就沒有 fallback').toBe(true)

  // 2. Edit and persist before pulling the network.
  await page.locator('#personal-name').fill(NAME)
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText(NAME).first(),
  ).toBeVisible()
  await saveDraft(page)

  // 3. Offline reload of the same tab.
  await context.setOffline(true)
  const reloadStartedAt = Date.now()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expectEditorWithName(page, NAME)
  console.log(`[sw] offline reload served in ${Date.now() - reloadStartedAt} ms`)

  // Still editable offline: store is local, preview reacts.
  await page.locator('#personal-name').fill(EDITED)
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText(EDITED).first(),
  ).toBeVisible()
  await saveDraft(page)

  // 4. A second tab while still offline: same cached shell + same IndexedDB.
  const second = await context.newPage()
  await second.goto('/app', { waitUntil: 'domcontentloaded' })
  await expectEditorWithName(second, EDITED)
  console.log('[sw] second tab opened offline from the cached shell')
  await second.close()

  // 5. Back online: a normal network-first navigation wins again.
  await context.setOffline(false)
  const onlineResponse = await page.reload({ waitUntil: 'domcontentloaded' })
  expect(onlineResponse, '復網後 reload 沒有 response（可能仍由快取回）').not.toBeNull()
  expect(onlineResponse!.status()).toBeLessThan(400)
  await expectEditorWithName(page, EDITED)

  // Collect what the page logged while offline. The behavioural assertions
  // above already passed; this records the network-shaped noise and fails on
  // anything that is not the known, reported SW gap.
  //
  // Known gap (reported, not fixed here — public/sw.js is not ours): the worker
  // caches navigations plus /assets/ and /fonts/. Unhashed public files such as
  // /theme-init.js and /manifest.webmanifest are outside those prefixes, so an
  // offline load fetches them and fails. The app still starts because
  // theme-init is only the pre-paint theme hint.
  // Chromium says ERR_INTERNET_DISCONNECTED, WebKit says "encountered an
  // internal error"; both point at one of two uncached public files.
  const KNOWN_OFFLINE_GAP =
    /(?:theme-init\.js|manifest\.webmanifest)[\s\S]*(?:ERR_INTERNET_DISCONNECTED|internal error)|(?:ERR_INTERNET_DISCONNECTED|internal error)[\s\S]*(?:theme-init\.js|manifest\.webmanifest)/i
  const unexpectedConsole = guard.consoleErrors.filter((line) => !KNOWN_OFFLINE_GAP.test(line))
  const loggedGap = guard.consoleErrors.filter((line) => KNOWN_OFFLINE_GAP.test(line))
  if (loggedGap.length > 0) {
    console.log(`[sw] known gap (uncached public file): ${loggedGap.join(' | ')}`)
  }
  const rejections = await page.evaluate(
    () => (window as unknown as { __qaRejections?: string[] }).__qaRejections ?? [],
  )
  expect(guard.pageErrors, '⑨ 離線：未捕捉例外').toEqual([])
  expect(unexpectedConsole, '⑨ 離線：非已知缺口的 console.error').toEqual([])
  expect(rejections, '⑨ 離線：未處理的 promise rejection').toEqual([])
})
