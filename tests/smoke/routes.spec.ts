import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { attachConsoleGuard } from '../support/console-guard'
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
    name: 'editor',
    title: /cv-builder/i,
    canonical: null,
    expectVisible: async (page) => {
      // lazy chunk 載完才會出現；這是「真的進到編輯器」最可靠的訊號。
      await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
      await expect(page.getByRole('button', { name: 'PDF', exact: true })).toBeVisible()
      // 至少一個可編輯欄位，確認編輯面板不是空的。
      await expect(page.locator('#personal-name')).toBeVisible()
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
      // 信箱欄位只存在於有 magic link 的環境；實際可用的登入方式由
      // `/api/auth/capabilities` 決定，另一條測試依它斷言（見檔尾）。
      await expect(page.getByText(/Sign-in is never required/i)).toBeVisible()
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
        /Effective 25 November 2026/,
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
        /Effective 25 November 2026/,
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
 * `/login` changes shape with what the Worker reports. The old smoke test
 * asserted `#auth-email` unconditionally, which fails on any deployment
 * without a mail provider — the exact state of the public beta. Ask the
 * server what is available and pin that, instead of assuming a configuration.
 */
interface AuthCapabilities {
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

    // Whatever is configured, leaving without an account must stay possible.
    await expect(page.getByRole('link', { name: /Continue without an account/i })).toBeVisible()
    await expect(page.getByRole('link', { name: /Continue to the local editor/i })).toBeVisible()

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
        await expect(body).toContainText(/Sign in with Google is coming soon/i)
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
      `${SITE_ORIGIN}/privacy`,
      `${SITE_ORIGIN}/terms`,
      `${SITE_ORIGIN}/contact`,
    ])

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
