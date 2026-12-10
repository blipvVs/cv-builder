import { expect, test } from '@playwright/test'
import { stubSignedInSession } from '../support/session'

/**
 * Clicking a block on the canvas brings the matching block of the left editor
 * into view, so editing the bottom of the CV never leaves the panel showing
 * "Profile" at the top.
 */
test('the editor panel follows the block clicked on the canvas', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await stubSignedInSession(page)
  await page.goto('/app', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.editor-panel')).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss local storage notice' })
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click()

  const editorBody = page.locator('.editor-panel__body')
  expect(
    await editorBody.evaluate((node) => node.scrollHeight > node.clientHeight + 120),
  ).toBe(true)

  const cardIds = await editorBody
    .locator('.section-card')
    .evaluateAll((cards) => cards.map((card) => (card as HTMLElement).dataset.sectionId))
  const [firstId, secondId] = cardIds
  const lastId = cardIds[cardIds.length - 1]
  if (!firstId || !secondId || !lastId || cardIds.length < 3) {
    throw new Error('expected at least three section cards in the editor panel')
  }

  /** How the card sits inside the panel now: distance from the panel top. */
  const cardOffset = (id: string) =>
    editorBody.evaluate((node, sectionId) => {
      const target = node.querySelector<HTMLElement>(`[data-section-id="${sectionId}"]`)
      if (!target) return Number.NaN
      return target.getBoundingClientRect().top - node.getBoundingClientRect().top
    }, id)

  const clickOnCanvas = async (id: string, selector: string) => {
    const block = page.locator(`.stage-pages [data-section-id="${id}"]`).first()
    const target = block.locator(selector).first()
    await target.scrollIntoViewIfNeeded()
    await target.click()
  }

  // The report from the owner: reading the bottom of the CV while the panel sat
  // at "Profile". Clicking the last section must take the panel down with it.
  await clickOnCanvas(lastId, '.doc-h2')
  // The last card cannot reach the panel top (nothing below it to scroll past),
  // so the panel lands at its own end with that card in view.
  await expect
    .poll(() =>
      editorBody.evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop),
    )
    .toBeLessThan(8)
  await expect.poll(() => cardOffset(lastId)).toBeGreaterThanOrEqual(0)
  const panelHeight = await editorBody.evaluate((node) => node.clientHeight)
  expect(await cardOffset(lastId)).toBeLessThan(panelHeight)

  // And back up: an early section aligns at the top of the panel.
  await clickOnCanvas(firstId, '.doc-h2')
  await expect.poll(async () => Math.abs(await cardOffset(firstId))).toBeLessThan(40)

  // One entry inside a section means that section, not the entry.
  const item = page.locator(`.stage-pages [data-section-id="${secondId}"] .doc-item`).first()
  if (await item.count()) {
    await item.scrollIntoViewIfNeeded()
    await item.click()
    await expect.poll(async () => Math.abs(await cardOffset(secondId))).toBeLessThan(40)
  }

  // The name header is not a stored section: it belongs to the personal block
  // at the very top of the panel.
  const name = page.locator('.stage-pages [data-section-id="personal"] .doc-name').first()
  await name.scrollIntoViewIfNeeded()
  await name.click()
  await expect
    .poll(async () => Math.abs(await cardOffset('personal')))
    .toBeLessThan(40)
})
