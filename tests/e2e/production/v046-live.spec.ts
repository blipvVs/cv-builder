import { expect, test, type Locator, type Page } from '@playwright/test'
import { seedReadRelease } from '../../support/session'

/**
 * v0.4.6 live checks — the first page is the whole demo CV, drawn as pale
 * placeholders, and typing replaces a field instead of appending to it.
 *
 * No session stub here on purpose: every test gets a fresh context with no
 * cookies and no IndexedDB, which is the first-visit state the owner checked.
 * This spec replaces `v045-live.spec.ts`: v0.4.5's blank frame is gone, so its
 * assertions would contradict the shipped behaviour.
 */

const LIVE = process.env.LIVE_VERIFY === '1' && Boolean(process.env.PLAYWRIGHT_BASE_URL)

test.skip(!LIVE, 'live check: set LIVE_VERIFY=1 with PLAYWRIGHT_BASE_URL')

// A fresh guest context opens the one-per-release bulletin 600ms in and it
// covers these controls; seed the version as read (src/lib/whatsNew.ts).
test.beforeEach(async ({ page }) => {
  await seedReadRelease(page)
})

const STAGE = '.stage'
const STAGE_DOC = '.stage .doc'
const DOC = '.print-root .doc'
const GUEST_DB = 'cvbuilder.cv.guest'

function nameInput(page: Page) {
  return page.locator('#personal-name')
}

function previewName(page: Page) {
  return page.locator(`${STAGE_DOC} .doc-name`).first()
}

function placeholderText(element: Locator) {
  return element.evaluate((node) => getComputedStyle(node, '::before').content)
}

async function blur(element: Locator) {
  await element.evaluate((node) => (node as HTMLElement).blur())
}

/** The resolved value of a CSS variable, so the palette is not hard-coded. */
function cssColor(page: Page, variable: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${name})`
    document.body.appendChild(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, variable)
}

async function openLiveGuestEditor(page: Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(STAGE)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click({ timeout: 5_000 }).catch(() => dismiss.click({ force: true }).catch(() => {}))
  }
  // The demo is the seed now; wait until it has painted before asserting.
  await expect(nameInput(page)).toHaveValue('Elena Marchetti', { timeout: 60_000 })
}

async function readStoredState(page: Page) {
  return page.evaluate(async (name) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const transaction = database.transaction('state', 'readonly')
      const request = transaction.objectStore('state').get('active')
      request.onsuccess = () => resolve(request.result as Record<string, unknown> | undefined)
      request.onerror = () => reject(request.error)
    })
  }, GUEST_DB)
}

async function writeStoredState(page: Page, state: Record<string, unknown>) {
  return page.evaluate(
    async ({ name, payload }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('state', 'readwrite')
        transaction.objectStore('state').put(payload, 'active')
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
      })
    },
    { name: GUEST_DB, payload: state },
  )
}

test.describe('live v0.4.6 — the demo is the first page, pale as a placeholder', () => {
  test('a first visit shows the whole demo, all of it pale', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)

    const input = nameInput(page)
    await expect(input).toHaveAttribute('data-demo-field', 'true')
    expect(await input.evaluate((node) => getComputedStyle(node).color)).toBe(
      await cssColor(page, '--ink-3'),
    )

    // Every heading and block of the demo is on the page, not an empty frame.
    await expect(page.locator(`${STAGE_DOC} .doc-h2`).first()).toBeVisible()
    const stageText = (await page.locator(STAGE).textContent()) ?? ''
    for (const text of ['Elena Marchetti', 'Northwind', 'Amsterdam', 'Summary']) {
      expect(stageText, `the demo is missing ${text}`).toContain(text)
    }

    const name = previewName(page)
    await expect(name).toHaveAttribute('data-demo-field', 'true')
    const nameColor = await name.evaluate((node) => getComputedStyle(node).color)
    const bodyColor = await page
      .locator(STAGE_DOC)
      .first()
      .evaluate((node) => getComputedStyle(node).color)
    expect(nameColor, 'the demo name is drawn as body text, not as a hint').not.toBe(bodyColor)

    // Untouched demo fields are pale in the form and in the preview alike.
    await expect(page.locator('#personal-headline')).toHaveAttribute('data-demo-field', 'true')
    await expect(page.locator(`${STAGE_DOC} .doc-summary`).first()).toHaveAttribute(
      'data-demo-field',
      'true',
    )
  })

  test('typing over the demo name replaces it, and the rest stays pale', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)

    const input = nameInput(page)
    await input.click()
    await page.waitForTimeout(150)
    await page.keyboard.type('Ada Lovelace')

    // The regression the owner hit: "AdaElena Marchetti".
    await expect(input).toHaveValue('Ada Lovelace')
    await expect(input).not.toHaveAttribute('data-demo-field', 'true')
    await blur(previewName(page))
    await expect(previewName(page)).toHaveText('Ada Lovelace')
    expect((await page.locator(STAGE).textContent()) ?? '').not.toContain('Elena')

    // Only the edited field lost its hint.
    await expect(page.locator(`${STAGE_DOC} .doc-summary`).first()).toHaveAttribute(
      'data-demo-field',
      'true',
    )
    await expect(page.locator('#personal-headline')).toHaveAttribute('data-demo-field', 'true')
  })

  test('typing straight into the preview replaces the demo name too', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)

    const name = previewName(page)
    await name.click()
    await page.waitForTimeout(150)
    await page.keyboard.type('Grace Hopper')
    await blur(name)

    await expect(name).toHaveText('Grace Hopper')
    await expect(name).not.toHaveAttribute('data-demo-field', 'true')
    await expect(nameInput(page)).toHaveValue('Grace Hopper')
  })

  test('deleting the name leaves it empty with the hint, and a reload keeps it empty', async ({
    page,
  }) => {
    test.setTimeout(240_000)
    await openLiveGuestEditor(page)

    const input = nameInput(page)
    await input.click()
    await page.waitForTimeout(150)
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')

    await expect(input).toHaveValue('')
    expect(await input.getAttribute('placeholder')).toMatch(/Your (full )?name/)

    const name = previewName(page)
    await blur(name)
    await expect(name).toHaveText('')
    expect(await placeholderText(name)).toContain('Your name')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator(STAGE)).toBeVisible({ timeout: 60_000 })
    await expect(nameInput(page)).toHaveValue('')
    await expect(previewName(page)).toHaveText('')
    expect((await page.locator(STAGE).textContent()) ?? '').not.toContain('Elena Marchetti')
  })

  test('a demo copy whose name was replaced keeps the other fields pale', async ({
    page,
    context,
  }) => {
    test.setTimeout(240_000)
    await openLiveGuestEditor(page)

    // A draft seeded before v0.4.6 has no `origin`: the demo's own entry ids are
    // what still identify it once the person typed their own name.
    const stored = await readStoredState(page)
    if (!stored) throw new Error('no stored guest state')
    const versions = stored.versions as Array<Record<string, unknown>>
    const active = versions.find((version) => version.id === stored.activeVersionId)
    if (!active) throw new Error('no active version')
    const data = active.data as { personal: Record<string, unknown> }
    data.personal.fullName = 'Ada Lovelace'
    delete active.origin
    await writeStoredState(page, stored)
    // Read it back before trusting the next page: the open editor flushes its
    // own in-memory state on unload, so this write must land while it is idle.
    await expect
      .poll(async () => {
        const next = await readStoredState(page)
        const versions = (next?.versions as Array<Record<string, unknown>> | undefined) ?? []
        const active = versions.find((version) => version.id === next?.activeVersionId)
        return (active?.data as { personal?: { fullName?: string } } | undefined)?.personal?.fullName
      })
      .toBe('Ada Lovelace')

    // A fresh tab, the way a returning visitor opens the site.
    const next = await context.newPage()
    await next.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(next.locator(STAGE)).toBeVisible({ timeout: 60_000 })

    await expect(next.locator('#personal-name')).toHaveValue('Ada Lovelace')
    await expect(next.locator('#personal-name')).not.toHaveAttribute('data-demo-field', 'true')
    await expect(next.locator('#personal-headline')).toHaveAttribute('data-demo-field', 'true')
    await expect(next.locator(`${STAGE_DOC} .doc-summary`).first()).toHaveAttribute(
      'data-demo-field',
      'true',
    )
    await next.close()
  })

  test('Sample still adds the demo from Drafts & resumes', async ({ page }) => {
    test.setTimeout(180_000)
    await openLiveGuestEditor(page)

    await page.locator('.version-btn').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Sample', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    await expect(page.locator(STAGE)).toContainText('Elena Marchetti')
    expect((await page.locator(DOC).textContent()) ?? '').toContain('Northwind')
    await expect(page.getByTestId('draft-count')).toHaveText('2 CVs')
  })

  test('Clear all data lands back on the pale demo with one draft', async ({ page }) => {
    test.setTimeout(240_000)
    await openLiveGuestEditor(page)

    await page.locator('.version-btn').click()
    let dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Sample', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByTestId('draft-count')).toHaveText('2 CVs')

    await page.locator('.version-btn').click()
    dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByTestId('reset-all-data').click()
    const confirm = page.getByRole('dialog', { name: 'Clear all data?' })
    await expect(confirm).toBeVisible()
    await confirm.getByTestId('reset-all-data-confirm').click()

    await expect(dialog).toBeHidden({ timeout: 60_000 })
    await expect(page.getByTestId('draft-count')).toHaveText('1 CV')
    await expect(nameInput(page)).toHaveValue('Elena Marchetti', { timeout: 60_000 })
    await expect(nameInput(page)).toHaveAttribute('data-demo-field', 'true')
    await expect(previewName(page)).toHaveAttribute('data-demo-field', 'true')
    await expect(page.locator(STAGE)).toContainText('Northwind')
  })
})

test.describe('live v0.4.6 — the site answers', () => {
  for (const path of ['/', '/app', '/login']) {
    test(`${path} returns 200`, async ({ request }) => {
      const response = await request.get(path)
      expect(response.status(), await response.text().catch(() => '')).toBe(200)
    })
  }

  test('the deployed build serves one entry bundle and keeps the security headers', async ({
    request,
  }) => {
    const response = await request.get('/app')
    expect(response.status()).toBe(200)
    const headers = await response.headers()
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['strict-transport-security']).toContain('max-age=')
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(headers['content-security-policy-report-only']).toContain('/api/csp-report')

    const html = await response.text()
    const entries = [...new Set(html.match(/assets\/[^"']+\.(?:js|css)/g) ?? [])]
    expect(entries.filter((file) => file.endsWith('.js')), `entry scripts: ${entries}`).toHaveLength(
      1,
    )
    console.log(`[live] entry=${entries.join(',')}`)
  })
})
