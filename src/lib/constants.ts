import type {
  DateFormat,
  FontOption,
  MarginSize,
  PageLimit,
  PageSize,
  SectionType,
  TemplateDefinition,
  ThemeConfig,
} from '@/types/resume'

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: 'executive',
    name: 'Executive',
    description: 'Harvard-classic rule work. Dense, formal, exceptionally ATS-safe.',
    ats: 'Excellent',
  },
  {
    id: 'modern',
    name: 'Modern Tech',
    description: 'Accent-led headings with skill pills and an asymmetric masthead.',
    ats: 'Excellent',
  },
  {
    id: 'sidebar',
    name: 'Split Sidebar',
    description: 'Two columns: a tinted rail for contact, skills and education.',
    ats: 'Review layout',
  },
  {
    id: 'swiss',
    name: 'Minimal Swiss',
    description: 'Strict grid with dated gutters and generous negative space.',
    ats: 'Good',
  },
  {
    id: 'compact',
    name: 'Compact ATS',
    description: 'Dense single column, plain headings and no decoration. Built to parse.',
    ats: 'Excellent',
  },
  {
    id: 'banner',
    name: 'Bold Banner',
    description: 'Full-bleed accent masthead above a confident single-column body.',
    ats: 'Good',
  },
  {
    id: 'editorial',
    name: 'Editorial',
    description: 'Centred masthead, double rules and magazine section titles. Pairs with a serif.',
    ats: 'Good',
  },
  {
    id: 'timeline',
    name: 'Career Timeline',
    description: 'Dated gutter with a continuous rule and dots for every role.',
    ats: 'Good',
  },
]

/**
 * Self-hosted Han fallback (see the imports in `main.tsx`). Every document font
 * stack lists one of these *after* the Latin faces, so Latin text keeps its
 * typeface and only characters the Latin face lacks resolve to Noto — whose
 * cmap has no Kangxi-radical aliases, which is what keeps a printed PDF's text
 * layer in U+4E00–U+9FFF instead of U+2F00–U+2FDF.
 *
 * Two families, because a serif Latin face next to a sans Han face looks
 * mismatched in the printed document. Both are split by `unicode-range`, so a
 * browser downloads only the files covering the characters on the page.
 */
export const CJK_FALLBACK = "'Noto Sans TC Variable'"
export const CJK_SERIF_FALLBACK = "'Noto Serif TC Variable'"

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'inter',
    label: 'Inter',
    stack: `'Inter', 'Helvetica Neue', Arial, ${CJK_FALLBACK}, sans-serif`,
  },
  {
    id: 'roboto',
    label: 'Roboto',
    stack: `'Roboto', 'Helvetica Neue', Arial, ${CJK_FALLBACK}, sans-serif`,
  },
  {
    id: 'source-sans',
    label: 'Source Sans 3',
    stack: `'Source Sans 3', 'Segoe UI', Arial, ${CJK_FALLBACK}, sans-serif`,
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    stack: `'Merriweather', 'Iowan Old Style', Georgia, ${CJK_SERIF_FALLBACK}, serif`,
  },
  {
    id: 'lora',
    label: 'Lora',
    stack: `'Lora', 'Iowan Old Style', Georgia, ${CJK_SERIF_FALLBACK}, serif`,
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    stack: `'JetBrains Mono', 'SFMono-Regular', Consolas, ${CJK_FALLBACK}, monospace`,
  },
]

export function fontStackFor(id: string | undefined): string | undefined {
  if (!id) return undefined
  return FONT_OPTIONS.find((option) => option.id === id)?.stack
}

export const ACCENT_PRESETS = [
  { name: 'Navy', value: '#1e3a5f' },
  { name: 'Slate', value: '#334155' },
  { name: 'Emerald', value: '#047857' },
  { name: 'Burgundy', value: '#7f1d1d' },
  { name: 'Ink', value: '#111827' },
]

export const TEXT_PRESETS = [
  { name: 'Ink', value: '#111827' },
  { name: 'Charcoal', value: '#1f2937' },
  { name: 'Graphite', value: '#374151' },
  { name: 'Espresso', value: '#2c241b' },
]

export const MARGIN_MM: Record<MarginSize, number> = {
  compact: 12,
  normal: 16,
  generous: 21,
}

export const PAGE_DIMENSIONS: Record<PageSize, { width: number; height: number; widthMm: number; heightMm: number }> = {
  A4: { width: 210, height: 297, widthMm: 210, heightMm: 297 },
  Letter: { width: 215.9, height: 279.4, widthMm: 215.9, heightMm: 279.4 },
}

export const DATE_FORMATS: DateFormat[] = ['MM/YYYY', 'MMM YYYY', 'YYYY']

/**
 * The page the product aims for. It is a *target*, not a cap: the preview warns
 * past one page and offers Shrink to fit, but multi-page CVs stay valid and
 * every page is exported. `theme.pageLimit` is kept for stored drafts only and
 * is ignored by the UI and the calculators.
 */
export const PAGE_LIMIT: PageLimit = 1

/**
 * How many page sheets the preview draws. One sheet is a complete copy of the
 * document DOM, so an extreme import (hundreds of pages) would lock the tab.
 * Everything past this is still paginated, counted and exported; only the
 * visual copies are capped, and the extra pages are reported as "+N".
 */
export const PREVIEW_SHEET_CAP = 30

export const SECTION_DENSITIES = [
  { value: 0.72, label: 'Tight' },
  { value: 1, label: 'Normal' },
  { value: 1.28, label: 'Roomy' },
] as const

export const DEFAULT_THEME: ThemeConfig = {
  template: 'executive',
  fontFamily: 'inter',
  fontSize: 10,
  lineHeight: 1.4,
  textColor: '#111827',
  accentColor: '#1e3a5f',
  pageSize: 'A4',
  margin: 'normal',
  sectionSpacing: 1,
  headingFontFamily: '',
  headingScale: 1,
  pageLimit: 1,
  dateFormat: 'MMM YYYY',
  showIcons: true,
}

export const SECTION_LABELS: Record<SectionType, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  awards: 'Awards',
  languages: 'Languages',
  volunteering: 'Volunteering',
  custom: 'Custom Section',
}

export const SECTION_TYPES: SectionType[] = [
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'awards',
  'languages',
  'volunteering',
  'custom',
]

export const SKILL_LEVELS = [
  { value: 'hidden', label: 'No label' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
] as const

/** Types that move into the left rail of the Split Sidebar template. */
export const SIDEBAR_SECTION_TYPES: SectionType[] = [
  'skills',
  'education',
  'languages',
  'certifications',
  'awards',
]
