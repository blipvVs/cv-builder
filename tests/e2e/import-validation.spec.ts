import { expect, test, type Page } from '@playwright/test'
import { attachConsoleGuard } from '../support/console-guard'
import { STUB_DATABASE, stubSignedInSession } from '../support/session'

/**
 * M1 ② — the JSON import must refuse a broken file in words a person can act
 * on, and must not touch the document that is already open.
 *
 * Every case goes through the real dialog (`#cv-file`) and the real parser.
 * After each failure the test compares two things against a snapshot taken
 * before the upload:
 *   - the name field in the editor (`#personal-name`, i.e. the active version)
 *   - the IndexedDB record (`cvbuilder.cv` / `state` / `active`), which holds
 *     every version and the active id
 * A parser that throws *after* saving a draft would fail these assertions.
 */

const VALID = {
  app: 'cv-builder',
  schemaVersion: 1,
  personal: {
    fullName: 'Valid Candidate',
    headline: 'Engineer',
    email: 'valid@example.com',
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
  sections: [
    {
      id: 'valid-summary',
      type: 'summary',
      title: 'Summary',
      visible: true,
      content: '<p>Kept.</p>',
      layout: 'timeline',
      density: 1,
      items: [],
    },
  ],
  theme: {},
}

/** A backup written before `schemaVersion` existed. */
const LEGACY = {
  app: 'cv-builder',
  personal: {
    fullName: 'Legacy Candidate',
    headline: 'Old Format',
    email: 'legacy@example.com',
    photo: null,
    links: [],
  },
  sections: [
    {
      id: 'legacy-experience',
      type: 'experience',
      title: 'Experience',
      visible: true,
      content: '',
      items: [
        {
          id: 'legacy-item',
          visible: true,
          title: 'Analyst',
          subtitle: 'Legacy Co',
          startDate: '2019-03',
          endDate: '',
          current: true,
          description: '<ul><li>Kept exactly as written.</li></ul>',
          skills: [],
        },
      ],
    },
  ],
}

interface StoreSnapshot {
  name: string
  stored: string
}

async function readStore(page: Page): Promise<StoreSnapshot> {
  return page.evaluate(async (databaseName) => {
    const nameInput = document.querySelector<HTMLInputElement>('#personal-name')
    const stored = await new Promise<string>((resolve) => {
      const open = indexedDB.open(databaseName)
      open.onerror = () => resolve('unavailable')
      open.onsuccess = () => {
        const database = open.result
        if (!database.objectStoreNames.contains('state')) {
          database.close()
          resolve('no-store')
          return
        }
        const request = database.transaction('state', 'readonly').objectStore('state').get('active')
        request.onerror = () => resolve('read-error')
        request.onsuccess = () => {
          const value = request.result as
            | { versions?: { id: string }[]; activeVersionId?: string }
            | undefined
          database.close()
          resolve(
            value
              ? `${value.versions?.length ?? 0}|${value.activeVersionId ?? ''}|${value.versions
                  ?.map((version) => version.id)
                  .join(',')}`
              : 'empty',
          )
        }
      }
    })
    return { name: nameInput?.value ?? '', stored }
  }, STUB_DATABASE)
}

async function openEditor(page: Page) {
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="Resume preview"]')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()
}

async function openImporter(page: Page) {
  await page.getByRole('button', { name: 'Upload PDF' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

async function upload(page: Page, name: string, buffer: Buffer, mimeType = 'application/json') {
  await page.locator('#cv-file').setInputFiles({ name, mimeType, buffer })
}

test('匯入驗證：六種壞檔都回人話、都不寫 store', async ({ page }) => {
  test.setTimeout(240_000)
  const guard = await attachConsoleGuard(page)
  await openEditor(page)

  const before = await readStore(page)
  expect(before.name, '起始狀態沒有姓名欄位').toBeDefined()
  // Give a success path something stable to compare against: import the valid
  // fixture once, so a failure later cannot be confused with "nothing was
  // loaded yet".
  let dialog = await openImporter(page)
  await upload(page, 'baseline.json', Buffer.from(JSON.stringify(VALID)))
  await expect(dialog.getByText('Valid Candidate', { exact: false }).first()).toBeVisible({
    timeout: 20_000,
  })
  await dialog.getByRole('button', { name: /Open draft & continue|Import & save draft/ }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('#personal-name')).toHaveValue('Valid Candidate')

  const loaded = await readStore(page)
  expect(loaded.stored, '基準版本沒有寫進 IndexedDB').not.toBe('empty')

  const cases: { label: string; name: string; buffer: Buffer; message: RegExp }[] = [
    {
      label: '截斷 JSON',
      name: 'truncated.json',
      buffer: Buffer.from('{"personal":{"fullName":"Broken"'),
      message: /not valid JSON/,
    },
    {
      label: 'personal 是陣列',
      name: 'personal-array.json',
      buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, personal: [], sections: [] })),
      message: /personal details block is not an object/,
    },
    {
      label: 'sections 是字串',
      name: 'sections-string.json',
      buffer: Buffer.from(
        JSON.stringify({ schemaVersion: 1, personal: { fullName: 'X' }, sections: 'nope' }),
      ),
      message: /sections list is missing or is not a list/,
    },
    {
      label: '未知 schemaVersion 999',
      name: 'version-999.json',
      buffer: Buffer.from(
        JSON.stringify({ schemaVersion: 999, personal: { fullName: 'X' }, sections: [{ id: 'a' }] }),
      ),
      message: /newer version of cv-builder \(format v999\)/,
    },
    {
      label: 'schemaVersion 不是數字',
      name: 'version-text.json',
      buffer: Buffer.from(
        JSON.stringify({ schemaVersion: 'one', personal: { fullName: 'X' }, sections: [{ id: 'a' }] }),
      ),
      message: /not a version cv-builder\s+can read/,
    },
    {
      label: '缺 sections',
      name: 'missing-sections.json',
      buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, personal: { fullName: 'X' } })),
      message: /sections list is missing or is not a list/,
    },
    {
      label: 'sections 空陣列',
      name: 'empty-sections.json',
      buffer: Buffer.from(
        JSON.stringify({ schemaVersion: 1, personal: { fullName: 'X' }, sections: [] }),
      ),
      message: /sections list is empty/,
    },
    {
      label: '非 JSON（純文字）',
      name: 'plain.json',
      buffer: Buffer.from('This is not JSON at all.\nJust a note.'),
      message: /not valid JSON/,
    },
    {
      label: '非 JSON（二進位垃圾）',
      name: 'binary.json',
      buffer: Buffer.from([0x00, 0xff, 0x13, 0x88, 0x00, 0x42, 0x7f, 0x01]),
      message: /not valid JSON/,
    },
    {
      label: '超過 15 MB',
      name: 'too-big.json',
      // Valid JSON on purpose: the size guard must fire on File.size, before
      // the file is read or parsed.
      buffer: Buffer.from(
        `{"schemaVersion":1,"personal":{"fullName":"Big"},"sections":[{"id":"a"}],"pad":"${'a'.repeat(
          16 * 1024 * 1024,
        )}"}`,
      ),
      message: /larger than 15 MB/,
    },
  ]

  for (const testCase of cases) {
    dialog = await openImporter(page)
    await upload(page, testCase.name, testCase.buffer)

    await expect(
      dialog.getByRole('alert'),
      `${testCase.label}：沒有顯示錯誤訊息`,
    ).toContainText(testCase.message, { timeout: 30_000 })
    // The dialog must offer a way out instead of staying on a spinner.
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible({ timeout: 10_000 })
    await expect(dialog.getByText(/Reading .*…/)).toHaveCount(0)

    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()

    const after = await readStore(page)
    expect(after, `${testCase.label}：失敗的匯入動到了已開啟的文件`).toEqual(loaded)
  }

  await guard.assertClean('匯入驗證：壞檔')
})

test('匯入舊格式（沒有 schemaVersion）→ 自動升級成現行版本', async ({ page }) => {
  test.setTimeout(120_000)
  const guard = await attachConsoleGuard(page)
  await openEditor(page)

  const dialog = await openImporter(page)
  await upload(page, 'legacy-backup.json', Buffer.from(JSON.stringify(LEGACY)))
  await expect(dialog.getByText('Legacy Candidate', { exact: false }).first()).toBeVisible({
    timeout: 20_000,
  })
  await expect(dialog.getByText('Format recognised', { exact: false })).toBeVisible()
  await dialog.getByRole('button', { name: /Open draft & continue|Import & save draft/ }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('#personal-name')).toHaveValue('Legacy Candidate')
  await expect(
    page.locator('[aria-label="Resume preview"]').getByText('Kept exactly as written.').first(),
  ).toBeVisible()

  await guard.assertClean('舊格式升級')
})
