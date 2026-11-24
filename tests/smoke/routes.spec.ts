import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'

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
  /** 一定要看得到的東西：heading 或 landmark。 */
  expectVisible: (page: Page) => Promise<void>
}

const ROUTES: RouteCase[] = [
  {
    path: '/',
    name: 'landing',
    title: /cv-builder/i,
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
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        /Sign in to cv-builder/,
      )
      await expect(page.locator('#auth-email')).toBeVisible()
      await expect(page.getByText(/Sign-in is never required/i)).toBeVisible()
    },
  },
  {
    path: '/privacy',
    name: 'privacy',
    title: /privacy/i,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Privacy Policy/)
      // 法律頁不能是空殼：至少三段實質內容。
      expect(await page.locator('main p').count()).toBeGreaterThanOrEqual(3)
    },
  },
  {
    path: '/terms',
    name: 'terms',
    title: /terms/i,
    expectVisible: async (page) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Terms of Service/)
      expect(await page.locator('main p').count()).toBeGreaterThanOrEqual(3)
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

    // 畫面真的不是空白：body 至少有一段可見文字。
    const bodyText = await page.locator('body').innerText()
    expect(bodyText.trim().length, `${route.path} body 是空的`).toBeGreaterThan(40)

    await guard.assertClean(`smoke ${route.path}`)
  })
}
