import { expect, test, type Locator, type Page } from '@playwright/test'
import { previewPageCount } from '../v03/helpers'

/**
 * v0.4.5 live checks — the blank default CV on the deployed build.
 *
 * No session stub here on purpose: every test gets a fresh context with no
 * cookies and no IndexedDB, which is exactly the first-visit state the owner
 * claimed. (The local suite stubs the session because `vite preview` has no
 * Worker behind /api/*; the live site does.)
 */

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

const DOC = '.print-root .doc'
const STAGE_DOC = '.stage .doc'

/** What an empty inline-editable element draws from `data-placeholder`. */
function placeholderText(element: Locator) {
  return element.evaluate((node) => getComputedStyle(node, '::before').content)
}

async function blur(element: Locator) {
  await element.evaluate((node) => (node as HTMLElement).blur())
}

/** A first visit, with nothing stubbed and nothing stored. */
async function openLiveGuestEditor(page: Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.stage')).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click({ timeout: 5_000 }).catch(() => dismiss.click({ force: true }).catch(() => {}))
  }
}

test.describe('live v0.4.5 — the default CV is a placeholder frame', () => {
  test('a first visit opens the blank frame, not the demo CV', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)

    const body = (await page.locator(DOC).textContent()) ?? ''
    expect(body).not.toContain('Elena')
    expect(body).not.toContain('Marchetti')
    expect(body).not.toContain('hey.com')
    expect(body).not.toContain('Northwind')

    await expect(page.locator(`${DOC} .doc-h2`)).toHaveCount(4)
    const headings = (await page.locator(`${DOC} .doc-h2`).allTextContents()).map((text) =>
      text.trim().toLowerCase(),
    )
    expect(headings.join('|')).toContain('summary')

    const name = page.locator(`${STAGE_DOC} .doc-name`).first()
    await expect(name).toHaveText('')
    expect(await placeholderText(name)).toContain('Your name')

    // The form beside the preview asks for the same thing in grey.
    const nameInput = page.getByPlaceholder('Your full name')
    if (await nameInput.isVisible().catch(() => false)) {
      await expect(nameInput).toHaveValue('')
    }

    // Nothing to shrink: a frame with headings fits one page.
    expect(await previewPageCount(page)).toBe(1)
  })

  test('typing fills the name and deleting it brings the placeholder back', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)
    const name = page.locator(`${STAGE_DOC} .doc-name`).first()

    await name.click()
    await page.keyboard.type('Ada Lovelace')
    await blur(name)
    await expect(name).toHaveText('Ada Lovelace')
    expect(await placeholderText(name)).not.toContain('Your name')

    await name.click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await blur(name)

    await expect(name).toHaveText('')
    expect(await placeholderText(name)).toContain('Your name')
    expect((await page.locator(STAGE_DOC).textContent()) ?? '').not.toContain('Ada Lovelace')
  })

  test('Sample still adds the demo CV from Drafts & resumes', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)

    await page.locator('.version-btn').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Sample', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    await expect(page.locator('.stage')).toContainText('Elena Marchetti')
    expect((await page.locator(DOC).textContent()) ?? '').toContain('Northwind')
  })

  test('Clear all data lands back on the blank frame with one draft', async ({ page }) => {
    test.setTimeout(240_000)
    await openLiveGuestEditor(page)

    // Make a draft worth clearing first.
    await page.locator('.version-btn').click()
    let dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Sample', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.locator('.stage')).toContainText('Elena Marchetti')

    await page.locator('.version-btn').click()
    dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByTestId('reset-all-data').click()
    const confirm = page.getByRole('dialog', { name: 'Clear all data?' })
    await expect(confirm).toBeVisible()
    await confirm.getByTestId('reset-all-data-confirm').click()

    await expect(dialog).toBeHidden({ timeout: 60_000 })
    await expect.poll(async () => {
      const text = ((await page.locator('[data-testid="draft-count"]').textContent()) ?? '').trim()
      return text.match(/^(\d+)/)?.[1]
    }).toBe('1')

    const body = (await page.locator(DOC).textContent()) ?? ''
    expect(body).not.toContain('Elena')
    await expect(page.locator(`${DOC} .doc-h2`)).toHaveCount(4)
    await expect(page.locator(`${STAGE_DOC} .doc-name`).first()).toHaveText('')
  })
})

test.describe('live v0.4.5 — the site answers', () => {
  for (const path of ['/', '/app', '/login']) {
    test(`${path} returns 200`, async ({ request }) => {
      const response = await request.get(path)
      expect(response.status(), await response.text().catch(() => '')).toBe(200)
    })
  }
})
