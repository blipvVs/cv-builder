import { expect, test } from '@playwright/test'
import { createBlankResume } from '../../src/lib/sampleData'

/**
 * v0.4 #3 — "New blank" must start from a frame, not from an empty page.
 *
 * The frame is exactly the four sections the owner listed, each with its
 * heading visible while the body is empty. Nothing else may be pre-filled: a
 * blank CV that prints a fake employer or school would be worse than an empty
 * page.
 */

test.describe('new blank resume', () => {
  test('the frame is summary, experience, education and skills', () => {
    const data = createBlankResume()
    expect(data.sections.map((section) => section.type)).toEqual([
      'summary',
      'experience',
      'education',
      'skills',
    ])
    expect(data.sections.map((section) => section.title)).toEqual([
      'Professional Summary',
      'Work Experience',
      'Education',
      'Skills',
    ])
  })

  test('every section of the frame is marked skeleton', () => {
    const data = createBlankResume()
    for (const section of data.sections) {
      expect(section.skeleton, section.type).toBe(true)
      expect(section.visible, section.type).toBe(true)
      // Empty is the point: the heading shows because of the frame flag, not
      // because something has been typed in. The rendered heading is asserted
      // in tests/e2e/v04/core.spec.ts.
      expect(section.content, section.type).toBe('')
    }
  })

  test('no fake personal data and no fake entries', () => {
    const data = createBlankResume()
    expect(data.personal.fullName).toBe('')
    expect(data.personal.headline).toBe('')
    expect(data.personal.email).toBe('')
    expect(data.personal.photo).toBeNull()
    for (const section of data.sections) {
      for (const entry of section.items) {
        expect(entry.title).toBe('')
        expect(entry.subtitle).toBe('')
        expect(entry.description).toBe('')
        expect(entry.skills).toEqual([])
      }
    }
  })
})
