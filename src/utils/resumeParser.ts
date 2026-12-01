import { DEFAULT_THEME, FONT_OPTIONS, TEMPLATES } from '@/lib/constants'
import { readResumeDocumentJson } from '@/lib/schemaMigrations'
import { createItem, createSection } from '@/lib/sampleData'
import { clamp, parseDateValue, safePhotoDataUrl, sanitizeHtml, uid } from '@/lib/utils'
import type {
  DateFormat,
  MarginSize,
  PageSize,
  PersonalDetails,
  PersonalLink,
  ResumeData,
  ResumeItem,
  ResumeSection,
  SectionType,
  SkillLevel,
  TemplateId,
  ThemeConfig,
} from '@/types/resume'
import type { MessageKey } from '@/i18n/core'
import {
  detectColumns,
  layoutHintFrom,
  suggestTemplate,
  type ColumnLayout,
  type GeometryCell,
  type LayoutHint,
  type ParsedLine,
  type TemplateSuggestion,
} from '@/utils/pdfLayout'

export type { LayoutHint, ParsedLine, TemplateSuggestion }

export interface ParseResult {
  data: ResumeData
  theme: ThemeConfig
  stats: { lines: number; sections: number; items: number }
  warnings: MessageKey[]
  source: 'pdf' | 'docx' | 'json' | 'text'
  /** What the coordinates said about the source layout (empty for text/DOCX). */
  layoutHint: LayoutHint
  suggestion: TemplateSuggestion
}

const SECTION_ALIASES: Record<string, SectionType> = {
  summary: 'summary',
  'professional summary': 'summary',
  'executive summary': 'summary',
  profile: 'summary',
  'professional profile': 'summary',
  'personal profile': 'summary',
  about: 'summary',
  'about me': 'summary',
  objective: 'summary',
  'career objective': 'summary',
  'personal statement': 'summary',
  experience: 'experience',
  'work experience': 'experience',
  'professional experience': 'experience',
  'relevant experience': 'experience',
  'employment history': 'experience',
  employment: 'experience',
  'work history': 'experience',
  'career history': 'experience',
  education: 'education',
  'education and training': 'education',
  'academic background': 'education',
  'academic history': 'education',
  qualifications: 'education',
  skills: 'skills',
  'technical skills': 'skills',
  'core skills': 'skills',
  'core competencies': 'skills',
  competencies: 'skills',
  expertise: 'skills',
  technologies: 'skills',
  'tech stack': 'skills',
  'tools and technologies': 'skills',
  'skills and tools': 'skills',
  projects: 'projects',
  'selected projects': 'projects',
  project: 'projects',
  'key projects': 'projects',
  'personal projects': 'projects',
  portfolio: 'projects',
  certifications: 'certifications',
  certificates: 'certifications',
  'certifications and licenses': 'certifications',
  'licenses and certifications': 'certifications',
  licenses: 'certifications',
  awards: 'awards',
  honours: 'awards',
  honors: 'awards',
  achievements: 'awards',
  'awards and honors': 'awards',
  'awards and honours': 'awards',
  languages: 'languages',
  'language skills': 'languages',
  volunteering: 'volunteering',
  'volunteer experience': 'volunteering',
  'community involvement': 'volunteering',
  'community service': 'volunteering',
  interests: 'custom',
  publications: 'custom',
  references: 'custom',
  'additional information': 'custom',
}

const COMPACT_ALIASES: Record<string, SectionType> = Object.fromEntries(
  Object.entries(SECTION_ALIASES).map(([key, value]) => [key.replace(/[^a-z0-9]/g, ''), value]),
)

const DATE_TOKEN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?\\s+\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4}'

const RANGE_RE = new RegExp(
  `(${DATE_TOKEN})\\s*(?:–|—|-|to|until|through)\\s*(${DATE_TOKEN}|present|current|now|ongoing)`,
  'i',
)

const SINGLE_DATE_RE = new RegExp(DATE_TOKEN, 'i')

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/i
const PHONE_TEST_RE = /^[\d\s()+.-]+$/
const URL_RE = /(?:https?:\/\/|www\.)[^\s,;|]+|(?:linkedin|github)\.com\/[^\s,;|]+/gi
const URL_TEST_RE = /(?:https?:\/\/|www\.|(?:linkedin|github)\.com)/i

const BULLET_RE = /^\s*(?:[•▪◦‣·∙●○*\-–—]|\d{1,2}[.)])\s+/

const stripBullet = (line: string) => line.replace(BULLET_RE, '').trim()

const normalizeHeader = (line: string) =>
  line
    .toLowerCase()
    .replace(/[^\p{L}\p{N}& ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function detectHeader(line: string): { type: SectionType; title: string } | null {
  const trimmed = line.trim()
  if (!trimmed || trimmed.length > 48) return null
  if (BULLET_RE.test(trimmed)) return null
  if (RANGE_RE.test(trimmed)) return null
  const normalized = normalizeHeader(trimmed)
  if (!normalized) return null
  const alias = SECTION_ALIASES[normalized] ?? COMPACT_ALIASES[normalized.replace(/[^a-z0-9]/g, '')]
  if (alias) {
    return { type: alias, title: alias === 'custom' ? trimmed.replace(/:$/, '') : '' }
  }
  // Letter-spaced headings in PDFs ("E D U C A T I O N") despace to a known alias above.
  // Only explicit colon labels become custom sections; a name set in caps must never become one.
  const endsWithColon = /:$/.test(trimmed) && normalized.split(' ').length <= 4
  if (endsWithColon) {
    return { type: 'custom', title: trimmed.replace(/:$/, '') }
  }
  return null
}

function extractRange(text: string) {
  const match = text.match(RANGE_RE)
  if (!match) return null
  const startToken = match[1]
  const endToken = match[2]
  const isCurrent = /present|current|now|ongoing/i.test(endToken)
  const start = toStoredDate(startToken)
  const end = isCurrent ? '' : toStoredDate(endToken)
  return { start, end, current: isCurrent, raw: match[0] }
}

function extractSingleDate(text: string) {
  const match = text.match(SINGLE_DATE_RE)
  return match ? toStoredDate(match[0]) : ''
}

function toStoredDate(token: string) {
  const parsed = parseDateValue(token)
  if (!parsed) return token.trim()
  if (!parsed.month) return String(parsed.year)
  return `${parsed.year}-${String(parsed.month).padStart(2, '0')}`
}

function splitTitleAndSubtitle(text: string) {
  const cleaned = text.replace(/\s*\((?:[^)]*)\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
  const separators = [/\s+[—–]\s+/, /\s+\|\s+/, /\s+at\s+/i, /\s+@\s+/, /\s+·\s+/]
  for (const separator of separators) {
    const parts = cleaned.split(separator)
    if (parts.length >= 2 && parts[0].trim() && parts.slice(1).join(' ').trim()) {
      return { title: parts[0].trim(), subtitle: parts.slice(1).join(' — ').trim() }
    }
  }
  const commaParts = cleaned.split(/,\s+/)
  if (commaParts.length === 2 && commaParts[0].length < 70 && commaParts[1].length < 70) {
    return { title: commaParts[0].trim(), subtitle: commaParts[1].trim() }
  }
  return { title: cleaned, subtitle: '' }
}

function extractLocation(text: string) {
  const parenthetical = text.match(/\(([^)]+)\)/)
  if (parenthetical) {
    const candidate = parenthetical[1].trim()
    if (candidate.length < 48 && /[A-Za-z]/.test(candidate) && candidate.includes(',')) return candidate
  }
  const segments = text.split(/\s*[|·•]\s*/)
  for (const segment of segments) {
    if (/^[A-Z][\p{L} .'-]+,\s*[\p{L} .'-]{2,}$/u.test(segment.trim())) return segment.trim()
  }
  return ''
}

interface EntryDraft {
  heading: string[]
  bullets: { text: string; isBullet: boolean }[]
}

function draftEntries(lines: string[]): EntryDraft[] {
  const entries: EntryDraft[] = []
  let current: EntryDraft | null = null
  // Short, sentence-less lines seen after a dated entry. In a sidebar CV the
  // date of an entry can come last, so the next entry's title sits above its
  // date; those lines belong to the entry the next date opens, not to the
  // previous entry's bullets.
  let pendingMeta: string[] = []
  const hasAnyDate = lines.some((line) => RANGE_RE.test(line) || SINGLE_DATE_RE.test(line))

  const flushPending = () => {
    if (!current || !pendingMeta.length) {
      pendingMeta = []
      return
    }
    for (const meta of pendingMeta) current.bullets.push({ text: meta, isBullet: false })
    pendingMeta = []
  }

  const flush = () => {
    flushPending()
    if (current && (current.heading.length || current.bullets.length)) entries.push(current)
    current = null
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    const isBullet = BULLET_RE.test(line)
    const text = stripBullet(line)
    const range = extractRange(line)
    const singleDate = SINGLE_DATE_RE.test(line) && line.length < 110
    const currentHasRange = Boolean(
      current?.heading.some((heading) => RANGE_RE.test(heading) || SINGLE_DATE_RE.test(heading)),
    )

    if (isBullet) {
      if (!current) current = { heading: [], bullets: [] }
      flushPending()
      current.bullets.push({ text, isBullet: true })
      continue
    }

    if (range || singleDate) {
      if (current && current.heading.length > 0 && !currentHasRange && current.bullets.length === 0) {
        current.heading.push(line)
        pendingMeta = []
      } else {
        const carry = pendingMeta
        pendingMeta = []
        flush()
        current = { heading: [...carry, line], bullets: [] }
      }
      continue
    }

    if (!current) {
      current = { heading: [line], bullets: [] }
      continue
    }

    if (currentHasRange) {
      const looksLikeMeta = line.length <= 60 && !/[.!?]$/.test(line)
      if (looksLikeMeta && current.bullets.length === 0 && current.heading.length < 3) {
        current.heading.push(line)
      } else if (looksLikeMeta) {
        pendingMeta.push(line)
      } else {
        flushPending()
        current.bullets.push({ text, isBullet: false })
      }
      continue
    }

    if (hasAnyDate) {
      // Lines before the first date are usually title/company/location metadata.
      const looksLikeMeta = line.length <= 80 && !/[.!?]$/.test(line)
      if (current.bullets.length === 0 && current.heading.length < 3 && looksLikeMeta) {
        current.heading.push(line)
      } else {
        current.bullets.push({ text, isBullet: false })
      }
      continue
    }

    if (!hasAnyDate) {
      if (current.bullets.length > 0 || current.heading.length >= 2) {
        flush()
        current = { heading: [line], bullets: [] }
      } else {
        current.heading.push(line)
      }
      continue
    }

    current.bullets.push({ text, isBullet: false })
  }
  flush()
  return entries
}

function draftsToItems(entries: EntryDraft[], sectionType: SectionType): ResumeItem[] {
  return entries
    .map((entry) => {
      const headingText = entry.heading.join(' | ')
      const range = entry.heading.map((line) => extractRange(line)).find(Boolean) ?? null
      const cleanedHeading = entry.heading
        .map((line) => (range ? line.replace(range.raw, ' ') : line))
        .map((line) => line.replace(/^[\s|·•—–-]+|[\s|·•—–-]+$/g, ''))
        .filter(Boolean)

      let title = cleanedHeading[0] ?? ''
      let subtitle = cleanedHeading.slice(1).join(' · ')
      const location = extractLocation(headingText)
      if (!subtitle) {
        const split = splitTitleAndSubtitle(title)
        title = split.title
        subtitle = split.subtitle
      }
      if (location && subtitle.includes(location)) subtitle = subtitle.replace(location, '').replace(/[|·,\s]+$/, '').trim()

      let resolvedLocation = location
      const bullets = entry.bullets.filter((bullet) => {
        if (resolvedLocation || bullet.isBullet) return true
        const candidate = bullet.text.trim()
        if (
          /^[A-Z][\p{L} .'-]+,\s*[\p{L} .'-]{2,}$/u.test(candidate) &&
          candidate.length < 60
        ) {
          resolvedLocation = candidate
          return false
        }
        return true
      })

      const bulletHtml: string[] = []
      let listBuffer: string[] = []
      const flushList = () => {
        if (listBuffer.length) {
          bulletHtml.push(`<ul>${listBuffer.map((item) => `<li>${item}</li>`).join('')}</ul>`)
          listBuffer = []
        }
      }
      for (const bullet of bullets) {
        if (bullet.isBullet) {
          listBuffer.push(escapeHtml(bullet.text))
        } else {
          flushList()
          bulletHtml.push(`<p>${escapeHtml(bullet.text)}</p>`)
        }
      }
      flushList()

      const item = createItem({
        title: title.trim(),
        subtitle: subtitle.trim(),
        location: resolvedLocation,
        startDate: range?.start ?? '',
        endDate: range?.end ?? '',
        current: range?.current ?? false,
        description: bulletHtml.join(''),
      })

      if (sectionType === 'certifications' && !item.endDate) {
        item.endDate = extractSingleDate(headingText)
      }
      if (sectionType === 'certifications') {
        // The date belongs in the date field, not repeated inside the issuer
        // line ("Microsoft · Feb 2026" plus 2026-02 in the date column).
        const dateText = headingText.match(SINGLE_DATE_RE)?.[0]
        if (dateText) {
          item.subtitle = item.subtitle
            .replace(dateText, '')
            .replace(/[|·,\s]+$/, '')
            .trim()
        }
      }
      if (sectionType === 'languages') {
        const match = title.match(/^(.*?)\s*[—–-]\s*(.+)$/) ?? title.match(/^(.*?)\s*\(([^)]+)\)\s*$/)
        if (match) {
          item.title = match[1].trim()
          item.subtitle = match[2].trim()
        }
      }
      return item
    })
    .filter((item) => item.title || item.subtitle || item.description)
}

/** Is this line a bullet label such as "Scope: …" or "Tech: …"? */
function isLabelLine(line: string): boolean {
  return /^[A-Z0-9][^:]{0,60}:/.test(line)
}

interface ProjectDraft {
  title: string
  token: string
  separator: 'symbol' | 'dash' | 'space' | null
  subtitle: string
  company: string
  location: string
  body: string[]
}

const DATE_END = new RegExp(`(?:${DATE_TOKEN}|present|current|now|ongoing)`, 'i')
const PROJECT_TITLE_MAX = 120

/** Split a project/job heading into its title and trailing date, if any. */
function splitProjectTitle(
  line: string,
): { title: string; token: string; separator: ProjectDraft['separator'] } | null {
  if (line.length > PROJECT_TITLE_MAX || /[.!?]$/.test(line) || isLabelLine(line)) return null
  const symbol = line.match(new RegExp(`^(.*?)\\s*[·•|]\\s*(${DATE_END.source})\\s*$`, 'i'))
  if (symbol) return { title: symbol[1].trim(), token: symbol[2].trim(), separator: 'symbol' }
  const dash = line.match(new RegExp(`^(.*?)\\s+[–—-]\\s+(${DATE_END.source})\\s*$`, 'i'))
  if (dash) return { title: dash[1].trim(), token: dash[2].trim(), separator: 'dash' }
  const space = line.match(new RegExp(`^(.*?)\\s+(${DATE_END.source})\\s*$`, 'i'))
  if (space) return { title: space[1].trim(), token: space[2].trim(), separator: 'space' }
  return null
}

const isCompanyLine = (line: string) =>
  line.length >= 2 && line.length <= 70 && !/[.!?:]/.test(line) && !/[·•|]/.test(line)

const isLocationLine = (line: string) =>
  line.length >= 2 && line.length <= 40 && !/[.!?:]/.test(line)

/** Merge wrapped lines, then keep "Tech:" apart from the bullet list. */
function projectDescription(lines: string[]): string {
  const blocks: string[] = []
  for (const line of lines) {
    const label = isLabelLine(line)
    const previous = blocks[blocks.length - 1]
    const previousIsTech = Boolean(previous && /^tech\s*:/i.test(previous))
    if (previous && !previousIsTech && !/[.!?:]$/.test(previous) && !label) {
      blocks[blocks.length - 1] = `${previous} ${line}`
    } else {
      blocks.push(line)
    }
  }
  const tech = blocks.filter((line) => /^tech\s*:/i.test(line))
  const bullets = blocks.filter((line) => !/^tech\s*:/i.test(line))
  const html: string[] = tech.map((line) => `<p>${escapeHtml(line)}</p>`)
  if (bullets.length) {
    html.push(`<ul>${bullets.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>`)
  }
  return html.join('')
}

/**
 * A projects block very often contains several projects with no date of their
 * own, separated only by "Tech:" lines, and it can also hide a job whose role
 * sits after the projects of the previous employer ("Programmer Jul 2022" then
 * company and city). Grouping them keeps one bullet set per project instead of
 * turning every wrapped line into an item, and the job is handed back to the
 * experience section.
 */
function parseProjectBlock(lines: string[]): { items: ResumeItem[]; jobs: ResumeItem[] } {
  const drafts: ProjectDraft[] = []
  let current: ProjectDraft | null = null

  const start = (
    title: string,
    token: string,
    separator: ProjectDraft['separator'],
  ): ProjectDraft => {
    const draft: ProjectDraft = {
      title,
      token,
      separator,
      subtitle: '',
      company: '',
      location: '',
      body: [],
    }
    drafts.push(draft)
    return draft
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    const titled = splitProjectTitle(line)
    if (titled) {
      current = start(titled.title, titled.token, titled.separator)
      continue
    }
    if (!current) {
      current = start(line, '', null)
      continue
    }
    const jobCandidate =
      current.separator === 'space' &&
      Boolean(current.token) &&
      !/present|current|now|ongoing/i.test(current.token)
    if (jobCandidate && !current.company && isCompanyLine(line)) {
      current.company = line
      continue
    }
    if (jobCandidate && current.company && !current.location && isLocationLine(line)) {
      current.location = line
      continue
    }
    if (
      !current.subtitle &&
      !current.body.length &&
      !isLabelLine(line) &&
      !/[.!?]$/.test(line) &&
      line.length <= PROJECT_TITLE_MAX
    ) {
      current.subtitle = line.replace(/[\s·•|]+$/, '')
      continue
    }
    current.body.push(line)
  }

  const items: ResumeItem[] = []
  const jobs: ResumeItem[] = []
  for (const draft of drafts) {
    if (!draft.title) continue
    const isJob =
      draft.separator === 'space' && Boolean(draft.token) && Boolean(draft.company)
    const description = projectDescription(draft.body)
    const ongoing = /present|current|now|ongoing/i.test(draft.token)
    const storedDate = draft.token && !ongoing ? toStoredDate(draft.token) : ''

    if (isJob) {
      const subtitle = [draft.company, draft.location].filter(Boolean).join(' · ')
      jobs.push(
        createItem({
          title: draft.title,
          subtitle,
          location: draft.location,
          startDate: storedDate,
          // A role that only prints a start month is still the current job.
          current: Boolean(storedDate),
          description,
        }),
      )
      continue
    }

    items.push(
      createItem({
        title: draft.title,
        subtitle: draft.subtitle,
        startDate: storedDate,
        current: ongoing,
        description,
      }),
    )
  }
  return { items, jobs }
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function parseSummary(lines: string[]): string {
  const paragraphs: string[] = []
  let buffer: string[] = []
  const flush = () => {
    if (buffer.length) {
      paragraphs.push(`<p>${escapeHtml(buffer.join(' '))}</p>`)
      buffer = []
    }
  }
  for (const line of lines) {
    if (!line.trim()) {
      flush()
      continue
    }
    buffer.push(stripBullet(line.trim()))
  }
  flush()
  return paragraphs.join('')
}

function parseSkillGroups(lines: string[]): ResumeItem[] {
  const groups: ResumeItem[] = []
  const looseSkills: string[] = []
  let open: ResumeItem | null = null
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    // A label on its own line ("Languages:", "Frameworks :") opens the group
    // whose chips follow; without this the label became a skill of its own and
    // every chip after it collapsed into one "Core Skills" bucket.
    const labelOnly = line.match(/^([^:]{2,48}?)\s*:\s*$/)
    if (labelOnly) {
      open = createItem({ title: labelOnly[1].trim() })
      groups.push(open)
      continue
    }
    const colon = line.match(/^([^:]{2,48}):\s*(.+)$/)
    if (colon) {
      const group = createItem({ title: colon[1].trim() })
      group.skills = splitSkills(colon[2])
      groups.push(group)
      open = group
      continue
    }
    if (open) {
      open.skills.push(...splitSkills(line))
    } else {
      looseSkills.push(...line.split(/\s*[,•|·]\s*/).filter(Boolean))
    }
  }
  if (looseSkills.length) {
    const group = createItem({ title: 'Core Skills' })
    group.skills = looseSkills.map((name) => ({ id: uid('skill'), name: cleanSkillName(name), level: 'hidden' as const }))
    groups.push(group)
  }
  return groups.filter((group) => group.skills.length > 0)
}

const LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'expert']

function splitSkills(value: string) {
  const tokens = value
    .split(/\s*[,•|·;]\s*/)
    .map((token) => token.trim())
    .filter(Boolean)

  const skills: { id: string; name: string; level: SkillLevel }[] = []
  for (const token of tokens) {
    const levelName = token.toLowerCase().replace(/[^a-z]/g, '')
    // "Python · beginner" splits into two tokens; the level belongs to the
    // chip before it, not to a skill literally named "beginner".
    if (LEVELS.includes(levelName as SkillLevel) && skills.length) {
      skills[skills.length - 1].level = levelName as SkillLevel
      continue
    }
    const levelMatch = token.match(/^(.*?)\s*\(([^)]+)\)$/)
    const level = levelMatch
      ? LEVELS.find((entry) => levelMatch[2].toLowerCase().includes(entry))
      : undefined
    // "SQL(ORM)" and "Vue(2/3)" are names, not proficiency levels; only strip
    // the parentheses when they actually spell a level.
    skills.push({
      id: uid('skill'),
      name: cleanSkillName(level && levelMatch ? levelMatch[1] : token),
      level: (level ?? 'hidden') as SkillLevel,
    })
  }
  return skills
}

function cleanSkillName(name: string) {
  return name.replace(/\.$/, '').trim()
}

function parsePersonal(headerLines: string[], warnings: MessageKey[]): PersonalDetails {
  const personal: PersonalDetails = {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    linkedin: '',
    github: '',
    links: [],
    photo: null,
    photoShape: 'circle',
    photoPosition: 50,
    photoVisible: true,
  }

  const lines = headerLines.map((line) => line.trim()).filter(Boolean)
  if (!lines.length) return personal

  const isContactLine = (line: string) =>
    EMAIL_RE.test(line) ||
    URL_TEST_RE.test(line) ||
    (PHONE_TEST_RE.test(line.trim()) && /\d{7,}/.test(line.replace(/\D/g, ''))) ||
    /linkedin|github|portfolio/i.test(line)

  const nameCandidate = lines.find((line) => {
    if (isContactLine(line)) return false
    if (line.length > 60) return false
    return /[\p{L}]{2}/u.test(line)
  })
  if (nameCandidate) personal.fullName = nameCandidate.replace(/\s*[|·].*$/, '').trim()

  const allText = lines.join('  ')
  const stripped = allText.replace(EMAIL_RE, '  ').replace(URL_RE, '  ')

  const email = allText.match(EMAIL_RE)
  if (email) personal.email = email[0]

  for (const line of lines) {
    const urls = line.match(URL_RE)
    if (!urls) continue
    for (const url of urls) {
      const clean = url.replace(/[).,;]+$/, '')
      if (/linkedin\.com/i.test(clean)) personal.linkedin = clean
      else if (/github\.com/i.test(clean)) personal.github = clean
      else if (!personal.website) personal.website = clean
    }
  }

  if (!personal.website) {
    const domains = stripped.match(/\b(?:[a-z0-9-]+\.)+(?:com|io|dev|net|org|co|me|design|ai|app|studio)\b/gi) ?? []
    const candidate = domains.find((domain) => !/linkedin|github/i.test(domain))
    if (candidate) personal.website = candidate
  }

  // Phone numbers are often on the same extracted line as email and links.
  const phoneMatch = stripped.match(/(\+\d[\d\s().-]{6,}\d|\b\d{2,4}[\s.-]\d{2,4}[\s.-]\d{2,4}\b)/)
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '')
    if (digits.length >= 8 && digits.length <= 15) personal.phone = phoneMatch[0].trim()
  }

  // Location is matched line by line: joining the lines first let a name and a
  // city on neighbouring lines merge into one bogus location.
  for (const line of lines) {
    const candidate = line.match(/^[A-Z][\p{L}.'-]+(?:\s+[\p{L}.'-]+)*,\s*\S.*$/u)
    if (!candidate) continue
    const value = candidate[0].trim()
    if (value.length >= 60) continue
    if (/\d|@|https?:|www\./i.test(value)) continue
    if (personal.fullName && value.includes(personal.fullName)) continue
    personal.location = value
    break
  }

  const phoneDigits = personal.phone.replace(/\D/g, '')
  const headlineCandidate = lines.find((line) => {
    if (line === personal.fullName) return false
    if (line === personal.location) return false
    if (isContactLine(line)) return false
    if (RANGE_RE.test(line)) return false
    if (phoneDigits && line.replace(/\D/g, '') === phoneDigits) return false
    return line.length >= 3 && line.length <= 90
  })
  if (headlineCandidate) personal.headline = headlineCandidate.trim()

  if (!personal.fullName) warnings.push('import.warn.noName')
  if (!personal.email) warnings.push('import.warn.noEmail')

  return personal
}

interface Block {
  type: SectionType | 'header'
  title: string
  lines: string[]
}

function splitBlocks(lines: ParsedLine[]): Block[] {
  const blocks: Block[] = [{ type: 'header', title: '', lines: [] }]
  for (const line of lines) {
    const header = detectHeader(line.text)
    // Inside a skills block a bare "Languages:" / "Frameworks :" is a group
    // label, not the start of a new section (sidebars label their chip stacks
    // that way).
    const current = blocks[blocks.length - 1]
    const isSkillGroupLabel =
      header !== null &&
      current.type === 'skills' &&
      /^[^:]{2,48}?\s*:\s*$/.test(line.text.trim())
    if (header && !isSkillGroupLabel) {
      blocks.push({ type: header.type, title: header.title, lines: [] })
    } else {
      blocks[blocks.length - 1].lines.push(line.text)
    }
  }
  return blocks
}

export function parseResumeText(
  rawLines: string[] | ParsedLine[],
  source: 'pdf' | 'docx' | 'text' = 'text',
): ParseResult {
  const warnings: MessageKey[] = []
  const lines: ParsedLine[] = rawLines
    .map((entry) => (typeof entry === 'string' ? { text: entry, x: 0, y: 0, page: 1 } : { ...entry }))
    .map((line) => ({
      ...line,
      text: line.text.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim(),
    }))
    .filter((line, index, array) => !(line.text === '' && array[index - 1]?.text === ''))

  // Only real PDF coordinates produce a column layout; DOCX/text lines are
  // plain strings and never claim to know one.
  const columns = detectColumns(
    lines
      .filter((line) => line.pageWidth && line.pageWidth > 0)
      .map<GeometryCell>((line) => ({
        text: line.text,
        x: line.x,
        width: line.width ?? 0,
        y: line.y,
        page: line.page,
        pageWidth: line.pageWidth ?? 0,
      })),
  )

  const blocks = splitBlocks(orderForReading(lines, columns))
  const headerBlock = blocks.find((block) => block.type === 'header')
  const personal = parsePersonal(headerBlock?.lines ?? [], warnings)

  const sections: ResumeSection[] = []
  let itemCount = 0
  // Roles found inside a projects block (usually the next job, printed after
  // the previous employer's projects) are re-attached to Work Experience once
  // every block has been read, so they keep their place at the end of it.
  const pendingJobs: ResumeItem[] = []

  for (const block of blocks) {
    if (block.type === 'header') continue
    const contentLines = block.lines.filter((line) => line.trim())
    if (!contentLines.length) continue

    if (block.type === 'summary') {
      const content = parseSummary(block.lines)
      if (!content) continue
      const section = createSection('summary', 'Professional Summary', { content })
      sections.push(section)
      continue
    }

    if (block.type === 'skills') {
      const items = parseSkillGroups(block.lines)
      if (!items.length) continue
      sections.push(createSection('skills', 'Skills', { items }))
      itemCount += items.length
      continue
    }

    if (block.type === 'languages') {
      const items: ResumeItem[] = []
      for (const line of contentLines) {
        const levelOnly = line.match(/^[—–-]\s*(.+)$/)
        // "English" and "— Fluent" are separate text lines in a sidebar; the
        // dash line is the level of the language above it.
        if (levelOnly && items.length) {
          if (!items[items.length - 1].subtitle) items[items.length - 1].subtitle = levelOnly[1].trim()
          continue
        }
        const [name, ...rest] = line.split(/\s+[—–-]\s+/)
        const parenthetical = name.match(/^(.*?)\s*\(([^)]+)\)\s*$/)
        const title = (parenthetical ? parenthetical[1] : name).trim()
        const level = parenthetical ? parenthetical[2].trim() : rest.join(' — ').replace(/^[-—–\s]+/, '').trim()
        items.push(createItem({ title, subtitle: level }))
      }
      const filtered = items.filter((entry) => entry.title)
      if (!filtered.length) continue
      sections.push(createSection('languages', 'Languages', { items: filtered }))
      itemCount += filtered.length
      continue
    }

    if (block.type === 'projects') {
      const parsed = parseProjectBlock(block.lines)
      if (parsed.items.length) {
        // Several "Projects"/"Project" headings in one CV describe one section;
        // keep them together instead of creating a section per heading.
        let section = sections.find((entry) => entry.type === 'projects')
        if (!section) {
          section = createSection('projects', block.title || defaultTitleFor('projects'), { items: [] })
          sections.push(section)
        }
        section.items.push(...parsed.items)
        itemCount += parsed.items.length
      }
      pendingJobs.push(...parsed.jobs)
      continue
    }

    const items = draftsToItems(draftEntries(block.lines), block.type)
    if (!items.length) continue
    const title = block.title || defaultTitleFor(block.type)
    const section = createSection(block.type, title, { items })
    if (block.type === 'custom') section.layout = 'timeline'
    sections.push(section)
    itemCount += items.length
  }

  if (pendingJobs.length) {
    let experience = sections.find((entry) => entry.type === 'experience')
    if (!experience) {
      experience = createSection('experience', defaultTitleFor('experience'), { items: [] })
      const at = sections.findIndex((entry) => entry.type === 'projects')
      sections.splice(at < 0 ? sections.length : at, 0, experience)
    }
    experience.items.push(...pendingJobs)
    itemCount += pendingJobs.length
  }

  if (!sections.length) {
    const fallbackLines = lines.filter((line) => line.text.trim() && !EMAIL_RE.test(line.text) && !URL_RE.test(line.text))
    const items = fallbackLines.slice(0, 12).map((line) => createItem({ title: stripBullet(line.text) }))
    if (items.length) {
      sections.push(createSection('custom', 'Imported Content', { layout: 'bullets', items }))
      itemCount += items.length
      warnings.push('import.warn.noSections')
    }
  }

  // The parser's mapping is lossy by design in places (a line before the first
  // heading, an unknown heading, a contact label). Anything the sections do not
  // contain is appended here instead of disappearing: a bigger document is a
  // far better outcome than a silently smaller one.
  const recovered = recoverMissingLines(lines, personal, sections)
  if (recovered) {
    sections.push(recovered)
    itemCount += recovered.items.length
  }

  if (lines.length === 0) {
    warnings.push('import.warn.noText')
  }

  const layoutHint = {
    ...layoutHintFrom(
      columns,
      sections.map((section) => section.type),
    ),
    // Coordinates were measured even when they did not form a recognisable
    // two-column grid; the review screen still has enough to offer a choice.
    hasGeometry: lines.some((line) => Boolean(line.pageWidth && line.pageWidth > 0)),
  }
  const suggestion = suggestTemplate(layoutHint)
  const theme: ThemeConfig = suggestion.applied
    ? { ...DEFAULT_THEME, template: suggestion.applied }
    : { ...DEFAULT_THEME }

  return {
    data: { personal, sections },
    theme,
    stats: { lines: lines.length, sections: sections.length, items: itemCount },
    warnings,
    source,
    layoutHint,
    suggestion,
  }
}

/**
 * A two-column PDF is extracted as interleaved rows. Reading the main column
 * first and then the rail keeps each section's lines together, while anything
 * above the first heading (name, contact) stays the header block.
 */
function orderForReading(lines: ParsedLine[], columns: ColumnLayout | null): ParsedLine[] {
  if (!columns) return lines
  const firstHeader = lines.findIndex((line) => line.page === 1 && detectHeader(line.text))
  if (firstHeader <= 0) return lines
  const headerZone = lines.slice(0, firstHeader)
  const rest = lines.slice(firstHeader)
  const railIsLeft = columns.railSide === 'left'
  const inRail = (line: ParsedLine) =>
    railIsLeft ? line.x < columns.splitX : line.x >= columns.splitX
  const main = rest.filter((line) => !inRail(line))
  const rail = rest.filter(inRail)
  return [...headerZone, ...main, ...rail]
}

const MONTH_TOKENS = new Set([
  'jan', 'january', 'feb', 'february', 'mar', 'march', 'apr', 'april', 'may', 'jun', 'june',
  'jul', 'july', 'aug', 'august', 'sep', 'sept', 'september', 'oct', 'october', 'nov',
  'november', 'dec', 'december',
])

function comparisonTokens(text: string): string[] {
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

function outputText(personal: PersonalDetails, sections: ResumeSection[]): string {
  const parts: string[] = [
    personal.fullName,
    personal.headline,
    personal.email,
    personal.phone,
    personal.location,
    personal.website,
    personal.linkedin,
    personal.github,
    ...(personal.links ?? []).flatMap((link) => [link.label, link.url]),
  ]
  for (const section of sections) {
    parts.push(section.title, section.content)
    for (const item of section.items) {
      parts.push(
        item.title,
        item.subtitle,
        item.location,
        item.startDate,
        item.endDate,
        item.description,
        ...item.skills.map((skill) => skill.name),
        ...item.skills.map((skill) => skill.level),
      )
    }
  }
  return parts.join(' ')
}

function recoverMissingLines(
  lines: ParsedLine[],
  personal: PersonalDetails,
  sections: ResumeSection[],
): ResumeSection | null {
  const known = new Set(comparisonTokens(outputText(personal, sections)))
  if (sections.some((section) => section.items.some((item) => item.current))) {
    for (const token of ['present', 'current', 'now', 'ongoing']) known.add(token)
  }

  const missing: string[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    const text = line.text.trim()
    if (!text) continue
    // A heading is not "lost" just because its singular/plural differs from
    // the section title it produced (a "Project" heading becomes "Projects").
    if (detectHeader(text)) continue
    const tokens = comparisonTokens(text).filter((token) => token.length >= 2 && !MONTH_TOKENS.has(token))
    if (!tokens.length) continue
    if (tokens.every((token) => known.has(token))) continue
    const key = tokens.join(' ')
    if (seen.has(key)) continue
    seen.add(key)
    missing.push(text)
  }

  if (!missing.length) return null
  return createSection('custom', 'Other information', {
    layout: 'bullets',
    items: missing.map((text) => createItem({ title: text })),
  })
}

function defaultTitleFor(type: SectionType) {
  const titles: Record<SectionType, string> = {
    summary: 'Professional Summary',
    experience: 'Work Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    certifications: 'Certifications',
    awards: 'Awards',
    languages: 'Languages',
    volunteering: 'Volunteering',
    custom: 'Additional',
  }
  return titles[type]
}

function joinCells(cells: GeometryCell[], chipMode = false): string {
  let line = ''
  let previousEnd = -Infinity
  for (const cell of cells) {
    if (line) {
      const gap = cell.x - previousEnd
      // In a rail each skill is its own cell with a visible gap between them;
      // a plain space would merge "TypeScript SQL Python" into one skill. The
      // "·" separator is split again when skills are read.
      line += chipMode && gap > 4 ? ' · ' : ' '
    }
    line += cell.text
    previousEnd = cell.x + cell.width
  }
  return line.replace(/\s+/g, ' ').trim()
}

export function linesFromPdfPages(pages: GeometryCell[][], widths: number[]): ParsedLine[] {
  const columns = detectColumns(pages.flat())
  const output: ParsedLine[] = []

  pages.forEach((cells, index) => {
    const pageNumber = index + 1
    const rows = new Map<number, GeometryCell[]>()
    for (const cell of cells) {
      const key = Math.round(cell.y / 3)
      const row = rows.get(key) ?? []
      row.push(cell)
      rows.set(key, row)
    }

    const sortedKeys = [...rows.keys()].sort((a, b) => b - a)
    for (const key of sortedKeys) {
      const row = rows.get(key)!.sort((a, b) => a.x - b.x)
      const groups: GeometryCell[][] = []
      if (columns) {
        const left = row.filter((cell) => cell.x < columns.splitX)
        const right = row.filter((cell) => cell.x >= columns.splitX)
        if (left.length) groups.push(left)
        if (right.length) groups.push(right)
      } else {
        groups.push(row)
      }
      for (const group of groups) {
        const rail =
          columns !== null &&
          (columns.railSide === 'left'
            ? group[0].x < columns.splitX
            : group[0].x >= columns.splitX)
        const text = joinCells(group, rail)
        if (!text) continue
        const right = Math.max(...group.map((cell) => cell.x + cell.width))
        output.push({
          text,
          x: group[0].x,
          y: group[0].y,
          page: pageNumber,
          pageWidth: widths[index],
          width: Math.max(0, right - group[0].x),
        })
      }
    }
    if (pageNumber < pages.length) {
      output.push({ text: '', x: 0, y: 0, page: pageNumber, pageWidth: widths[index] })
    }
  })

  return output
}

async function extractPdfLines(file: File): Promise<ParsedLine[]> {
  const pdfjs = await import('pdfjs-dist')
  // Loaded here rather than at module scope so the parser can still be
  // imported by unit tests outside Vite (which cannot resolve `?url`).
  const pdfWorker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker
  const buffer = await file.arrayBuffer()
  const document = await pdfjs.getDocument({ data: buffer }).promise
  const pages: GeometryCell[][] = []
  const widths: number[] = []

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    widths[pageNumber - 1] = viewport.width
    const content = await page.getTextContent()
    const cells: GeometryCell[] = []
    for (const item of content.items) {
      if (!('str' in item)) continue
      const text = item.str.trim()
      if (!text) continue
      const transform = item.transform as number[]
      cells.push({
        text,
        x: transform[4],
        width: item.width,
        y: transform[5],
        page: pageNumber,
        pageWidth: viewport.width,
      })
    }
    pages.push(cells)
  }

  await document.destroy()
  return linesFromPdfPages(pages, widths)
}

async function extractDocxLines(file: File): Promise<string[]> {
  const mammoth = await import('mammoth/mammoth.browser.js')
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return result.value.split(/\r?\n/).map((line) => line.trim())
}

export async function parseResumeFile(file: File): Promise<ParseResult> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''

  if (file.size > 15 * 1024 * 1024) {
    throw new Error(
      'That file is larger than 15 MB, which is more than this importer reads. ' +
        'Export a smaller file, or split the document, then try again.',
    )
  }

  if (extension === 'json') {
    const text = await file.text()
    // Size, nesting, version and shape are checked before anything is
    // normalised or written to the store; see `schemaMigrations.ts`.
    const document = readResumeDocumentJson(text)
    const theme = normalizeTheme(document.record.theme)
    const data = normalizeResumeData(document.record)
    const itemCount = data.sections.reduce((total, section) => total + section.items.length, 0)
    const layoutHint = layoutHintFrom(
      null,
      data.sections.map((section) => section.type),
    )
    return {
      data,
      theme,
      stats: { lines: 0, sections: data.sections.length, items: itemCount },
      warnings: [],
      source: 'json',
      layoutHint,
      suggestion: {
        applied: null,
        recommended: theme.template,
        score: 0,
        confident: false,
      },
    }
  }

  if (extension === 'pdf') {
    const lines = await extractPdfLines(file)
    if (!lines.some((line) => line.text.trim())) {
      throw new Error(
        'This PDF contains no selectable text — it is an image-only export (screenshot or flattened design). Upload a text-based PDF or DOCX, or import a cv-builder JSON backup instead.',
      )
    }
    return parseResumeText(lines, 'pdf')
  }

  if (extension === 'docx' || extension === 'doc') {
    const lines = await extractDocxLines(file)
    return parseResumeText(lines, 'docx')
  }

  if (extension === 'txt' || extension === 'md') {
    const lines = (await file.text()).split(/\r?\n/)
    return parseResumeText(lines, 'text')
  }

  throw new Error('Unsupported file type. Upload a PDF, DOCX, TXT or JSON file.')
}

/** Validate and normalise native app JSON or a JSON Resume document. */
export function normalizeResumeData(input: unknown): ResumeData {
  if (!input || typeof input !== 'object') throw new Error('The file does not contain a resume object.')
  const record = input as Record<string, unknown>

  if (record.personal && Array.isArray(record.sections)) {
    return normalizeNative(record)
  }

  if (record.basics && typeof record.basics === 'object') {
    return fromJsonResume(record)
  }

  throw new Error('Unrecognised resume format. Import a cv-builder JSON export or a JSON Resume file.')
}

function normalizeNative(record: Record<string, unknown>): ResumeData {
  const personalInput = (record.personal ?? {}) as Partial<PersonalDetails>
  const personal: PersonalDetails = {
    fullName: stringValue(personalInput.fullName),
    headline: stringValue(personalInput.headline),
    email: stringValue(personalInput.email),
    phone: stringValue(personalInput.phone),
    location: stringValue(personalInput.location),
    website: stringValue(personalInput.website),
    linkedin: stringValue(personalInput.linkedin),
    github: stringValue(personalInput.github),
    links: normalizeLinks(personalInput.links),
    photo: safePhotoDataUrl(personalInput.photo),
    photoShape: personalInput.photoShape === 'square' ? 'square' : 'circle',
    photoPosition: clamp(Number(personalInput.photoPosition) || 50, 0, 100),
    photoVisible: personalInput.photoVisible !== false,
  }

  const sections = (record.sections as unknown[]).map((entry) => {
    const section = (entry ?? {}) as Record<string, unknown>
    const type = isSectionType(section.type) ? section.type : 'custom'
    const items = Array.isArray(section.items) ? section.items.map(normalizeItem) : []
    return {
      id: stringValue(section.id) || uid('section'),
      type,
      title: stringValue(section.title) || defaultTitleFor(type),
      visible: section.visible !== false,
      content: sanitizeHtml(stringValue(section.content)),
      layout: section.layout === 'bullets' ? 'bullets' : 'timeline',
      density: typeof section.density === 'number' ? clamp(section.density, 0.6, 1.4) : 1,
      fontFamily: stringValue(section.fontFamily) || undefined,
      headingFontFamily: stringValue(section.headingFontFamily) || undefined,
      fontScale: typeof section.fontScale === 'number' ? clamp(section.fontScale, 0.85, 1.35) : 1,
      headingScale: typeof section.headingScale === 'number' ? clamp(section.headingScale, 0.7, 2) : 1,
      items,
    } satisfies ResumeSection
  })

  if (!sections.length) throw new Error('The resume contains no sections.')
  return { personal, sections }
}

function normalizeItem(entry: unknown): ResumeItem {
  const item = (entry ?? {}) as Record<string, unknown>
  return {
    id: stringValue(item.id) || uid('item'),
    visible: item.visible !== false,
    title: stringValue(item.title),
    subtitle: stringValue(item.subtitle),
    location: stringValue(item.location),
    startDate: stringValue(item.startDate),
    endDate: stringValue(item.endDate),
    current: item.current === true,
    url: stringValue(item.url),
    description: sanitizeHtml(stringValue(item.description)),
    titleBold: item.titleBold === true,
    titleItalic: item.titleItalic === true,
    skills: Array.isArray(item.skills)
      ? item.skills.map((skillEntry) => {
          const skill = (skillEntry ?? {}) as Record<string, unknown>
          const level = stringValue(skill.level)
          return {
            id: stringValue(skill.id) || uid('skill'),
            name: stringValue(skill.name),
            level: (LEVELS.includes(level as SkillLevel) || level === 'hidden' ? level : 'hidden') as SkillLevel,
          }
        })
      : [],
  }
}

function isSectionType(value: unknown): value is SectionType {
  return (
    typeof value === 'string' &&
    ['summary', 'experience', 'education', 'skills', 'projects', 'certifications', 'awards', 'languages', 'volunteering', 'custom'].includes(value)
  )
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeLinks(value: unknown): PersonalLink[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const link = entry as Partial<PersonalLink>
    const url = stringValue(link.url)
    if (!url) return []
    return [{ id: stringValue(link.id) || uid('link'), label: stringValue(link.label), url }]
  })
}

function fromJsonResume(record: Record<string, unknown>): ResumeData {
  const basics = (record.basics ?? {}) as Record<string, unknown>
  const location = (basics.location ?? {}) as Record<string, unknown>
  const profiles = Array.isArray(basics.profiles) ? (basics.profiles as Record<string, unknown>[]) : []

  const personal: PersonalDetails = {
    fullName: stringValue(basics.name),
    headline: stringValue(basics.label),
    email: stringValue(basics.email),
    phone: stringValue(basics.phone),
    location: [stringValue(location.city), stringValue(location.region), stringValue(location.country)]
      .filter(Boolean)
      .join(', '),
    website: stringValue(basics.url) || stringValue(basics.website),
    linkedin: stringValue(profiles.find((profile) => /linkedin/i.test(stringValue(profile.network)))?.url),
    github: stringValue(profiles.find((profile) => /github/i.test(stringValue(profile.network)))?.url),
    links: profiles
      .filter((profile) => {
        const network = stringValue(profile.network)
        const url = stringValue(profile.url)
        return Boolean(url) && !/linkedin|github/i.test(network)
      })
      .map((profile) => ({
        id: uid('link'),
        label: stringValue(profile.network),
        url: stringValue(profile.url),
      })),
    photo: safePhotoDataUrl(basics.image),
    photoShape: 'circle',
    photoPosition: 50,
    photoVisible: true,
  }

  const sections: ResumeSection[] = []

  if (stringValue(basics.summary)) {
    sections.push(createSection('summary', 'Professional Summary', { content: `<p>${escapeHtml(stringValue(basics.summary))}</p>` }))
  }

  const work = Array.isArray(record.work) ? (record.work as Record<string, unknown>[]) : []
  if (work.length) {
    sections.push(
      createSection('experience', 'Work Experience', {
        items: work.map((entry) => {
          const highlights = Array.isArray(entry.highlights) ? entry.highlights.map(stringValue).filter(Boolean) : []
          const summary = stringValue(entry.summary)
          return createItem({
            title: stringValue(entry.position),
            subtitle: stringValue(entry.name),
            location: stringValue(entry.location),
            startDate: stringValue(entry.startDate),
            endDate: stringValue(entry.endDate),
            url: stringValue(entry.url),
            description: [
              summary ? `<p>${escapeHtml(summary)}</p>` : '',
              highlights.length ? `<ul>${highlights.map((highlight) => `<li>${escapeHtml(highlight)}</li>`).join('')}</ul>` : '',
            ].join(''),
          })
        }),
      }),
    )
  }

  const education = Array.isArray(record.education) ? (record.education as Record<string, unknown>[]) : []
  if (education.length) {
    sections.push(
      createSection('education', 'Education', {
        items: education.map((entry) => {
          const courses = Array.isArray(entry.courses) ? entry.courses.map(stringValue).filter(Boolean) : []
          return createItem({
            title: [stringValue(entry.studyType), stringValue(entry.area)].filter(Boolean).join(', '),
            subtitle: stringValue(entry.institution),
            startDate: stringValue(entry.startDate),
            endDate: stringValue(entry.endDate),
            url: stringValue(entry.url),
            description: [
              stringValue(entry.score) ? `<p>Grade: ${escapeHtml(stringValue(entry.score))}</p>` : '',
              courses.length ? `<ul>${courses.map((course) => `<li>${escapeHtml(course)}</li>`).join('')}</ul>` : '',
            ].join(''),
          })
        }),
      }),
    )
  }

  const skills = Array.isArray(record.skills) ? (record.skills as Record<string, unknown>[]) : []
  if (skills.length) {
    sections.push(
      createSection('skills', 'Skills', {
        items: skills.map((group) => {
          const keywords = Array.isArray(group.keywords) ? group.keywords.map(stringValue).filter(Boolean) : []
          return createItem({
            title: stringValue(group.name) || 'Skills',
            skills: keywords.map((keyword) => ({ id: uid('skill'), name: keyword, level: 'hidden' as SkillLevel })),
          })
        }),
      }),
    )
  }

  const projects = Array.isArray(record.projects) ? (record.projects as Record<string, unknown>[]) : []
  if (projects.length) {
    sections.push(
      createSection('projects', 'Projects', {
        items: projects.map((entry) => {
          const highlights = Array.isArray(entry.highlights) ? entry.highlights.map(stringValue).filter(Boolean) : []
          return createItem({
            title: stringValue(entry.name),
            subtitle: stringValue(entry.roles),
            url: stringValue(entry.url),
            startDate: stringValue(entry.startDate),
            endDate: stringValue(entry.endDate),
            description: [
              stringValue(entry.description) ? `<p>${escapeHtml(stringValue(entry.description))}</p>` : '',
              highlights.length ? `<ul>${highlights.map((highlight) => `<li>${escapeHtml(highlight)}</li>`).join('')}</ul>` : '',
            ].join(''),
          })
        }),
      }),
    )
  }

  const certificates = Array.isArray(record.certificates) ? (record.certificates as Record<string, unknown>[]) : []
  if (certificates.length) {
    sections.push(
      createSection('certifications', 'Certifications', {
        items: certificates.map((entry) =>
          createItem({
            title: stringValue(entry.name),
            subtitle: stringValue(entry.issuer),
            endDate: stringValue(entry.date),
            url: stringValue(entry.url),
          }),
        ),
      }),
    )
  }

  const awards = Array.isArray(record.awards) ? (record.awards as Record<string, unknown>[]) : []
  if (awards.length) {
    sections.push(
      createSection('awards', 'Awards', {
        items: awards.map((entry) =>
          createItem({
            title: stringValue(entry.title),
            subtitle: stringValue(entry.awarder),
            endDate: stringValue(entry.date),
            description: stringValue(entry.summary) ? `<p>${escapeHtml(stringValue(entry.summary))}</p>` : '',
          }),
        ),
      }),
    )
  }

  const languages = Array.isArray(record.languages) ? (record.languages as Record<string, unknown>[]) : []
  if (languages.length) {
    sections.push(
      createSection('languages', 'Languages', {
        items: languages.map((entry) =>
          createItem({
            title: stringValue(entry.language),
            subtitle: stringValue(entry.fluency),
          }),
        ),
      }),
    )
  }

  const volunteer = Array.isArray(record.volunteer) ? (record.volunteer as Record<string, unknown>[]) : []
  if (volunteer.length) {
    sections.push(
      createSection('volunteering', 'Volunteering', {
        items: volunteer.map((entry) =>
          createItem({
            title: stringValue(entry.position),
            subtitle: stringValue(entry.organization),
            startDate: stringValue(entry.startDate),
            endDate: stringValue(entry.endDate),
            description: stringValue(entry.summary) ? `<p>${escapeHtml(stringValue(entry.summary))}</p>` : '',
          }),
        ),
      }),
    )
  }

  if (!sections.length) throw new Error('No resume content was found in that JSON file.')
  return { personal, sections }
}

export function normalizeTheme(input: unknown): ThemeConfig {
  const record = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const templateIds = TEMPLATES.map((template) => template.id)
  const fontIds = FONT_OPTIONS.map((font) => font.id)
  const hex = (value: unknown, fallback: string) =>
    typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback

  return {
    template: (templateIds.includes(record.template as TemplateId) ? record.template : DEFAULT_THEME.template) as TemplateId,
    fontFamily: (fontIds.includes(record.fontFamily as string) ? record.fontFamily : DEFAULT_THEME.fontFamily) as string,
    headingFontFamily: (fontIds.includes(record.headingFontFamily as string) ? record.headingFontFamily : '') as string,
    headingScale: clamp(Number(record.headingScale) || 1, 0.7, 2),
    fontSize: clamp(Number(record.fontSize) || DEFAULT_THEME.fontSize, 8, 12),
    lineHeight: clamp(Number(record.lineHeight) || DEFAULT_THEME.lineHeight, 1.05, 1.6),
    textColor: hex(record.textColor, DEFAULT_THEME.textColor),
    accentColor: hex(record.accentColor, DEFAULT_THEME.accentColor),
    pageSize: (record.pageSize === 'Letter' ? 'Letter' : 'A4') as PageSize,
    margin: (['compact', 'normal', 'generous'].includes(record.margin as string) ? record.margin : 'normal') as MarginSize,
    sectionSpacing: clamp(Number(record.sectionSpacing) || 1, 0.5, 1.6),
    pageLimit: 1,
    dateFormat: (['MM/YYYY', 'MMM YYYY', 'YYYY'].includes(record.dateFormat as string) ? record.dateFormat : 'MMM YYYY') as DateFormat,
    showIcons: record.showIcons !== false,
  }
}
