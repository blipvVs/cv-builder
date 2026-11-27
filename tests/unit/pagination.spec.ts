import { expect, test } from '@playwright/test'
import { paginationBudget, planPagination } from '../../src/lib/pagination'

/**
 * The one-click PDF export paints the slices `planPagination` returns, and the
 * preview shows its page count. Both read the same plan, so the arithmetic is
 * the contract: a block that would be cut must move whole to the next page and
 * leave white space behind, exactly like `break-inside: avoid` in print.
 */

test.describe('planPagination', () => {
  test('a document that fits one page is one slice', () => {
    const plan = planPagination([], 900, 1000)
    expect(plan.pages).toBe(1)
    expect(plan.slices).toEqual([{ start: 0, end: 900 }])
  })

  test('content just over the page height is two slices', () => {
    const plan = planPagination([], 1400, 1000)
    expect(plan.pages).toBe(2)
    expect(plan.slices).toEqual([
      { start: 0, end: 1000 },
      { start: 1000, end: 1400 },
    ])
  })

  test('an unbreakable block that straddles a boundary moves whole', () => {
    // A 300px entry starting at 900 would be cut at 1000.
    const blocks = [{ top: 900, height: 300 }]
    const plan = planPagination(blocks, 1200, 1000)
    expect(plan.pages).toBe(2)
    // The first page stops at the entry, leaving 100px of white space.
    expect(plan.slices).toEqual([
      { start: 0, end: 900 },
      { start: 900, end: 1200 },
    ])
  })

  test('a block taller than a page is ignored, because the engine must split it', () => {
    const blocks = [{ top: 100, height: 1200 }]
    const plan = planPagination(blocks, 1300, 1000)
    expect(plan.pages).toBe(2)
    expect(plan.slices[0]).toEqual({ start: 0, end: 1000 })
  })

  test('the budget is what the preview measures with, and never less than half a page', () => {
    expect(paginationBudget(1000, 60)).toBe(940)
    expect(paginationBudget(1000, 900)).toBe(500)
    // The preview passes the smaller budget, so the break lands at 940 rather
    // than 1000 and the export paints that same break.
    const plan = planPagination([{ top: 0, height: 900 }], 1400, 1000, 940)
    expect(plan.pages).toBe(2)
    expect(plan.slices).toEqual([
      { start: 0, end: 940 },
      { start: 940, end: 1400 },
    ])
  })

  test('the plan always ends at the content height', () => {
    const blocks = [
      { top: 300, height: 220 },
      { top: 520, height: 500 },
      { top: 1020, height: 200 },
    ]
    const plan = planPagination(blocks, 1220, 1000)
    expect(plan.slices[0].start).toBe(0)
    expect(plan.slices[plan.slices.length - 1].end).toBe(1220)
    expect(plan.pages).toBe(plan.slices.length)
  })
})
