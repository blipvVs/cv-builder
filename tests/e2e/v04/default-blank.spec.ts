import { expect, test, type Locator, type Page } from '@playwright/test'
import { stubSignedOutSession } from '../../support/session'
import { openGuestEditor } from './helpers'

/**
 * v0.4.5 — a first visit opens a blank CV with placeholder fields, not the
 * demo document. The demo stays one click away in Drafts & resumes.
 */

const DOC = '.print-root .doc'
const STAGE_DOC = '.stage .doc'
const GUEST_DB = 'cvbuilder.cv.guest'

/** What an empty inline-editable element draws from `data-placeholder`. */
function placeholderText(element: Locator) {
  return element.evaluate((node) => getComputedStyle(node, '::before').content)
}

async function blur(element: Locator) {
  await element.evaluate((node) => (node as HTMLElement).blur())
}

async function readStoredState(page: Page) {
  return page.evaluate(async (name) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const transaction = database.transaction('state', 'readonly')
      const request = transaction.objectStore('state').get('active')
      request.onsuccess = () => resolve(request.result as Record<string, unknown>)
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

test.describe('v0.4.5 — the default CV is a placeholder frame', () => {
  test('a first visit seeds no demo person, employer or school', async ({ page }) => {
    await openGuestEditor(page)

    const body = (await page.locator(DOC).textContent()) ?? ''
    expect(body).not.toContain('Elena')
    expect(body).not.toContain('Northwind')
    expect(body).not.toContain('Delft')
    expect(body).not.toContain('TypeScript')

    // The frame keeps the four section titles so there is something to type into.
    await expect(page.locator(`${DOC} .doc-h2`)).toHaveCount(4)

    // ...and the empty fields advertise themselves in grey.
    const name = page.locator(`${STAGE_DOC} .doc-name`).first()
    await expect(name).toBeAttached()
    expect(await placeholderText(name)).toContain('Your name')
  })

  test('typing fills a field; deleting it brings the placeholder back', async ({ page }) => {
    await openGuestEditor(page)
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
    // The deletion is a real edit, so the document no longer holds the old name.
    const body = (await page.locator(STAGE_DOC).textContent()) ?? ''
    expect(body).not.toContain('Ada Lovelace')
  })

  test('a workspace still holding the old demo is upgraded to the blank frame', async ({ page, context }) => {
    await openGuestEditor(page)

    // Build a stored payload the way the previous build left it: one untouched
    // demo draft, no seed marker.
    await page.locator('.version-btn').click()
    await page.getByRole('button', { name: 'Sample' }).click()
    await expect(page.getByRole('dialog')).toContainText('Sample Resume')
    await page.keyboard.press('Escape')

    // The write is debounced; wait for it instead of reading a stale payload.
    let stored: Record<string, unknown> = {}
    await expect
      .poll(async () => {
        stored = await readStoredState(page)
        return Array.isArray(stored.versions) ? (stored.versions as unknown[]).length : 0
      })
      .toBe(2)

    const versions = stored.versions as Array<Record<string, unknown>>
    const demo = versions.find((version) => version.origin === 'sample') ?? versions[1]
    expect(demo).toBeTruthy()
    delete stored.seed
    stored.versions = [{ ...(demo as Record<string, unknown>), origin: undefined }]
    stored.activeVersionId = (demo as Record<string, unknown>).id
    await writeStoredState(page, stored)

    // A second tab reads the payload without the first one's unload save
    // landing on top of it.
    const next = await context.newPage()
    await stubSignedOutSession(next)
    await next.goto('/app', { waitUntil: 'domcontentloaded' })
    await expect(next.locator('.stage')).toBeVisible({ timeout: 60_000 })

    const body = (await next.locator(DOC).textContent()) ?? ''
    expect(body).not.toContain('Elena')
    expect(body).not.toContain('Northwind')
    const name = next.locator(`${STAGE_DOC} .doc-name`).first()
    expect(await placeholderText(name)).toContain('Your name')
    await next.close()
  })
})
