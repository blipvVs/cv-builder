import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import {
  fakeSession,
  stubSignedInSession,
  stubSignedOutSession,
} from '../support/session'

/**
 * T1 — one browser, one workspace per account.
 *
 * The failure this file exists for is silent: before T1 every account that
 * signed in on a browser opened the same IndexedDB database, so the second
 * person saw the first person's CV. The checks below change the session on the
 * *same page* (two contexts would each have their own storage and prove
 * nothing), plus the two data paths that cross an upgrade: the old shared
 * database and a sign-out that promises to remove the local copy.
 */

const PREVIEW = '[aria-label="Resume preview"]'

async function openEditor(page: Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  // The first load confirms the session, writes the hint and reloads into the
  // account workspace; the preview appears after that second boot.
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

async function saveNamed(page: Page, name: string) {
  await page.locator('#personal-name').fill(name)
  await page.getByRole('button', { name: 'Save draft now' }).click()
  await expect(page.getByText('Draft saved locally.')).toBeVisible({ timeout: 15_000 })
}

async function storedDatabases(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const databases = await indexedDB.databases()
    return databases.map((database) => database.name ?? '')
  })
}

async function switchAccount(page: Page, session: ReturnType<typeof fakeSession>) {
  await page.unroute('**/api/auth/get-session*')
  await stubSignedInSession(page, session)
}

/** Put a real-shaped workspace straight into a database, the way an earlier
 *  boot would have left one. Used where the UI cannot create the state under
 *  test (a signed-out workspace, a database that must already exist). */
async function seedWorkspace(
  page: Page,
  databaseName: string,
  draft: { id: string; name: string; fullName: string },
) {
  await page.evaluate(
    async ({ databaseName, draft }) => {
      const payload = {
        version: 1,
        activeVersionId: draft.id,
        versions: [
          {
            id: draft.id,
            name: draft.name,
            updatedAt: 1,
            data: { personal: { fullName: draft.fullName }, sections: [] },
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
    { databaseName, draft },
  )
}

test('two accounts on one page never share drafts', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  const accountA = fakeSession({
    userId: 'acct-a',
    email: 'account.a@localcvbuilder.test',
    name: 'Account A',
  })
  const accountB = fakeSession({
    userId: 'acct-b',
    email: 'account.b@localcvbuilder.test',
    name: 'Account B',
  })

  await stubSignedInSession(page, accountA)
  await openEditor(page)
  await saveNamed(page, 'Account A Candidate')

  // Same page, same browser profile: B signs in.
  await switchAccount(page, accountB)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  // B's workspace is new: it opens the seeded demo CV shown as placeholders —
  // never A's document.
  await expect(page.locator('#personal-name')).toHaveValue('Elena Marchetti', {
    timeout: 30_000,
  })
  await expect(page.locator('#personal-name')).toHaveAttribute('data-demo-field', 'true')
  await expect(page.locator('#personal-name')).not.toHaveValue('Account A Candidate')
  const hintAfterB = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('cvbuilder.session-hint.v1') ?? 'null'),
  )
  expect(hintAfterB?.userId).toBe('acct-b')

  // A comes back: the two drafts are exactly where A left them.
  await switchAccount(page, accountA)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('#personal-name')).toHaveValue('Account A Candidate', {
    timeout: 60_000,
  })

  const names = await storedDatabases(page)
  expect(names).toContain('cvbuilder.cv.u.acct-a')
  expect(names).toContain('cvbuilder.cv.u.acct-b')

  await guard.assertClean('account switch')
})

test('an email-only hint cannot open an account offline', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)

  // What each page actually opened, so "it did not look at A's database" is
  // measured instead of inferred.
  await page.addInitScript(() => {
    const opened: string[] = []
    Object.defineProperty(window, '__qaOpenedDatabases', { value: opened, configurable: true })
    const original = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name: string, version?: number) {
      opened.push(String(name))
      return original.call(this, name, version)
    }
  })
  await stubSignedOutSession(page)

  await page.goto('/', { waitUntil: 'domcontentloaded' })
  // Let the first page settle before touching storage: WebKit occasionally
  // reports an aborted module fetch if the document is navigated away from
  // while its chunk graph is still loading.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })

  // A real workspace that only a boot with its user id could open.
  await page.evaluate(async () => {
    const payload = {
      version: 1,
      activeVersionId: 'ver_a',
      versions: [
        {
          id: 'ver_a',
          name: 'Account A Draft',
          updatedAt: 1,
          data: { personal: { fullName: 'Account A Candidate' }, sections: [] },
          theme: {},
        },
      ],
    }
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('cvbuilder.cv.u.acct-a', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('state')
      request.onsuccess = () => {
        const database = request.result
        const transaction = database.transaction('state', 'readwrite')
        transaction.objectStore('state').put(payload, 'active')
        transaction.oncomplete = () => {
          database.close()
          resolve()
        }
        transaction.onerror = () => reject(transaction.error)
      }
      request.onerror = () => reject(request.error)
    })
    // Only what the app opens from here on matters.
    ;(window as unknown as { __qaOpenedDatabases: string[] }).__qaOpenedDatabases.length = 0
  })

  // The record an older build wrote: an email, no account id, and a connection
  // that is gone.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { get: () => false })
    localStorage.setItem(
      'cvbuilder.session-hint.v1',
      JSON.stringify({ email: 'account.a@localcvbuilder.test', confirmedAt: Date.now() }),
    )
  })

  await page.goto('/app', { waitUntil: 'domcontentloaded' })

  // v0.3 has no wall: an email-only hint boots the guest workspace, so the
  // editor opens — but never the account database the email cannot name.
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('editor-sign-in-wall')).toHaveCount(0)
  await expect(page.getByText('Account A Candidate')).toHaveCount(0)

  const opened = await page.evaluate(
    () =>
      (window as unknown as { __qaOpenedDatabases?: string[] }).__qaOpenedDatabases ?? [],
  )
  expect(opened).not.toContain('cvbuilder.cv.u.acct-a')

  await guard.assertClean('legacy hint offline')
})

/**
 * v0.3 dropped the `<LocalDraftsClaim />` branch from `EditorAccessGate`; v0.3.1
 * mounts it again, so a visitor who edits before signing in is offered the move.
 */
test('the old shared database is offered at sign-in, copied, then removed', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  const accountA = fakeSession({ userId: 'acct-legacy', email: 'legacy@localcvbuilder.test' })

  // Get a genuine document shape from the app itself, then put it where an
  // older build kept it and forget which account wrote it.
  await stubSignedInSession(page, accountA)
  await openEditor(page)
  await saveNamed(page, 'Legacy Candidate')

  const moved = await page.evaluate(async () => {
    const read = (name: string) =>
      new Promise<unknown>((resolve, reject) => {
        const request = indexedDB.open(name, 1)
        request.onupgradeneeded = () => request.result.createObjectStore('state')
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction('state', 'readonly')
          const get = transaction.objectStore('state').get('active')
          get.onsuccess = () => {
            database.close()
            resolve(get.result)
          }
          get.onerror = () => {
            database.close()
            reject(get.error)
          }
        }
        request.onerror = () => reject(request.error)
      })

    const write = (name: string, payload: unknown) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(name, 1)
        request.onupgradeneeded = () => request.result.createObjectStore('state')
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction('state', 'readwrite')
          transaction.objectStore('state').put(payload, 'active')
          transaction.oncomplete = () => {
            database.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
        request.onerror = () => reject(request.error)
      })

    const state = (await read('cvbuilder.cv.u.acct-legacy')) as { versions?: unknown[] } | null
    if (!state) throw new Error('The source workspace was empty.')
    await write('cvbuilder.cv', state)
    // A browser from before T1: the shared database, no schema marker, and a
    // hint that named only an email.
    localStorage.removeItem('cvbuilder.session-hint.v1')
    localStorage.removeItem('cvbuilder.cv.schema')
    return { versions: state.versions?.length ?? 0 }
  })
  expect(moved.versions).toBe(1)

  // A different account signs in on this browser: the shared database has no
  // owner, so the guest workspace picks it up and the gate asks.
  const accountB = fakeSession({ userId: 'acct-fresh', email: 'fresh@localcvbuilder.test' })
  await switchAccount(page, accountB)
  await page.reload({ waitUntil: 'domcontentloaded' })

  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('1 draft')).toBeVisible()
  await page.getByRole('button', { name: /Move them into/ }).click()

  await expect(page.locator('#personal-name')).toHaveValue('Legacy Candidate', {
    timeout: 60_000,
  })

  await expect
    .poll(() => storedDatabases(page))
    .toContain('cvbuilder.cv.u.acct-fresh')
  await expect.poll(() => storedDatabases(page)).not.toContain('cvbuilder.cv')

  await guard.assertClean('legacy database migration')
})

test('signing out with removal deletes that account and only that account', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  const account = fakeSession({ userId: 'acct-out', email: 'out@localcvbuilder.test' })

  let signedIn = true
  await page.route('**/api/auth/get-session*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(signedIn ? account : null),
    }),
  )
  // The preview server has no Worker, so no backup probe runs here; keep the
  // route asserted absent below.
  const cvRequests: string[] = []
  await page.route('**/api/cv**', (route) => {
    cvRequests.push(route.request().url())
    return route.fulfill({ status: 404, body: '' })
  })
  await page.route('**/api/auth/sign-out*', (route) => {
    // The next load must see a real sign-out, not the previous stub.
    signedIn = false
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true }),
    })
  })

  await openEditor(page)
  await saveNamed(page, 'Signed Out Candidate')

  await page.goto('/login?manage=1', { waitUntil: 'domcontentloaded' })
  await page.getByRole('checkbox', { name: /remove my CVs from this device/i }).check()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: 'Remove and sign out' }).click()

  // The account's CVs are gone from this browser; v0.4 signs out to the
  // landing page, and the guest workspace is a separate database.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 })
  await expect(page).toHaveURL(/\/$/)
  await expect
    .poll(() => storedDatabases(page))
    .not.toContain('cvbuilder.cv.u.acct-out')

  // Open the guest workspace once so it is seeded, then sign in again: the
  // claim dialog is the only thing between the two, and moving the draft in
  // is what a person continuing their work would choose.
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  // The guest seed is persisted on a debounce. Signing in before it lands
  // leaves the claim dialog nothing to offer (load-dependent WebKit flake), so
  // flush the write first, exactly as the "Save draft now" button would.
  await page.getByRole('button', { name: 'Save draft now' }).click()
  await expect(page.getByText('Draft saved locally.')).toBeVisible({ timeout: 15_000 })
  signedIn = true
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  // The workspace seeded while signed out holds one draft (the demo CV, shown
  // as placeholders), so the claim dialog comes first; the account continues
  // with that same demo document.
  const claim = page.getByRole('dialog')
  await expect(claim).toBeVisible({ timeout: 60_000 })
  await claim.getByRole('button', { name: /Move them into/ }).click()
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('#personal-name')).toHaveValue('Elena Marchetti', {
    timeout: 30_000,
  })
  await expect(page.locator('#personal-name')).toHaveAttribute('data-demo-field', 'true')

  // v0.3 removed the cloud copy entirely: the account page must not probe it.
  expect(cvRequests).toEqual([])

  await guard.assertClean('sign out with removal')
})

/**
 * The offer shown when a signed-out workspace already has drafts. v0.4 makes
 * the move optional: "Save a copy" only downloads (nothing is removed), and
 * "Not now" opens the account while the guest workspace stays as it was.
 */
test('guest drafts survive "Save a copy" and "Not now"', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  const account = fakeSession({ userId: 'acct-confirm', email: 'confirm@localcvbuilder.test' })

  // A signed-out workspace with one draft.
  await stubSignedOutSession(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
  await seedWorkspace(page, 'cvbuilder.cv.guest', {
    id: 'ver_guest',
    name: 'Before Sign-in',
    fullName: 'Guest Candidate',
  })

  await switchAccount(page, account)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 60_000 })
  await expect(dialog).toContainText('1 draft')
  // The default (autofocused) choice is to leave them where they are.
  await expect(dialog.getByRole('button', { name: /Not now/ })).toBeFocused()

  // "Save a copy" only downloads: the guest drafts must still be here.
  await page.getByRole('button', { name: /^Save a copy$/i }).click()
  await expect.poll(() => storedDatabases(page)).toContain('cvbuilder.cv.guest')

  // "Not now" opens the account workspace without moving or deleting them.
  await page.getByRole('button', { name: /Not now/ }).click()

  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  expect(await storedDatabases(page)).toContain('cvbuilder.cv.guest')
  expect(await storedDatabases(page)).toContain('cvbuilder.cv.u.acct-confirm')

  // A first visit that never adopts a legacy database leaves no empty shells.
  const names = await storedDatabases(page)
  expect(names).not.toContain('cvbuilder.cv')
  expect(names).not.toContain('dossier.cv')

  await guard.assertClean('guest draft offer is optional')
})
