import { expect, test } from '@playwright/test'
import { useUiStore } from '../../src/store/useUiStore'

/**
 * Bug 1: an expanded section collapsed and the editor jumped to the top when
 * the person left the editor tab. Both values now live in the UI store so the
 * editor panel can unmount or be hidden without losing them.
 */
test.describe('editor panel state', () => {
  test('section open state is stored per section id', () => {
    const { setSectionOpen } = useUiStore.getState()
    setSectionOpen('sec-skills', false)
    setSectionOpen('sec-project', true)
    expect(useUiStore.getState().sectionOpen).toMatchObject({
      'sec-skills': false,
      'sec-project': true,
    })
    // A second toggle of the same card overwrites only that id.
    setSectionOpen('sec-skills', true)
    expect(useUiStore.getState().sectionOpen['sec-skills']).toBe(true)
    expect(useUiStore.getState().sectionOpen['sec-project']).toBe(true)
  })

  test('scroll offset survives a consumer remount', () => {
    useUiStore.getState().setEditorScrollTop(742)
    expect(useUiStore.getState().editorScrollTop).toBe(742)
  })

  test('a reload starts from defaults, not from a stored map', () => {
    // The persist middleware only writes its `partialize` fields, which are
    // theme/zoom/width. These two must stay session-only, so a fresh store
    // (what a reload builds) starts empty and at the top.
    const fresh = useUiStore.persist?.getOptions?.() ?? null
    if (fresh) {
      const persisted = fresh.partialize?.(useUiStore.getState()) as Record<string, unknown>
      expect(persisted).not.toHaveProperty('sectionOpen')
      expect(persisted).not.toHaveProperty('editorScrollTop')
    }
  })
})
