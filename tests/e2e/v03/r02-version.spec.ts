import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../../support/session'
import { openEditor, pendingV03, versionLabel } from './helpers'

/**
 * Requirement 2 — the app says which version it is.
 *
 * Decided: the version comes from `package.json` (no commit SHA, which leaks
 * internals and means nothing to a user) and appears on the landing footer,
 * the editor and the account page.
 */

const pkg = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
) as { version: string }

const PAGES = ['/', '/app', '/login?manage=1', '/privacy', '/terms'] as const

test.describe('requirement 2 — one version number, everywhere', () => {
  test('every page shows v<package.json version> and no commit SHA', async ({ page }) => {
    pendingV03('#2')
    await stubSignedInSession(page)
    const seen: string[] = []

    for (const path of PAGES) {
      if (path === '/app') {
        await openEditor(page)
      } else {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
      }
      const label = versionLabel(page)
      await expect(label, `${path} has no [data-testid="app-version"]`).toBeVisible()
      const text = ((await label.textContent()) ?? '').trim()
      expect(text, `${path} version`).toBe(`v${pkg.version}`)
      // A bare build hash would match this; a semver string does not.
      expect(text, `${path} must not print a commit SHA`).toMatch(/^v\d+\.\d+\.\d+$/)
      seen.push(text)
    }

    expect(new Set(seen).size, `pages disagree: ${seen.join(', ')}`).toBe(1)
  })

  test('the build under test is the v0.4.7 release', () => {
    pendingV03('#2 release version')
    // This is the release gate, not a UI check: it fails until the version bump
    // lands, which is exactly what the owner asked to see.
    expect(pkg.version).toBe('0.4.7')
  })
})
