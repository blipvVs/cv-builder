import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { STUB_DATABASE, stubSignedInSession } from '../support/session'
import {
  makeLargeResumeJson,
  makeOversizeResumeJson,
  makeVersionResume,
} from '../support/fixtures'

/**
 * M1 ⑧ — import under pressure.
 *
 * Every case goes through the real picker (`#cv-file`) and the real parser; no
 * store is seeded through `page.evaluate`. The IndexedDB record
 * (`cvbuilder.cv` / `state` / `active`) is read before and after so a failure
 * cannot hide behind "the dialog said no".
 *
 * Timings are recorded, not asserted against a fixed number: the point is to
 * show the main thread still answers and to leave real numbers in the report.
 */

interface StoreSnapshot {
  name: string
  count: number
  activeId: string
  ids: string[]
  names: string[]
}

async function readStore(page: Page): Promise<StoreSnapshot> {
  return page.evaluate(async (databaseName) => {
    const nameInput = document.querySelector<HTMLInputElement>('#personal-name')
    const stored = await new Promise<{
      versions?: { id: string; name: string }[]
      activeVersionId?: string
    } | null>((resolve) => {
      const open = indexedDB.open(databaseName)
      open.onerror = () => resolve(null)
      open.onsuccess = () => {
        const database = open.result
        if (!database.objectStoreNames.contains('state')) {
          database.close()
          resolve(null)
          return
        }
        const request = database.transaction('state', 'readonly').objectStore('state').get('active')
        request.onerror = () => resolve(null)
        request.onsuccess = () => {
          database.close()
          resolve(
            (request.result as
              | { versions?: { id: string; name: string }[]; activeVersionId?: string }
              | undefined) ?? null,
          )
        }
      }
    })

    const versions = stored?.versions ?? []
    return {
      name: nameInput?.value ?? '',
      count: versions.length,
      activeId: stored?.activeVersionId ?? '',
      ids: versions.map((version) => version.id),
      names: versions.map((version) => version.name),
    }
  }, STUB_DATABASE)
}

/** Two frames in a row: how long the main thread took to paint again. */
async function frameLatency(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const started = performance.now()
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - started)))
      }),
  )
}

async function openEditor(page: Page) {
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  // The lazy /app chunk is large; after the 5 MB case WebKit needs more than
  // the suite default to finish the next cold load.
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible({ timeout: 60_000 })
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

async function beginImport(page: Page) {
  await page.getByRole('button', { name: 'Upload PDF' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

async function upload(page: Page, name: string, buffer: Buffer) {
  await page.locator('#cv-file').setInputFiles({ name, mimeType: 'application/json', buffer })
}

const openDraft = (page: Page) =>
  page
    .getByRole('button', { name: /Open draft & continue|Import & save draft/ })
    .click()

test('⑧1 匯入 5 MB 合法 JSON（480px 照片）→ 內容正確、主執行緒仍可回應', async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000)
  const guard = await attachConsoleGuard(page)
  const fixture = makeLargeResumeJson()
  console.log(
    `[stress] payload ${(fixture.bytes / 1024 / 1024).toFixed(2)} MB, photo data URL ${(
      fixture.photoBytes / 1024
    ).toFixed(0)} KB`,
  )
  expect(fixture.bytes, 'fixture 沒有超過 5 MB，壓力不足').toBeGreaterThan(5 * 1024 * 1024)
  expect(fixture.bytes, 'fixture 超過 15 MB 會被擋，測不到成功路徑').toBeLessThan(15 * 1024 * 1024)

  await openEditor(page)
  const before = await readStore(page)
  const idleFrameMs = await frameLatency(page)

  const dialog = await beginImport(page)
  const startedAt = Date.now()
  await upload(page, 'stress-5mb.json', fixture.buffer)

  // Review stage must show the person in the file, not a spinner.
  await expect(dialog.getByText('Stress Candidate', { exact: false }).first()).toBeVisible({
    timeout: 120_000,
  })
  await openDraft(page)
  await expect(dialog).toBeHidden({ timeout: 120_000 })
  await expect(page.locator('#personal-name')).toHaveValue('Stress Candidate', {
    timeout: 120_000,
  })
  const importMs = Date.now() - startedAt

  const after = await readStore(page)
  expect(after.count, '5 MB 匯入沒有新增版本').toBe(before.count + 1)
  expect(after.name).toBe('Stress Candidate')

  // Real content, not just a name: the last section body must be on the page.
  const preview = page.locator('[aria-label="Resume preview"]')
  await expect(preview.getByText('Release notes 26').first()).toBeVisible({ timeout: 60_000 })

  // The UI must still take input and repaint after the import.
  const responseFrameMs = await frameLatency(page)
  const editStartedAt = Date.now()
  await page.locator('#personal-name').fill('Stress Candidate Edited')
  await expect(preview.getByText('Stress Candidate Edited').first()).toBeVisible({
    timeout: 60_000,
  })
  const editMs = Date.now() - editStartedAt

  console.log(
    `[stress] import ${importMs} ms · frame idle ${idleFrameMs.toFixed(0)} ms · frame after ${
      responseFrameMs.toFixed(0)
    } ms · rename round-trip ${editMs} ms`,
  )
  testInfo.annotations.push(
    { type: 'import-ms', description: String(importMs) },
    { type: 'frame-idle-ms', description: idleFrameMs.toFixed(0) },
    { type: 'frame-after-ms', description: responseFrameMs.toFixed(0) },
    { type: 'rename-ms', description: String(editMs) },
  )

  await guard.assertClean('⑧1 5 MB 匯入')
})

test('⑧2 超過 15 MB → 在 File.size 就擋、訊息可行動、不寫 store', async ({ page }) => {
  test.setTimeout(180_000)
  const guard = await attachConsoleGuard(page)
  const oversize = makeOversizeResumeJson(16)

  await openEditor(page)
  const before = await readStore(page)

  const dialog = await beginImport(page)
  const startedAt = Date.now()
  await upload(page, 'too-big.json', oversize)

  await expect(dialog.getByRole('alert')).toContainText(/larger than 15 MB/, {
    timeout: 30_000,
  })
  const rejectMs = Date.now() - startedAt
  // Actionable wording: says how big the file is / what to do, and offers a way out.
  await expect(dialog.getByRole('alert')).toContainText(/\d+(\.\d+)? MB/)
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible()
  await expect(dialog.getByText(/Reading .*…/)).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()

  const after = await readStore(page)
  expect(after, '被拒絕的檔案動到了已開啟的文件或版本清單').toEqual(before)
  console.log(`[stress] 16 MB refused in ${rejectMs} ms, store unchanged (${after.count} versions)`)

  await guard.assertClean('⑧2 超過 15 MB')
})

test('⑧3 十個版本來回切換 + 匯出 JSON → 內容與版本數正確', async ({ page }, testInfo) => {
  test.setTimeout(300_000)
  const guard = await attachConsoleGuard(page)

  await openEditor(page)
  const before = await readStore(page)

  // Ten distinct documents, imported through the dialog so each version has a
  // name, content and source file of its own.
  for (let index = 1; index <= 10; index += 1) {
    const dialog = await beginImport(page)
    await upload(page, `version-${index}.json`, makeVersionResume(index))
    await expect(dialog.getByText(`Version ${index}`, { exact: false }).first()).toBeVisible({
      timeout: 30_000,
    })
    await openDraft(page)
    await expect(dialog).toBeHidden()
    await expect(page.locator('#personal-name')).toHaveValue(`Version ${index}`)
  }

  const loaded = await readStore(page)
  expect(loaded.count, '版本數不是起始 + 10').toBe(before.count + 10)
  expect(loaded.names).toEqual(
    expect.arrayContaining(Array.from({ length: 10 }, (_, index) => `version ${index + 1}`)),
  )

  // Switch through all ten, newest import last so every click really switches.
  const versionButton = page.locator('.version-btn')
  for (let index = 1; index <= 10; index += 1) {
    await versionButton.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByTitle(`Restore version ${index}`).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('#personal-name')).toHaveValue(`Version ${index}`)
    await expect(versionButton).toContainText(`version ${index}`)
  }

  const afterSwitching = await readStore(page)
  expect(afterSwitching.count, '切換版本改變了版本數').toBe(loaded.count)
  // The store persists on a 400 ms debounce; poll instead of reading the
  // IndexedDB row the instant the dialog closes.
  await expect
    .poll(
      async () => {
        const snapshot = await readStore(page)
        return snapshot.names[snapshot.ids.indexOf(snapshot.activeId)]
      },
      { timeout: 15_000 },
    )
    .toBe('version 10')
  const activeName = 'version 10'

  // Export the active document as JSON and read it back.
  await versionButton.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const downloadPromise = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const download = await downloadPromise
  expect(await download.failure()).toBeNull()
  const filePath = testInfo.outputPath('version-10.json')
  await download.saveAs(filePath)
  const exported = JSON.parse(await readFile(filePath, 'utf8')) as {
    schemaVersion?: number
    personal?: { fullName?: string }
    sections?: { content?: string }[]
    versions?: unknown
  }

  expect(exported.schemaVersion).toBe(1)
  expect(exported.personal?.fullName).toBe('Version 10')
  expect(exported.sections?.[0]?.content).toContain('Version 10 body')
  // The backup is a single document by design; it must not smuggle the whole
  // version list into a file people share.
  expect(exported).not.toHaveProperty('versions')

  console.log(
    `[stress] 10 versions, active=${activeName}, export ${download.suggestedFilename()} (${(
      (await readFile(filePath)).byteLength / 1024
    ).toFixed(1)} KB)`,
  )

  await guard.assertClean('⑧3 十個版本切換與匯出')
})
