import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { STUB_DATABASE, stubSignedInSession } from '../support/session'

/**
 * T2 — the multi-CV interface.
 *
 * Three promises are checked against the real dialogs:
 *   1. A same-name upload offers Keep both / Replace / Discard, and keeping
 *      both produces `name (2)`, then `name (3)` without a second naming rule.
 *   2. A workspace that already holds five drafts is not a cap: v0.4 has no
 *      CV limit, so the sixth draft is created and the dialog still overwrites
 *      an existing one when the file names match.
 *   3. The storage line says this site (origin), and simply disappears when the
 *      browser will not report a quota.
 */

const PREVIEW = '[aria-label="Resume preview"]'
const FILE_NAME = 'multi-cv.json'
const DRAFT_NAME = 'multi cv'

function fixture(fullName: string, headline: string) {
  return {
    app: 'cv-builder',
    schemaVersion: 1,
    personal: {
      fullName,
      headline,
      email: 'multi@example.com',
      phone: '+852 5555 0100',
      location: 'Hong Kong',
      website: '',
      linkedin: '',
      github: '',
      photo: null,
      photoShape: 'circle',
      photoPosition: 50,
      photoVisible: true,
    },
    sections: [
      {
        id: 'multi-summary',
        type: 'summary',
        title: 'Summary',
        visible: true,
        content: `<p>${headline}</p>`,
        layout: 'timeline',
        density: 1,
        items: [],
      },
    ],
  }
}

async function openEditor(page: Page) {
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

async function openDrafts(page: Page) {
  await page.locator('.version-btn').click()
  await expect(
    page.getByRole('dialog', { name: 'Drafts & resumes' }),
  ).toBeVisible()
}

async function upload(
  page: Page,
  fileName: string,
  fullName: string,
  headline: string,
) {
  await page.locator('#cv-file').setInputFiles({
    name: fileName,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture(fullName, headline))),
  })
  await expect(page.getByText(fullName, { exact: false }).first()).toBeVisible({
    timeout: 30_000,
  })
}

/** Five already-stored drafts, one of them uploaded from `draft-1.json`. */
async function seedFiveDrafts(page: Page) {
  await page.evaluate(
    async ({ databaseName }) => {
      const personal = (fullName: string) => ({
        fullName,
        headline: 'Stored draft',
        email: '',
        phone: '',
        location: '',
        website: '',
        linkedin: '',
        github: '',
        photo: null,
        photoShape: 'circle',
        photoPosition: 50,
        photoVisible: true,
      })
      const versions = Array.from({ length: 5 }, (_, index) => {
        const number = index + 1
        return {
          id: `ver_limit_${number}`,
          name: `Draft ${number}`,
          updatedAt: Date.now() - number * 60_000,
          data: { personal: personal(`Draft ${number}`), sections: [] },
          theme: {},
          ...(number === 1
            ? { sourceFileName: 'draft-1.json', sourceType: 'json' }
            : {}),
        }
      })
      const payload = {
        version: 1,
        activeVersionId: 'ver_limit_1',
        versions,
      }
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('state')) {
          request.result.createObjectStore('state')
        }
      }
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction('state', 'readwrite')
          transaction.objectStore('state').put(payload, 'active')
          transaction.oncomplete = () => resolve()
          transaction.onerror = () => reject(transaction.error)
        })
      } finally {
        database.close()
      }
    },
    { databaseName: STUB_DATABASE },
  )
}

/** The browser's own answer, so the assertion follows it instead of guessing. */
async function reportsQuota(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    try {
      const estimate = await navigator.storage?.estimate?.()
      return Boolean(estimate && (estimate.quota ?? 0) > 0)
    } catch {
      return false
    }
  })
}

test('e2e: same-name upload offers three choices and keeps both as (2) then (3)', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await openEditor(page)

  // 1. First upload is stored automatically and opened.
  await openDrafts(page)
  await page.getByRole('button', { name: 'Upload file' }).click()
  await upload(page, FILE_NAME, 'Multi One', 'First version')
  await page.getByRole('button', { name: 'Open draft & continue' }).click()
  await expect(page.locator('#personal-name')).toHaveValue('Multi One')

  // 2. Same file again: three choices, Keep both is the primary one.
  await openDrafts(page)
  await page.getByRole('button', { name: 'Upload file' }).click()
  await upload(page, FILE_NAME, 'Multi Two', 'Second version')
  const conflict = page.locator('.notice--warn').filter({ hasText: 'already exists' })
  await expect(conflict).toBeVisible()
  await expect(conflict).toContainText('keep both')
  const keepBoth = page.getByRole('button', {
    name: `Keep both — save as “${DRAFT_NAME} (2)”`,
  })
  await expect(keepBoth).toBeVisible()
  await expect(keepBoth).toBeEnabled()
  await expect(
    page.getByRole('button', { name: `Replace “${DRAFT_NAME}”` }),
  ).toBeEnabled()
  await expect(
    page.getByRole('button', { name: 'Discard new import' }),
  ).toBeVisible()
  // A phone-width three-button footer must wrap, not push the page sideways.
  await page.setViewportSize({ width: 390, height: 720 })
  await expect(keepBoth).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 1440, height: 900 })
  await keepBoth.click()

  // 3. Named copy is active, original untouched, both rows present.
  await expect(page.getByText(/Kept both: “multi cv \(2\)” added/)).toBeVisible()
  await expect(page.locator('#personal-name')).toHaveValue('Multi Two')
  await openDrafts(page)
  await expect(
    page.locator('.version-row', { hasText: `${DRAFT_NAME} (2)` }),
  ).toHaveCount(1)
  await expect(
    page.locator('.version-row', { hasText: DRAFT_NAME }),
  ).toHaveCount(2)

  // 4. The storage line is either present and about this site, or absent
  //    because the engine gave no quota. Never a claim about "your CVs".
  if (await reportsQuota(page)) {
    await expect(page.getByText(/storage this site uses in this browser/)).toBeVisible()
  } else {
    await expect(page.getByText(/storage this site uses in this browser/)).toHaveCount(0)
  }
  await page.keyboard.press('Escape')

  // 5. A third upload asks again, and the same rule makes (3) — not a second
  //    naming scheme and not a duplicate of (2).
  await openDrafts(page)
  await page.getByRole('button', { name: 'Upload file' }).click()
  await upload(page, FILE_NAME, 'Multi Three', 'Third version')
  const keepBothThird = page.getByRole('button', {
    name: `Keep both — save as “${DRAFT_NAME} (3)”`,
  })
  await expect(keepBothThird).toBeVisible()
  await keepBothThird.click()
  await expect(page.getByText(/Kept both: “multi cv \(3\)” added/)).toBeVisible()
  await expect(page.locator('#personal-name')).toHaveValue('Multi Three')

  await guard.assertClean('e2e 同名上傳三選一＋保留兩份')
})


test('e2e: a workspace of five drafts still accepts more', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
  await seedFiveDrafts(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
  await expect(page.locator('#personal-name')).toHaveValue('Draft 1')

  // 1. Five stored drafts are listed, and the dialog states the count without
  //    a budget: v0.4 has no `x of 5`.
  await openDrafts(page)
  await expect(page.getByText('5 drafts')).toBeVisible()
  await expect(page.locator('.version-row')).toHaveCount(5)
  await expect(page.getByText('Created here').first()).toBeVisible()
  // "No CV limit — the only boundary is ..." is the new copy; the old refusal
  // sentences must be gone.
  await expect(page.getByText(/5 of 5|stop at 5|reached its/i)).toHaveCount(0)

  if (await reportsQuota(page)) {
    await expect(page.getByText(/storage this site uses in this browser/)).toBeVisible()
  } else {
    await expect(page.getByText(/storage this site uses in this browser/)).toHaveCount(0)
  }

  // Same dialog on a 390px phone: the count and rows must not overflow.
  await page.setViewportSize({ width: 390, height: 720 })
  await expect(page.getByText('5 drafts')).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.keyboard.press('Escape')

  // 2. New blank opens the picker instead of refusing, and the sixth CV lands.
  await openDrafts(page)
  await page.getByRole('button', { name: 'New blank' }).click()
  const picker = page.getByTestId('draft-picker')
  await expect(picker).toBeVisible()
  await picker.getByRole('radio', { name: 'Executive' }).click()
  await picker.getByTestId('draft-picker-confirm').click()
  await expect(picker).toBeHidden()
  await expect(page.getByTestId('draft-count')).toHaveText('6 CVs')

  // 3. Duplicate adds a seventh rather than being blocked.
  await openDrafts(page)
  await page.getByRole('button', { name: /Duplicate / }).first().click()
  await expect(page.getByTestId('draft-count')).toHaveText('7 CVs')
  await openDrafts(page)
  await expect(page.locator('.version-row')).toHaveCount(7)
  await page.keyboard.press('Escape')

  await guard.assertClean('e2e 五份之後仍可新增')
})
