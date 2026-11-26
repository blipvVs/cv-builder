import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import {
  openDrafts,
  openEditor,
  pendingV03,
  recordApiCv,
  resumeFixture,
  importFixture,
} from './helpers'

/**
 * Requirement 3 — the encrypted cloud backup is removed, not explained.
 *
 * Owner's decision (2026-11-26): no backup entry point, and CV content is never
 * sent to D1 `cv_backups` / `cv_documents`. The assertion is a request count of
 * zero plus an absence check in all five locales, so a hidden button that still
 * calls the API cannot pass.
 */

const LOCALES = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko'] as const
const HTML_LANG: Record<(typeof LOCALES)[number], string> = {
  en: 'en',
  'zh-TW': 'zh-Hant',
  'zh-CN': 'zh-Hans',
  ja: 'ja',
  ko: 'ko',
}

test.describe('requirement 3 — CV content never leaves the browser', () => {
  test('no page or flow sends a single /api/cv request', async ({ page }) => {
    pendingV03('#3')
    const hits = recordApiCv(page)
    await stubSignedInSession(page)
    await openEditor(page)

    // A representative pass over everything that used to touch the cloud.
    await openDrafts(page)
    await page.keyboard.press('Escape')
    await importFixture(page, resumeFixture({ fullName: 'No Upload Candidate', experience: 1 }))
    await page.getByRole('button', { name: /Save draft now/ }).click()
    await page.goto('/login?manage=1', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    // Give a late effect nowhere to hide: the account page used to fetch the
    // cloud list on mount, and that request is exactly what must be gone.
    await page.waitForTimeout(1500)

    expect(hits, `cloud endpoints were called: ${hits.join(', ')}`).toEqual([])
  })

  test('the account page has no backup entry point in any language', async ({ page }) => {
    pendingV03('#3')
    await stubSignedInSession(page)

    for (const locale of LOCALES) {
      await page.addInitScript((value) => {
        window.localStorage.setItem('cvbuilder.locale.v1', value)
      }, locale)
      await page.goto('/login?manage=1', { waitUntil: 'networkidle' })
      await expect(page.locator('html')).toHaveAttribute('lang', HTML_LANG[locale])

      await expect(
        page.getByText(/encrypted cloud backup|cloud backup|雲端備份|云端备份|クラウドバックアップ|클라우드 백업/i),
        `${locale}: the removed feature is still visible`,
      ).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: /cloud copy|備份副本|备份副本|クラウドコピー|클라우드 복사/i }),
        `${locale}: a cloud copy button survives`,
      ).toHaveCount(0)
    }
  })

  test('the version dialog has no backup wording either', async ({ page }) => {
    pendingV03('#3')
    await stubSignedInSession(page)
    await openEditor(page)
    const dialog = await openDrafts(page)
    await expect(dialog.getByText(/cloud|備份|备份|クラウド|클라우드/i)).toHaveCount(0)
  })
})
