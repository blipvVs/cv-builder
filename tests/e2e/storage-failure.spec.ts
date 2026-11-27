import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { fakeSession, stubSignedInSession, stubSignedOutSession } from '../support/session'

/**
 * A browser where IndexedDB refuses to open (locked-down private window, quota
 * pressure, a profile policy).
 *
 * Since T1 the answer is a blocking screen, not a usable-but-unsaved editor.
 * The workspace is per account, so an unreadable database may still hold
 * drafts; hydrating the sample document and autosaving would overwrite them.
 * The screen has to say that the drafts are still there and offer a reload.
 *
 * The block is applied at document start by rewriting `IDBFactory.prototype.open`
 * so it throws, which lands in the same `catch` in `src/lib/storage.ts` as a
 * real browser refusal. The bundle is untouched.
 */

async function blockIndexedDb(page: Page) {
  await page.addInitScript(() => {
    // A browser that refuses IndexedDB refuses the factory, not just `open`:
    // `databases()` has to fail too, or the read short-circuits to "no such
    // database" and the app would seed over storage it cannot see.
    IDBFactory.prototype.databases = function blockedList() {
      return Promise.reject(new DOMException('IndexedDB is blocked', 'InvalidStateError'))
    } as IDBFactory['databases']
    IDBFactory.prototype.open = function blocked() {
      throw new DOMException('IndexedDB is blocked', 'InvalidStateError')
    }
  })
}

const SCREEN = '[data-testid="storage-unavailable"]'

test('blocked storage: the editor never mounts and the screen explains why', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })

  const screen = page.locator(SCREEN)
  await expect(screen).toBeVisible({ timeout: 30_000 })
  await expect(screen).toContainText(/could not be opened/i)
  // The promise that matters: nothing was replaced by the sample document.
  await expect(screen).toContainText(/still in this browser/i)

  // The editor's own store must not have started: no name field, no preview.
  await expect(page.locator('#personal-name')).toHaveCount(0)
  await expect(page.locator('[aria-label="Resume preview"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Reload and try again/i })).toBeVisible()

  await guard.assertClean('blocked storage')
})

test('blocked storage: the screen fits a 360px window', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await page.setViewportSize({ width: 360, height: 720 })
  await blockIndexedDb(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(SCREEN)).toBeVisible({ timeout: 30_000 })

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow, 'the blocked-storage screen scrolls sideways').toBeLessThanOrEqual(1)

  await guard.assertClean('blocked storage at 360px')
})

/** A database that opens and reads, where every write throws (quota full). */
async function failWrites(page: Page) {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = function blockedPut() {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
  })
}

/** A real-shaped workspace in a named database; used to prove nothing was
 *  overwritten or removed when a later read fails. */
async function seedWorkspace(page: Page, databaseName: string, draftId: string, fullName: string) {
  await page.evaluate(
    async ({ databaseName, draftId, fullName }) => {
      const payload = {
        version: 1,
        activeVersionId: draftId,
        versions: [
          {
            id: draftId,
            name: 'Seeded Draft',
            updatedAt: 1,
            data: { personal: { fullName }, sections: [] },
            theme: {},
          },
        ],
      }
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(databaseName, 1)
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('state')) {
            request.result.createObjectStore('state')
          }
        }
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction('state', 'readwrite')
          transaction.objectStore('state').put(payload, 'active')
          transaction.oncomplete = () => {
            database.close()
            resolve()
          }
          transaction.onerror = () => {
            database.close()
            reject(transaction.error)
          }
        }
        request.onerror = () => reject(request.error)
      })
    },
    { databaseName, draftId, fullName },
  )
}

async function readActiveName(page: Page, databaseName: string): Promise<string | null> {
  return page.evaluate(async (name) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise<string | null>((resolve, reject) => {
        const get = database.transaction('state', 'readonly').objectStore('state').get('active')
        get.onsuccess = () => {
          const state = get.result as { versions?: { data?: { personal?: { fullName?: string } } }[] }
          resolve(state?.versions?.[0]?.data?.personal?.fullName ?? null)
        }
        get.onerror = () => reject(get.error)
      })
    } finally {
      database.close()
    }
  }, databaseName)
}

test('a database that opens but refuses writes shows Not saved', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await failWrites(page)
  await stubSignedInSession(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

  await page.locator('#personal-name').fill('Unsaveable Candidate')

  // The documented surface for a failed write is the top bar badge
  // (design §1.4): 450 ms debounce, then the commit attempt.
  const badge = page.locator('.save-state[data-state="error"]').first()
  await expect(badge).toBeVisible({ timeout: 30_000 })
  await expect(badge).toContainText(/Could not save|Not saved/i)

  await guard.assertClean('failed write')
})

/**
 * An unreadable account workspace is not an empty one: the guest offer must
 * refuse the move instead of telling the person their drafts are safe when the
 * target could not be opened. Enabled in v0.4, where `LocalDraftsClaim` is
 * actually mounted (in v0.3 the dialog never rendered, so this was fixme'd).
 */
test('an unreadable account workspace refuses the move and keeps both copies', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  const account = fakeSession({
    userId: 'acct-unreadable',
    email: 'unreadable@localcvbuilder.test',
  })

  await stubSignedOutSession(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
  await seedWorkspace(page, 'cvbuilder.cv.guest', 'ver_guest', 'Guest Candidate')
  await seedWorkspace(page, 'cvbuilder.cv.u.acct-unreadable', 'ver_kept', 'Account Draft')

  // From the next document on, this one account database exists but cannot be
  // opened. A flag keeps the block off while the test reads it back later.
  await page.evaluate(() => localStorage.setItem('__qaBlockUnreadable', '1'))
  await page.addInitScript(() => {
    const original = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name: string, version?: number) {
      if (
        localStorage.getItem('__qaBlockUnreadable') === '1' &&
        String(name) === 'cvbuilder.cv.u.acct-unreadable'
      ) {
        throw new DOMException('Account workspace is blocked', 'InvalidStateError')
      }
      return original.call(this, name, version)
    }
  })

  await page.unroute('**/api/auth/get-session*')
  await stubSignedInSession(page, account)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: /Move them into/i }).click()

  // F4: an unreadable target is not an empty target.
  await expect(dialog.getByRole('alert')).toContainText(/not fully moved/i)

  const names = await page.evaluate(async () =>
    (await indexedDB.databases()).map((database) => database.name ?? ''),
  )
  expect(names).toContain('cvbuilder.cv.guest')
  expect(names).toContain('cvbuilder.cv.u.acct-unreadable')

  // Read the account copy back once the block is lifted: it still holds only
  // its own draft, not a guest payload written over it.
  await page.evaluate(() => localStorage.removeItem('__qaBlockUnreadable'))
  expect(await readActiveName(page, 'cvbuilder.cv.u.acct-unreadable')).toBe('Account Draft')
  expect(await readActiveName(page, 'cvbuilder.cv.guest')).toBe('Guest Candidate')

  await guard.assertClean('unreadable account workspace')
})
