import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { STUB_DATABASE, stubSignedInSession } from '../support/session'

/**
 * T3 — overwriting a draft keeps one previous copy, and that copy can be
 * swapped back and forth.
 *
 * The destructive path is what matters: a same-name upload used to replace a
 * draft with no way back. These checks drive the real dialogs (conflict notice,
 * confirm, toast), reload between restores, and then age the stored snapshot to
 * 31 days to prove both the button and the stored copy disappear while the
 * draft itself is untouched.
 */

const FILE_NAME = 'overwrite-snapshot.json'
const DRAFT_NAME = 'overwrite snapshot'
const PREVIEW = '[aria-label="Resume preview"]'

function fixture(fullName: string, headline: string) {
  return {
    app: 'cv-builder',
    schemaVersion: 1,
    personal: {
      fullName,
      headline,
      email: 'snapshot@example.com',
      phone: '+852 5555 0199',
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
        id: 'snap-summary',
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

async function upload(page: Page, fullName: string, headline: string) {
  await page.locator('.version-btn').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Upload file' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('#cv-file').setInputFiles({
    name: FILE_NAME,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture(fullName, headline))),
  })
  await expect(page.getByText(fullName, { exact: false }).first()).toBeVisible({
    timeout: 30_000,
  })
}

async function openDrafts(page: Page) {
  await page.locator('.version-btn').click()
  await expect(page.getByRole('dialog', { name: 'Drafts & resumes' })).toBeVisible()
}

async function restorePrevious(page: Page) {
  const restore = page.getByRole('button', {
    name: `Restore the previous version of ${DRAFT_NAME}`,
  })
  await expect(restore).toBeVisible()
  await restore.click()
  const confirm = page.getByRole('dialog', { name: 'Restore previous version' })
  await expect(confirm).toBeVisible()
  await expect(confirm.getByText(/kept as the previous version/)).toBeVisible()
  await confirm.getByRole('button', { name: 'Restore previous version' }).click()
}

/** A stored workspace whose only draft carries an already-expired snapshot. */
async function seedExpiredSnapshot(page: Page) {
  await page.evaluate(
    async ({ databaseName }) => {
      const now = Date.now()
      const personal = {
        fullName: 'Snapshot Two',
        headline: 'Second version',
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
      }
      const theme = {
        template: 'executive',
        fontFamily: 'inter',
        fontSize: 10,
        lineHeight: 1.4,
        textColor: '#111827',
        accentColor: '#2563eb',
        pageSize: 'A4',
        margin: 'normal',
        sectionSpacing: 1,
        headingFontFamily: '',
        headingScale: 1,
        pageLimit: 1,
        dateFormat: 'MMM YYYY',
        showIcons: true,
      }
      const payload = {
        version: 1,
        activeVersionId: 'ver_snapshot',
        versions: [
          {
            id: 'ver_snapshot',
            name: 'overwrite snapshot',
            updatedAt: now,
            data: { personal, sections: [] },
            theme,
            sourceFileName: 'overwrite-snapshot.json',
            sourceType: 'json',
            importedAt: now,
            previous: {
              data: {
                personal: { ...personal, fullName: 'Snapshot One', headline: 'First version' },
                sections: [],
              },
              theme,
              name: 'overwrite snapshot',
              savedAt: now - 31 * 24 * 60 * 60 * 1000,
              reason: 'import-overwrite',
            },
          },
        ],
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

async function readSnapshots(page: Page): Promise<{ name: string; hasPrevious: boolean }[]> {
  return page.evaluate(async (databaseName) => {
    const open = indexedDB.open(databaseName)
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await new Promise((resolve, reject) => {
        const request = database.transaction('state', 'readonly').objectStore('state').get('active')
        request.onsuccess = () =>
          resolve(
            request.result.versions.map((version: { name: string; previous?: unknown }) => ({
              name: version.name,
              hasPrevious: Boolean(version.previous),
            })),
          )
        request.onerror = () => reject(request.error)
      })
    } finally {
      database.close()
    }
  }, STUB_DATABASE)
}

test('e2e: 同名覆蓋 → 還原上一版 → 再按回到新版', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  await stubSignedInSession(page)
  await openEditor(page)

  // 1. 第一次匯入，成為目前草稿。
  await upload(page, 'Snapshot One', 'First version')
  await page.getByRole('button', { name: /Open draft & continue|Import & save draft/ }).click()
  await expect(page.locator('#personal-name')).toHaveValue('Snapshot One')

  // 2. 同名再上傳 → 衝突提示必須說明上一版會保留。
  await upload(page, 'Snapshot Two', 'Second version')
  const conflict = page.locator('.notice--warn').filter({ hasText: 'already exists' })
  await expect(conflict).toContainText('previous')
  await expect(conflict).toContainText('30 days')
  await page.getByRole('button', { name: `Replace “${DRAFT_NAME}”` }).click()

  // 3. toast 承諾 30 天，且頁面已是新內容。
  await expect(page.getByText(/The previous version is kept for 30 days/)).toBeVisible()
  await expect(page.locator('#personal-name')).toHaveValue('Snapshot Two')

  // 4. 草稿列看到上一版標籤，還原後回到舊內容。
  await openDrafts(page)
  await expect(page.getByText(/Previous version ·/).first()).toBeVisible()
  await restorePrevious(page)
  await expect(page.getByText(/Restored the version from/)).toBeVisible()
  await expect(page.locator('#personal-name')).toHaveValue('Snapshot One')

  // 5. 再按一次回到新版（交換，不是單向）。
  await openDrafts(page)
  await restorePrevious(page)
  await expect(page.locator('#personal-name')).toHaveValue('Snapshot Two')

  // 6. reload 後快照仍在（已寫進 IndexedDB，不只是 React state）。
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  await openDrafts(page)
  await expect(
    page.getByRole('button', { name: `Restore the previous version of ${DRAFT_NAME}` }),
  ).toBeVisible()
  await page.keyboard.press('Escape')

  await guard.assertClean('e2e 覆蓋→還原→再還原')
})

test('e2e: 30 天過期的快照在開機與存檔後消失，草稿不受影響', async ({ page }) => {
  test.setTimeout(180_000)
  await stubSignedInSession(page)
  // Boot on a public page first so the account database exists in this origin,
  // then write a 31-day-old snapshot into it. Filling it through the UI and
  // reloading would race the pagehide save, which writes the fresh in-memory
  // snapshot back over any change made outside the app.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
  await seedExpiredSnapshot(page)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

  // 7. 開機就先清掉：按鈕與標籤都不出現，內容仍是新的一版。
  await expect(page.locator('#personal-name')).toHaveValue('Snapshot Two')
  await openDrafts(page)
  await expect(page.getByText(/Previous version ·/)).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: `Restore the previous version of ${DRAFT_NAME}` }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')

  // 8. 一次存檔把清理寫回資料庫：版本與內容都在，只剩 `previous` 被移除。
  await page.getByRole('button', { name: 'Save draft now' }).click()
  await expect(page.locator('.save-state[data-state="saved"]').first()).toBeVisible({
    timeout: 15_000,
  })
  const stored = await readSnapshots(page)
  expect(stored.some((version) => version.name === DRAFT_NAME)).toBe(true)
  expect(stored.every((version) => !version.hasPrevious)).toBe(true)

  // 9. 快照沒了，草稿照樣能開、能改。
  await expect(page.locator('#personal-name')).toHaveValue('Snapshot Two')
  await page.locator('#personal-name').fill('Snapshot Two Edited')
  await expect(
    page.locator(PREVIEW).getByText('Snapshot Two Edited').first(),
  ).toBeVisible()
})

test('e2e: 舊資料沒有 previous 也能開、能改、不會出現還原按鈕', async ({ page }) => {
  test.setTimeout(180_000)
  await stubSignedInSession(page)
  // Establish the origin before writing storage: IndexedDB on about:blank is a
  // different (opaque) origin.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
  await page.evaluate(async (databaseName) => {
    // A workspace written by T1: versions have no `previous` field at all.
    const data = {
      personal: {
        fullName: 'Legacy Draft',
        headline: 'Written before snapshots',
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
      },
      sections: [],
    }
    const payload = {
      version: 1,
      activeVersionId: 'ver_legacy',
      versions: [
        {
          id: 'ver_legacy',
          name: 'Legacy Draft',
          updatedAt: Date.now() - 5 * 24 * 60 * 60 * 1000,
          data,
          theme: {
            template: 'executive',
            fontFamily: 'inter',
            fontSize: 10,
            lineHeight: 1.4,
            textColor: '#111827',
            accentColor: '#2563eb',
            pageSize: 'A4',
            margin: 'normal',
            sectionSpacing: 1,
            headingFontFamily: '',
            headingScale: 1,
            pageLimit: 1,
            dateFormat: 'MMM YYYY',
            showIcons: true,
          },
        },
      ],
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
  }, STUB_DATABASE)

  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(PREVIEW)).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
  await expect(page.locator('#personal-name')).toHaveValue('Legacy Draft')

  await openDrafts(page)
  await expect(
    page.getByRole('button', { name: `Restore the previous version of Legacy Draft` }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.locator('#personal-name').fill('Legacy Draft Edited')
  await expect(
    page.locator(PREVIEW).getByText('Legacy Draft Edited').first(),
  ).toBeVisible()
})
