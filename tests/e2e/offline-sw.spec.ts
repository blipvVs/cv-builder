import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { installSignedInSession } from '../support/session'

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
 *   - /theme-init.js and /manifest.webmanifest are network-first with a cache
 *     fallback, precached at install, so an offline load keeps the theme and
 *     the manifest
 *   - the document itself (versions + active id) lives in IndexedDB, so it
 *     must survive a reload with the network down.
 */

test.use({ serviceWorkers: 'allow' })

const CACHE = 'cvbuilder-shell-v2'
const NAME = 'Offline Candidate'
const EDITED = 'Offline Candidate Edited'

interface CacheReport {
  caches: string[]
  total: number
  assets: number
  fonts: number
  hasIndex: boolean
  publicFiles: string[]
}

async function cacheReport(page: Page): Promise<CacheReport> {
  return page.evaluate(async (cacheName) => {
    const names = await caches.keys()
    if (!names.includes(cacheName)) {
      return { caches: names, total: 0, assets: 0, fonts: 0, hasIndex: false, publicFiles: [] }
    }
    const cache = await caches.open(cacheName)
    const requests = await cache.keys()
    const pathnames = requests.map((request) => new URL(request.url).pathname)
    return {
      caches: names,
      total: requests.length,
      assets: pathnames.filter((path) => path.startsWith('/assets/')).length,
      fonts: pathnames.filter((path) => path.startsWith('/fonts/')).length,
      hasIndex: pathnames.includes('/index.html'),
      publicFiles: pathnames.filter(
        (path) => path === '/theme-init.js' || path === '/manifest.webmanifest',
      ),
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
  // Context-level, answered inside the page: Playwright routing misses
  // requests on a SW-controlled page, and the offline reload must still find
  // a session, which the static preview cannot provide.
  await installSignedInSession(context)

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
  // `activate` keeps only the current version, so nothing older can serve this
  // shell. A second name here means a stale cache survived an upgrade.
  expect(warm.caches, 'activate 後仍有舊版快取').toEqual([CACHE])
  expect(warm.hasIndex, 'SW 沒有快取 /index.html，離線導覽就沒有 fallback').toBe(true)
  expect(
    warm.publicFiles,
    'SW 沒有 precache /theme-init.js 與 /manifest.webmanifest',
  ).toEqual(expect.arrayContaining(['/theme-init.js', '/manifest.webmanifest']))

  // 2. Edit and persist before pulling the network.
  await page.locator('#personal-name').fill(NAME)
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText(NAME).first(),
  ).toBeVisible()
  await saveDraft(page)

  // Dark theme before going offline: theme-init.js reads this from
  // localStorage on the next document start, so an uncached copy shows up as a
  // visible flash and as a failed request below.
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(true)

  // 3. Offline reload of the same tab.
  await context.setOffline(true)
  const reloadStartedAt = Date.now()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expectEditorWithName(page, NAME)
  console.log(`[sw] offline reload served in ${Date.now() - reloadStartedAt} ms`)

  // The two unhashed public files used to 404 offline (ERR_INTERNET_DISCONNECTED
  // in Chromium, "internal error" in WebKit). Now they must come from the SW
  // cache: assert the real response, not just the absence of an error.
  const offlinePublicFiles = await page.evaluate(async () => {
    const result: Record<string, { status: number; ok: boolean; body: string }> = {}
    for (const path of ['/theme-init.js', '/manifest.webmanifest']) {
      try {
        const response = await fetch(path)
        result[path] = { status: response.status, ok: response.ok, body: await response.text() }
      } catch {
        result[path] = { status: 0, ok: false, body: '' }
      }
    }
    return result
  })
  expect(offlinePublicFiles['/theme-init.js'].ok, '離線時 theme-init.js 取不到').toBe(true)
  expect(offlinePublicFiles['/theme-init.js'].body).toContain('cvbuilder.ui.v1')
  expect(offlinePublicFiles['/manifest.webmanifest'].ok, '離線時 manifest.webmanifest 取不到').toBe(true)
  expect(() => JSON.parse(offlinePublicFiles['/manifest.webmanifest'].body)).not.toThrow()
  // The pre-paint hint itself: dark is restored without waiting for the bundle.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(true)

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

  // Nothing is excused any more: the two public files used to be the only
  // offline failures, and they now come from the worker's cache.
  const rejections = await page.evaluate(
    () => (window as unknown as { __qaRejections?: string[] }).__qaRejections ?? [],
  )
  expect(guard.pageErrors, '⑨ 離線：未捕捉例外').toEqual([])
  expect(guard.consoleErrors, '⑨ 離線：console.error（含 theme-init／manifest）').toEqual([])
  expect(rejections, '⑨ 離線：未處理的 promise rejection').toEqual([])
})
