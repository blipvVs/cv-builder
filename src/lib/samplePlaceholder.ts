import { createSampleResume } from '@/lib/sampleData'
import { sanitizeHtml } from '@/lib/utils'
import { useResumeStore } from '@/store/useResumeStore'
import type { ResumeData, ResumeItem, ResumeVersion } from '@/types/resume'

/**
 * v0.4.6 — the demo CV is the first thing a visit opens, but every field that
 * still holds the demo's own words is drawn as a placeholder: pale, selected on
 * focus, and replaced wholesale by the first thing the person types.
 *
 * Nothing about the stored document changes. Whether a field is "still demo
 * text" is recomputed from the value on every render, so typing into one field
 * clears only that field's mark and the rest stay pale. Printing and PDF export
 * never read this module: they print the value as it is.
 */

type DemoMeta = Partial<Pick<ResumeVersion, 'origin' | 'importedAt' | 'sourceType'>>

const PERSONAL_FIELDS = [
  'fullName',
  'headline',
  'email',
  'phone',
  'location',
  'website',
  'linkedin',
  'github',
] as const

const ITEM_TEXT_FIELDS = ['title', 'subtitle', 'location', 'startDate', 'endDate', 'url'] as const

interface DemoIndex {
  /** Path -> demo text for plain fields and skill names. */
  text: Map<string, string>
  /** Path -> sanitized demo HTML for the summary and entry descriptions. */
  rich: Map<string, string>
  /** Demo entries by id, for values the template formats (dates) instead of printing raw. */
  items: Map<string, ResumeItem>
}

let index: DemoIndex | null = null

/**
 * Built once, lazily: `sanitizeHtml` needs a DOM, so this must not run at import
 * time. `createSampleResume` is deterministic — every id is fixed — which is
 * what makes comparing by id safe. An entry whose id was regenerated (a copy, a
 * new entry) simply is not found and never gets a placeholder mark.
 */
function demoIndex(): DemoIndex {
  if (index) return index
  const demo = createSampleResume()
  const text = new Map<string, string>()
  const rich = new Map<string, string>()
  const items = new Map<string, ResumeItem>()

  for (const field of PERSONAL_FIELDS) text.set(`personal:${field}`, demo.personal[field])

  for (const section of demo.sections) {
    const summary = sanitizeHtml(section.content)
    if (summary) rich.set(`section:${section.id}:content`, summary)
    for (const item of section.items) {
      items.set(item.id, item)
      for (const field of ITEM_TEXT_FIELDS) {
        const value = item[field]
        if (value) text.set(`item:${section.id}:${item.id}:${field}`, value)
      }
      const description = sanitizeHtml(item.description)
      if (description) rich.set(`item:${section.id}:${item.id}:description`, description)
      for (const skill of item.skills) {
        text.set(`item:${section.id}:${item.id}:skill:${skill.id}`, skill.name)
      }
    }
  }

  index = { text, rich, items }
  return index
}

/** The demo's text for a field path, or `undefined` for anything it does not have. */
export function demoTextValue(path: string): string | undefined {
  return demoIndex().text.get(path)
}

/** The demo's sanitized HTML for a rich-text path, or `undefined`. */
export function demoRichValue(path: string): string | undefined {
  return demoIndex().rich.get(path)
}

/** The demo entry with this id, used by dates the template formats itself. */
export function demoItemById(id: string): ResumeItem | undefined {
  return demoIndex().items.get(id)
}

let demoEntryIds: Set<string> | null = null

/** The demo's own entry ids, which a copy of it keeps even after it is edited. */
function demoEntryIdSet(): Set<string> {
  if (!demoEntryIds) {
    demoEntryIds = new Set(
      createSampleResume().sections.flatMap((section) => section.items.map((item) => item.id)),
    )
  }
  return demoEntryIds
}

/**
 * Whether a draft is the demo CV (or something built from it).
 *
 * A draft created straight from the sample (`origin: 'sample'`) stays demo-derived
 * even after the person replaces the name — the remaining untouched fields must
 * keep their placeholder look. A stored draft without `origin` (written before
 * the field existed) is recognised by the demo's name and inbox, or by carrying
 * the demo's own entry ids: a demo copy whose name was already replaced still
 * has them, while a draft built from scratch never does. A file import never
 * qualifies, even when it happens to contain the same name.
 */
export function isDemoDerived(data: ResumeData, meta?: DemoMeta): boolean {
  if (meta?.importedAt || meta?.sourceType) return false
  if (meta?.origin === 'sample') return true
  if (
    data.personal.fullName === 'Elena Marchetti' &&
    data.personal.email === 'elena.marchetti@hey.com'
  ) {
    return true
  }
  const ids = demoEntryIdSet()
  return data.sections.some((section) => section.items.some((item) => ids.has(item.id)))
}

/** `true` while `value` is still exactly the demo's words for this path. */
export function isDemoValue(
  data: ResumeData,
  path: string,
  value: string,
  meta?: DemoMeta,
): boolean {
  if (!value) return false
  return isDemoDerived(data, meta) && demoTextValue(path) === value
}

/** The derived flag for the draft that is open, for components with many fields. */
export function useDemoDraft(): boolean {
  return useResumeStore((state) => {
    const version = state.versions.find((entry) => entry.id === state.activeVersionId)
    return isDemoDerived(state.data, version)
  })
}

/** Per-field check once the draft-level flag is known (forms, preview text). */
export function demoTextMatches(demo: boolean, path: string, value: string): boolean {
  if (!demo || !value) return false
  return demoTextValue(path) === value
}

/** Per-field check for rich text blocks, compared after sanitizing. */
export function demoRichMatches(demo: boolean, path: string, html: string): boolean {
  if (!demo || !html) return false
  return demoRichValue(path) === sanitizeHtml(html)
}
