import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * `public/sw.js` — cache versioning and request routing, without a browser
 * service worker.
 *
 * The worker script is a plain classic script, so it can be run inside a page
 * with `self` and `caches` replaced by recording fakes. That makes the parts
 * the offline e2e cannot reach directly — `activate` deleting old versions,
 * `/sw.js` staying un-cached — cheap to pin, and it keeps them independent of
 * how many deploys the test profile happens to have seen.
 *
 * `tests/e2e/offline-sw.spec.ts` still owns the real behaviour: a warm cache,
 * an offline reload, a second offline tab.
 */

const SW_SOURCE = readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf8')
const CURRENT_CACHE = 'cvbuilder-shell-v2'
/** A deploy older than the current one: `activate` must drop it. */
const OLD_CACHE = 'cvbuilder-shell-v1'
/** Not written by this worker, but still not on the whitelist. */
const FOREIGN_CACHE = 'some-other-app-cache'

interface Report {
  precached: string[]
  deleted: string[]
  remaining: string[]
  skipped: boolean
  claimed: boolean
  intercepted: boolean | null
  body: string | null
  status: number | null
  network: string[]
  stored: string[]
}

interface Scenario {
  /** Cache names already present when this worker activates. */
  existing?: string[]
  /** Which request the fetch handler sees. */
  path?: string
  mode?: string
  /** Emulate no network (fetch rejects). */
  offline?: boolean
  /** Force selected unhashed files out of the cache, as on a first visit. */
  cacheEmpty?: boolean
}

/** Run `public/sw.js` against recording fakes and report what it did. */
async function runWorker(page: Page, scenario: Scenario = {}): Promise<Report> {
  await page.goto('/robots.txt')
  return page.evaluate(
    async ({ src, existing, path, mode, offline, cacheEmpty }) => {
      const report = {
        precached: [] as string[],
        deleted: [] as string[],
        remaining: [] as string[],
        skipped: false,
        claimed: false,
        intercepted: null as boolean | null,
        body: null as string | null,
        status: null as number | null,
        network: [] as string[],
        stored: [] as string[],
      }

      const listeners: Record<string, (event: unknown) => void> = {}
      const origin = 'https://cv-builder.test'
      const present = existing.slice()

      const pathnameOf = (request: unknown): string => {
        const url = typeof request === 'string' ? request : (request as { url: string }).url
        return new URL(url, origin).pathname
      }

      const cacheApi = {
        async keys() {
          return present.slice()
        },
        async delete(name: string) {
          report.deleted.push(name)
          const index = present.indexOf(name)
          if (index >= 0) present.splice(index, 1)
          return true
        },
        async open() {
          return {
            async add(request: string) {
              report.precached.push(pathnameOf(request))
            },
            async put(request: unknown) {
              report.stored.push(pathnameOf(request))
            },
          }
        },
        async match(request: unknown) {
          const path = pathnameOf(request)
          if (cacheEmpty) return undefined
          if (path === '/index.html') {
            return new Response('<!doctype html><title>cached shell</title>', { status: 200 })
          }
          if (path.startsWith('/assets/') || path.startsWith('/fonts/')) {
            return new Response('cached:' + path, { status: 200 })
          }
          if (path === '/theme-init.js' || path === '/manifest.webmanifest') {
            return new Response('cached:' + path, { status: 200 })
          }
          return undefined
        },
      }

      const fakeFetch = async (request: unknown) => {
        report.network.push(pathnameOf(request))
        if (offline) throw new TypeError('Failed to fetch')
        return new Response('network:' + pathnameOf(request), { status: 200 })
      }

      const self = {
        addEventListener(type: string, listener: (event: unknown) => void) {
          listeners[type] = listener
        },
        async skipWaiting() {
          report.skipped = true
        },
        clients: {
          async claim() {
            report.claimed = true
          },
        },
        location: { origin },
      }

      // eslint-disable-next-line no-new-func
      new Function('self', 'caches', 'fetch', src)(self, cacheApi, fakeFetch)

      let installing: Promise<unknown> | undefined
      listeners.install({ waitUntil: (promise: Promise<unknown>) => (installing = promise) })
      await installing

      let activating: Promise<unknown> | undefined
      listeners.activate({ waitUntil: (promise: Promise<unknown>) => (activating = promise) })
      await activating

      report.remaining = present.slice()

      if (path) {
        let responded: Promise<Response> | undefined
        listeners.fetch({
          // A navigate-mode Request cannot be constructed; the handler only
          // reads method, url and mode, so a plain object is enough.
          request: { method: 'GET', url: new URL(path, origin).href, mode },
          respondWith(promise: Promise<Response>) {
            report.intercepted = true
            responded = promise
          },
        })
        if (report.intercepted === null) report.intercepted = false
        if (responded) {
          const response = await responded
          report.status = response.status
          report.body = await response.text()
        }
      }

      return report
    },
    {
      src: SW_SOURCE,
      existing: scenario.existing ?? [OLD_CACHE, CURRENT_CACHE, FOREIGN_CACHE],
      path: scenario.path ?? null,
      mode: scenario.mode ?? 'no-cors',
      offline: scenario.offline ?? false,
      cacheEmpty: scenario.cacheEmpty ?? false,
    },
  )
}

test.describe('service worker shell cache', () => {
  test('the cache name moved past v1', () => {
    expect(SW_SOURCE).toContain(`'${CURRENT_CACHE}'`)
    expect(SW_SOURCE).not.toContain(`'${OLD_CACHE}'`)
  })

  test('install precaches the shell and takes over without a reload', async ({ page }) => {
    const report = await runWorker(page)
    expect(report.precached).toEqual(
      expect.arrayContaining(['/', '/index.html', '/theme-init.js', '/manifest.webmanifest']),
    )
    expect(report.skipped).toBe(true)
    // `skipWaiting` is what makes open tabs move to the new worker on their
    // next navigation; the worker must never reload them itself.
    expect(SW_SOURCE).not.toMatch(/clients\s*\.\s*(matchAll|reload)/)
  })

  test('activate keeps only the current cache', async ({ page }) => {
    const report = await runWorker(page)
    expect(report.deleted.sort()).toEqual([FOREIGN_CACHE, OLD_CACHE].sort())
    expect(report.remaining).toEqual([CURRENT_CACHE])
    expect(report.claimed).toBe(true)
  })

  test('activate does not fail when a stale cache is already gone', async ({ page }) => {
    const report = await runWorker(page, { existing: [CURRENT_CACHE] })
    expect(report.deleted).toEqual([])
    expect(report.remaining).toEqual([CURRENT_CACHE])
  })

  test('the worker script itself is never intercepted', async ({ page }) => {
    const report = await runWorker(page, { path: '/sw.js' })
    expect(report.intercepted).toBe(false)
    expect(report.network).toEqual([])
  })

  test('a navigation is network-first, and falls back to the cached shell offline', async ({
    page,
  }) => {
    const online = await runWorker(page, { path: '/app', mode: 'navigate' })
    expect(online.intercepted).toBe(true)
    expect(online.status).toBe(200)
    expect(online.body).toBe('network:/app')

    const offline = await runWorker(page, { path: '/app', mode: 'navigate', offline: true })
    expect(offline.status).toBe(200)
    expect(offline.body).toContain('cached shell')
  })

  test('hashed assets stay cache-first and are stored on a miss', async ({ page }) => {
    const hit = await runWorker(page, { path: '/assets/index-abc.js' })
    expect(hit.body).toBe('cached:/assets/index-abc.js')
    expect(hit.network).toEqual([])

    const miss = await runWorker(page, { path: '/assets/index-abc.js', cacheEmpty: true })
    expect(miss.body).toBe('network:/assets/index-abc.js')
    expect(miss.stored).toEqual(['/assets/index-abc.js'])
  })

  test('the unhashed public files keep a network-first cache fallback', async ({ page }) => {
    const online = await runWorker(page, { path: '/theme-init.js' })
    expect(online.body).toBe('network:/theme-init.js')
    expect(online.stored).toEqual(['/theme-init.js'])

    const offline = await runWorker(page, { path: '/theme-init.js', offline: true })
    expect(offline.status).toBe(200)
    expect(offline.body).toBe('cached:/theme-init.js')
  })

  test('/api requests are left to the network stack', async ({ page }) => {
    const report = await runWorker(page, { path: '/api/health' })
    expect(report.intercepted).toBe(false)
  })
})
