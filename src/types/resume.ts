export type TemplateId =
  | 'executive'
  | 'modern'
  | 'sidebar'
  | 'swiss'
  | 'compact'
  | 'banner'
  | 'editorial'
  | 'timeline'

export type PageSize = 'A4' | 'Letter'

export type MarginSize = 'compact' | 'normal' | 'generous'

export type DateFormat = 'MM/YYYY' | 'MMM YYYY' | 'YYYY'

/** 0 means “no page budget” (auto). */
export type PageLimit = 0 | 1 | 2 | 3

export type ImportSource = 'pdf' | 'docx' | 'json' | 'text' | 'manual'

export type SkillLevel = 'hidden' | 'beginner' | 'intermediate' | 'advanced' | 'expert'

export type SectionType =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'awards'
  | 'languages'
  | 'volunteering'
  | 'custom'

export type CustomLayout = 'bullets' | 'timeline'

export interface PersonalLink {
  id: string
  /** Optional display label; falls back to the URL when empty. */
  label: string
  url: string
}

export interface PersonalDetails {
  fullName: string
  headline: string
  email: string
  phone: string
  location: string
  website: string
  linkedin: string
  github: string
  /** Extra links such as a portfolio, blog or GitLab profile. */
  links?: PersonalLink[]
  photo: string | null
  photoShape: 'circle' | 'square'
  photoPosition: number
  photoVisible: boolean
}

export interface Skill {
  id: string
  name: string
  level: SkillLevel
}

export interface ResumeItem {
  id: string
  visible: boolean
  title: string
  subtitle: string
  location: string
  startDate: string
  endDate: string
  current: boolean
  url: string
  description: string
  /** Inline emphasis for the entry title, without changing the template. */
  titleBold?: boolean
  titleItalic?: boolean
  skills: Skill[]
}

export interface ResumeSection {
  id: string
  type: SectionType
  title: string
  visible: boolean
  content: string
  layout?: CustomLayout
  /** Per-section spacing multiplier (0.6–1.4). 1 is the template default. */
  density?: number
  /** Optional section-level typeface id; inherits the global font when unset. */
  fontFamily?: string
  /** Optional typeface id for this section's heading only. */
  headingFontFamily?: string
  /** Body text multiplier for this section (0.85–1.35). 1 keeps the global size. */
  fontScale?: number
  /** Heading multiplier for this section's title (0.7–2). 1 keeps the template size. */
  headingScale?: number
  /**
   * A section that belongs to the frame of a brand-new blank CV: its title is
   * shown even while it has no content, so the page opens with the structure
   * the person is about to fill in. Never set on sample or imported data.
   */
  skeleton?: boolean
  items: ResumeItem[]
}

export interface ResumeData {
  personal: PersonalDetails
  sections: ResumeSection[]
}

export interface ThemeConfig {
  template: TemplateId
  fontFamily: string
  fontSize: number
  lineHeight: number
  textColor: string
  accentColor: string
  pageSize: PageSize
  margin: MarginSize
  sectionSpacing: number
  /** Global heading typeface; empty means the body font. */
  headingFontFamily?: string
  /** Global heading size multiplier (0.7–2). 1 keeps the template default. */
  headingScale?: number
  /** The resume is designed for one page by default; 0 disables the warning. */
  pageLimit: PageLimit
  dateFormat: DateFormat
  showIcons: boolean
}

export type SnapshotReason = 'import-overwrite' | 'restore'

/**
 * One draft's immediate previous content: what an overwrite replaced, or what a
 * restore moved out of the page. Deliberately part of `ResumeVersion` rather
 * than a side map — it is written in the same `put` as the draft, it disappears
 * with the draft, and JSON/cloud backups only pick `data`/`theme`/`name`.
 */
export interface VersionSnapshot {
  data: ResumeData
  theme: ThemeConfig
  name: string
  /** When this content was still the live draft (= the `updatedAt` it had). */
  savedAt: number
  /**
   * When this copy was made. The 30-day window starts here, not at `savedAt`:
   * overwriting a draft nobody edited for months still gives a full window.
   * Missing on records written before the field existed, so readers fall back
   * to `savedAt` for those.
   */
  keptAt: number
  reason: SnapshotReason
  sourceFileName?: string
  sourceType?: ImportSource
}

export interface ResumeVersion {
  id: string
  name: string
  updatedAt: number
  data: ResumeData
  theme: ThemeConfig
  /** Original uploaded file, when this draft came from an import. */
  sourceFileName?: string
  sourceType?: ImportSource
  importedAt?: number
  /**
   * How a draft that did not come from a file was created. `sourceType` only
   * describes uploads; without this, blank/sample/copies all looked like
   * "Manual" in the list. Absent on drafts written before the field existed
   * and on seeds, which the list calls "Created here".
   */
  origin?: 'blank' | 'sample' | 'duplicate'
  /** At most one readable snapshot, kept for 30 days. Never exported. */
  previous?: VersionSnapshot
}

export interface TemplateDefinition {
  id: TemplateId
  name: string
  description: string
  ats: 'Excellent' | 'Good' | 'Review layout'
}

export interface FontOption {
  id: string
  label: string
  stack: string
}
