import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { attachConsoleGuard } from '../support/console-guard'
import {
  stubAuthCapabilities,
  stubSignedInSession,
  stubSignedOutSession,
} from '../support/session'
import { SITE_ORIGIN } from '../../src/lib/site'

/**
 * Route smoke — 只驗「這條路由真的渲染出東西，而且前端沒有爆」。
 *
 * 路由來源：src/Root.tsx（實查，不是猜的）。
 *   /         LandingPage
 *   /app      EditorApp（lazy；/editor 是別名，不在這條 smoke 的範圍）
 *   /login    LoginPage
 *   /privacy  LegalPage(kind="privacy")
 *   /terms    LegalPage(kind="terms")
 */

interface RouteCase {
  path: string
  name: string
  title: RegExp
  /** Canonical URL the route must advertise, or null when it is noindex. */
  canonical: string | null
  /** 一定要看得到的東西：heading 或 landmark。 */
  expectVisible: (page: Page) => Promise<void>
}

/** 版本號的來源是 package.json（見 src/lib/version.ts），不寫死。 */
const PKG = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { version: string }

/**
 * The About page and the ten guides are generated from the reviewed manifest,
 * so a new guide cannot be added to the site without a smoke case. The manifest
 * is read as data here because the test tsconfig does not import JSON modules.
 */
interface ContentManifestPage {
  route: string
  kind: string
  title: string
  h1: string
}

const CONTENT = JSON.parse(
  readFileSync(new URL('../../content/manifest.json', import.meta.url), 'utf8'),
) as { pages: ContentManifestPage[] }

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const CONTENT_ROUTES: RouteCase[] = CONTENT.pages.map((entry) => ({
  path: entry.route,
  name: entry.kind,
  title: new RegExp(escapeRegExp(entry.title)),
  canonical: `${SITE_ORIGIN}${entry.route}`,
  expectVisible: async (page) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(entry.h1)
    // Every content page must offer a way into the editor.
    await expect(page.locator('a[href="/app"]').first()).toBeVisible()
  },
}))

const ROUTES: RouteCase[] = [
  {
    path: '/',
    name: 'landing',
    title: /cv-builder/i,
    canonical: `${SITE_ORIGIN}/`,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'A CV that never',
      )
      // 主要 CTA 必須能把人帶進編輯器。
      await expect(page.locator('a[href="/app"]').first()).toBeVisible()
    },
  },
  {
    path: '/app',
    name: 'editor (guest)',
    title: /cv-builder/i,
    canonical: null,
    expectVisible: async (page) => {
      // v0.4: no sign-in wall and no draft cap. A signed-out visitor edits as
      // many CVs as the browser can store, and the top bar names the count.
      await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('editor-sign-in-wall')).toHaveCount(0)
      await expect(page.locator('#personal-name')).toBeVisible()
      await expect(page.getByTestId('app-version')).toHaveText(`v${PKG.version}`)
      await expect(page.getByTestId('draft-count')).toContainText(/\d+ CVs?/)
      await expect(page.getByTestId('draft-count')).not.toContainText('/')
    },
  },
  {
    path: '/login',
    name: 'login',
    title: /sign in/i,
    canonical: null,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        /Sign in to cv-builder/,
      )
      // The copy says the editor needs no account and that there is no CV
      // limit; it must not claim the editor is locked behind a login.
      await expect(
        page.getByText(/The editor opens without an account, with room for as many CVs/i),
      ).toBeVisible()
    },
  },
  {
    path: '/privacy',
    name: 'privacy',
    title: /privacy/i,
    canonical: `${SITE_ORIGIN}/privacy`,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Privacy Policy/)
      // 法律頁不能是空殼：至少三段實質內容。
      expect(await page.locator('main p').count()).toBeGreaterThanOrEqual(3)
      // 營運主體與準據地必須出現；沒有公司名等於沒有告訴使用者「we」是誰。
      await expect(page.locator('main')).toContainText('LocalCVBuilder')
      await expect(page.locator('main')).toContainText('Hong Kong Special Administrative Region')
      // 對外信箱必須是網域信箱，不能退回個人 Gmail。
      await expect(page.locator('main')).toContainText('hello@localcvbuilder.com')
      await expect(page.locator('main')).toContainText('security@localcvbuilder.com')
      expect(await page.getByText('blipvvs@gmail.com').count()).toBe(0)
      // 生效日要與條款頁一致（同一常數）。
      await expect(page.locator('.site-eyebrow').first()).toHaveText(
        /Effective 1 December 2026/,
      )
    },
  },
  {
    path: '/terms',
    name: 'terms',
    title: /terms/i,
    canonical: `${SITE_ORIGIN}/terms`,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Terms of Service/)
      expect(await page.locator('main p').count()).toBeGreaterThanOrEqual(3)
      await expect(page.locator('main')).toContainText('LocalCVBuilder')
      await expect(page.locator('main')).toContainText(
        'governed by the laws of the Hong Kong Special Administrative Region',
      )
      await expect(page.locator('.site-eyebrow').first()).toHaveText(
        /Effective 1 December 2026/,
      )
    },
  },
  {
    path: '/contact',
    name: 'contact',
    title: /contact/i,
    canonical: `${SITE_ORIGIN}/contact`,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Contact/)
      await expect(page.locator('main')).toContainText('LocalCVBuilder')
      await expect(page.locator('main')).toContainText('hello@localcvbuilder.com')
      await expect(page.locator('main')).toContainText('security@localcvbuilder.com')
      expect(await page.getByText('blipvvs@gmail.com').count()).toBe(0)
    },
  },
]

// The About page and the ten guides (content/manifest.json), in manifest order.
ROUTES.push(...CONTENT_ROUTES)

for (const route of ROUTES) {
  test(`smoke: ${route.path} (${route.name}) 渲染且 console 乾淨`, async ({ page }) => {
    const guard = await attachConsoleGuard(page)

    const response = await page.goto(route.path, { waitUntil: 'domcontentloaded' })
    expect(response, `${route.path} 沒有任何 response`).not.toBeNull()
    expect(response!.status(), `${route.path} HTTP status`).toBeLessThan(400)

    await route.expectVisible(page)
    await expect(page).toHaveTitle(route.title)

    // `index.html` is shared by every route, so each page rewrites the head.
    // Without that, /app and /login would advertise the landing page as their
    // canonical and ask crawlers to index a private editor.
    const canonical = page.locator('link[rel="canonical"]')
    const robots = page.locator('meta[name="robots"]')
    if (route.canonical) {
      await expect(canonical).toHaveAttribute('href', route.canonical)
      await expect(robots).toHaveAttribute('content', 'index, follow')
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
        'content',
        route.canonical,
      )
    } else {
      await expect(canonical).toHaveCount(0)
      await expect(page.locator('meta[property="og:url"]')).toHaveCount(0)
      await expect(robots).toHaveAttribute('content', 'noindex, follow')
    }

    // 畫面真的不是空白：body 至少有一段可見文字。
    const bodyText = await page.locator('body').innerText()
    expect(bodyText.trim().length, `${route.path} body 是空的`).toBeGreaterThan(40)

    await guard.assertClean(`smoke ${route.path}`)
  })
}

/**
 * The content round added two crawler rules that the per-route loop cannot
 * express: a slug nobody wrote must never look indexable, and the guide index
 * must advertise itself rather than the landing page.
 */
test.describe('guides metadata', () => {
  test('an unknown guide slug renders the 404 page and stays out of the index', async ({
    page,
  }) => {
    const guard = await attachConsoleGuard(page)
    await page.goto('/guides/does-not-exist', { waitUntil: 'domcontentloaded' })

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)

    await guard.assertClean('unknown guide slug')
  })

  test('the guide index canonical points at /guides', async ({ page }) => {
    await page.goto('/guides', { waitUntil: 'domcontentloaded' })

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('CV writing guides')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE_ORIGIN}/guides`,
    )
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
  })
})

/**
 * `/login` changes shape with what the Worker reports. The old smoke test
 * asserted `#auth-email` unconditionally, which fails on any deployment
 * without a mail provider — the exact state of the public beta. Ask the
 * server what is available and pin that, instead of assuming a configuration.
 */interface AuthCapabilities {
  providers?: Record<string, boolean>
  magicLink?: boolean
}

async function readCapabilities(
  request: APIRequestContext,
): Promise<AuthCapabilities | null> {
  try {
    const response = await request.get('/api/auth/capabilities')
    if (!response.ok()) return null
    if (!(response.headers()['content-type'] ?? '').includes('application/json')) return null
    return (await response.json()) as AuthCapabilities
  } catch {
    // Local preview serves dist only, so there is no JSON API to ask.
    return null
  }
}

test.describe('login page against the configured auth providers', () => {
  test('offers a real next step and no operator instructions', async ({ page, request }) => {
    const guard = await attachConsoleGuard(page)
    const capabilities = await readCapabilities(request)

    await page.goto('/login', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Sign in to cv-builder/)

    const body = page.locator('body')

    // A signed-out visitor must not be told an account is required: the page
    // says the editor has room for as many CVs as the browser can store and
    // offers the editor directly as well as the way back to the site.
    await expect(
      page.getByText(/The editor opens without an account, with room for as many CVs/i),
    ).toBeVisible()
    const straightToEditor = page.locator('a[href="/app"]')
    await expect(straightToEditor).toHaveCount(1)
    await expect(straightToEditor).toHaveText(/Open the editor/i)

    if (capabilities?.magicLink === true) {
      await expect(page.locator('#auth-email')).toBeVisible()
    } else {
      await expect(page.locator('#auth-email')).toHaveCount(0)
    }

    if (capabilities) {
      for (const provider of ['google', 'github', 'linkedin'] as const) {
        const button = page.getByRole('button', {
          name: new RegExp(`Continue with ${provider}`, 'i'),
        })
        if (capabilities.providers?.[provider] === true) {
          await expect(button, `${provider} 已設定卻沒有按鈕`).toHaveCount(1)
        } else {
          await expect(button, `${provider} 未設定卻露出按鈕`).toHaveCount(0)
        }
      }

      const anyConfigured =
        Object.values(capabilities.providers ?? {}).some(Boolean) ||
        capabilities.magicLink === true
      if (!anyConfigured) {
        await expect(body).toContainText(/Sign-in is unavailable right now/i)
      }
    }

    // Read after the capability-dependent branch has settled, otherwise the
    // notice that carries the strings may not be rendered yet.
    const text = await body.innerText()
    // A public page must never tell a visitor which variable an operator
    // forgot: no secret names, CLI commands or "the Worker".
    expect(text).not.toMatch(/RESEND_API_KEY|EMAIL_FROM|auth Worker|wrangler|npm run/i)

    await guard.assertClean('login configured-state')
  })
})

/**
 * `/app` is the guest editor in v0.4: everyone may edit local CVs with no
 * account and no draft limit; an account only changes which local workspace is
 * open. The preview has no auth Worker, so each state is produced by answering
 * `/api/auth/get-session` the way the Worker would — no skip, no env flag.
 */
test.describe('editor access gate', () => {
  const GOOGLE_ONLY = {
    providers: { google: true, github: false, linkedin: false },
    magicLink: false,
  }

  /** The guest workspace is mounted: no wall, no account data. */
  async function expectGuestEditor(page: Page) {
    await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('#personal-name')).toBeVisible()
    await expect(page.getByTestId('editor-sign-in-wall')).toHaveCount(0)
  }

  test('signed out: the one-CV editor opens, with no wall', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await stubSignedOutSession(page)
    await stubAuthCapabilities(page, GOOGLE_ONLY)

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expectGuestEditor(page)
    // The sign-in offer is a top-bar link, so it never blocks the page.
    await expect(page.getByRole('link', { name: /^Guest$/ }).first()).toBeVisible()

    const text = await page.locator('body').innerText()
    expect(text).not.toMatch(/RESEND_API_KEY|EMAIL_FROM|auth Worker|wrangler|npm run/i)

    await guard.assertClean('editor guest')
  })

  test('signed out: a deep /app path also opens the guest editor', async ({ page }) => {
    await stubSignedOutSession(page)
    await stubAuthCapabilities(page, GOOGLE_ONLY)

    await page.goto('/app/deep/path?next=%2Fapp', { waitUntil: 'domcontentloaded' })

    await expectGuestEditor(page)
  })

  test('signed in: the workspace renders as before', async ({ page }) => {
    const guard = await attachConsoleGuard(page)
    await stubSignedInSession(page)

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
    await expect(page.getByTestId('download-pdf')).toBeVisible()
    await expect(page.locator('#personal-name')).toBeVisible()
    await expect(page.getByTestId('editor-sign-in-wall')).toHaveCount(0)

    // Still private: the editor must not advertise the landing canonical.
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )

    await guard.assertClean('editor signed in')
  })

  test('while the session is pending only the boot screen shows', async ({ page }) => {
    // Delay the answer so the pending state is observable instead of a race:
    // the workspace must not exist during it, not even for one frame.
    await page.route('**/api/auth/get-session*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: 'null',
      })
    })

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expect(page.getByRole('status')).toContainText('Opening your local workspace')
    expect(await page.locator('.stage').count()).toBe(0)
    expect(await page.locator('#personal-name').count()).toBe(0)

    // No session: the guest workspace opens once the answer arrives.
    await expectGuestEditor(page)
  })

  test('signing out returns to the landing page', async ({ page }) => {
    await stubSignedInSession(page)
    await page.route('**/api/auth/sign-out', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
    )

    // The account view is where the sign-out button lives now.
    await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Your account/)

    // Registered last so it wins for the document load after sign-out: the
    // session check must come back empty, exactly like the real Worker.
    await stubSignedOutSession(page)

    await page.getByRole('button', { name: 'Sign out' }).click()
    // v0.4: signing out leaves the editor for the public landing page. The
    // guest workspace is still in this browser for next time, but it is not
    // opened behind the person's back.
    await page.waitForURL((url) => url.pathname === '/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('A CV that never')
    await expect(page.locator('.stage')).toHaveCount(0)

    // Signing out must not keep the account's workspace hint around.
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('cvbuilder.session-hint.v1')))
      .toBeNull()
  })

  test('offline: a confirmed sign-in still opens the local editor', async ({ page }) => {
    // The document lives in this browser, so losing the network must not lock
    // the owner out of it. Per-account storage means the hint must name the
    // account: without it there is no workspace to open.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'onLine', { get: () => false })
      try {
        window.localStorage.setItem(
          'cvbuilder.session-hint.v1',
          JSON.stringify({
            email: 'qa@localcvbuilder.test',
            userId: 'stub-user',
            confirmedAt: Date.now(),
          }),
        )
      } catch {
        /* storage disabled: the test then fails when the editor does not open */
      }
    })
    await page.route('**/api/auth/get-session*', (route) => route.abort())

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expect(page.locator('.stage')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('#personal-name')).toBeVisible()
    await expect(page.getByTestId('editor-sign-in-wall')).toHaveCount(0)
  })

  test('offline: an email-only hint opens the guest workspace, never an account', async ({
    page,
  }) => {
    // The record an older build wrote. An email maps to no database, so the
    // offline page edits the guest workspace — never a guess at "the only
    // account here", and never an account's drafts.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'onLine', { get: () => false })
      const opened: string[] = []
      Object.defineProperty(window, '__qaOpenedDatabases', { value: opened, configurable: true })
      const original = IDBFactory.prototype.open
      IDBFactory.prototype.open = function (name: string, version?: number) {
        opened.push(String(name))
        return original.call(this, name, version)
      }
      try {
        window.localStorage.setItem(
          'cvbuilder.session-hint.v1',
          JSON.stringify({ email: 'qa@localcvbuilder.test', confirmedAt: Date.now() }),
        )
      } catch {
        /* storage disabled */
      }
    })
    await page.route('**/api/auth/get-session*', (route) => route.abort())

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expectGuestEditor(page)
    expect(
      await page.evaluate(() => {
        const hint = JSON.parse(
          window.localStorage.getItem('cvbuilder.session-hint.v1') ?? 'null',
        ) as { userId?: string } | null
        return hint?.userId ?? null
      }),
      'an email-only hint must not be upgraded into an account id',
    ).toBeNull()
    expect(
      await page.evaluate(
        () => (window as unknown as { __qaOpenedDatabases?: string[] }).__qaOpenedDatabases ?? [],
      ),
    ).not.toContain('cvbuilder.cv.u.qa')
  })

  test('offline without a confirmed sign-in: the guest editor still opens', async ({ page }) => {
    // Local-first: the document is in this browser, so a missing connection
    // must not hide it behind a wall.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'onLine', { get: () => false })
    })
    await page.route('**/api/auth/get-session*', (route) => route.abort())

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expectGuestEditor(page)
  })

  test('online, the server outranks a stale hint', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem(
          'cvbuilder.session-hint.v1',
          JSON.stringify({ email: 'stale@localcvbuilder.test', confirmedAt: Date.now() }),
        )
      } catch {
        /* storage disabled */
      }
    })
    await stubSignedOutSession(page)
    await stubAuthCapabilities(page, GOOGLE_ONLY)

    await page.goto('/app', { waitUntil: 'domcontentloaded' })

    await expectGuestEditor(page)
    // A revoked or expired session must not leave the hint behind.
    expect(
      await page.evaluate(() => window.localStorage.getItem('cvbuilder.session-hint.v1')),
    ).toBeNull()
  })
})

/**
 * The absolute URLs are literal in the static files (Vite copies `public/`
 * verbatim and `index.html` is not templated), so the constant alone cannot
 * keep them in sync. This reads the built output the way a crawler would and
 * fails when a copy drifts — the check that was missing before the domain
 * switch.
 */
test.describe('built SEO files', () => {
  const dist = path.resolve(process.cwd(), 'dist')

  test('sitemap, robots, security.txt and the head all use SITE_ORIGIN', () => {
    const sitemap = readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
    expect(locs).toEqual([
      `${SITE_ORIGIN}/`,
      // About + the ten guides, in manifest order.
      ...CONTENT.pages.map((entry) => `${SITE_ORIGIN}${entry.route}`),
      `${SITE_ORIGIN}/privacy`,
      `${SITE_ORIGIN}/terms`,
      `${SITE_ORIGIN}/contact`,
      `${SITE_ORIGIN}/support`,
    ])
    expect(locs).toHaveLength(17)

    const robots = readFileSync(path.join(dist, 'robots.txt'), 'utf8')
    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)
    // /app and /login carry noindex instead: Disallow would stop a crawler
    // from ever reading that directive.
    expect(robots).not.toMatch(/^Disallow: \/(app|login)/m)

    // Dot-directory: hidden from `ls`, so read the file to prove the build
    // carried it rather than trusting the folder listing.
    const security = readFileSync(path.join(dist, '.well-known', 'security.txt'), 'utf8')
    expect(security).toContain('Contact: mailto:security@localcvbuilder.com')
    expect(security).toContain(`Canonical: ${SITE_ORIGIN}/.well-known/security.txt`)
    const expires = /^Expires: (.+)$/m.exec(security)?.[1]
    expect(expires, 'security.txt 沒有 Expires').toBeTruthy()
    expect(new Date(expires!).getTime(), 'security.txt 已過期').toBeGreaterThan(Date.now())

    const index = readFileSync(path.join(dist, 'index.html'), 'utf8')
    expect(index).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/"`)
    expect(index).toContain(`property="og:url" content="${SITE_ORIGIN}/"`)
    expect(index).toContain(`property="og:image" content="${SITE_ORIGIN}/og/cv-builder-og.png"`)
    expect(index).toContain(`name="twitter:image" content="${SITE_ORIGIN}/og/cv-builder-og.png"`)
    expect(index).toContain('"@type": "SoftwareApplication"')
    expect(index).not.toContain('{{')
  })
})
