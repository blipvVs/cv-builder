import { z } from 'zod'
// Must be evaluated before the schemas below: strict CSP has no 'unsafe-eval',
// so Zod has to skip its `new Function` probe (see src/lib/zod-config.ts).
import '@/lib/zod-config'

/**
 * Versioned JSON import pipeline.
 *
 * Every JSON file that reaches the editor goes through this module before it
 * touches the store:
 *
 *   1. cheap preflight on the text (length + nesting depth) — a malformed or
 *      hostile file must fail here, never by exhausting the tab
 *   2. JSON.parse behind one guard, with a message a person can act on
 *   3. schemaVersion is read and migrated forward; an unknown version is
 *      refused rather than silently reinterpreted
 *   4. zod validates the shape (personal object, non-empty sections array,
 *      bounded strings/arrays) and the first problem is translated into a
 *      sentence, not a stack trace
 *
 * The normaliser in `resumeParser.ts` then fills defaults field by field; this
 * module only decides whether the file is a cv-builder document at all.
 */

/** Current on-disk format. Bump together with a migration in `MIGRATIONS`. */
export const CURRENT_SCHEMA_VERSION = 1

/** Same ceiling the file picker enforces, checked again before reading. */
export const MAX_JSON_BYTES = 15 * 1024 * 1024

/** Characters, not bytes: a 15 MB file of multi-byte text is still bounded. */
export const MAX_JSON_CHARS = 15 * 1024 * 1024

/** A CV backup is 4–6 levels deep; 64 leaves room and stops `[[[[…` bombs. */
export const MAX_JSON_DEPTH = 64

const FIELD = 20_000
const HTML = 200_000
const MAX_SECTIONS = 60
const MAX_ITEMS = 300
const MAX_PHOTO = 8_000_000

const textField = z.string().max(FIELD)
const htmlField = z.string().max(HTML)
const idField = z.string().max(200)

const linkSchema = z.looseObject({
  id: idField.optional(),
  label: textField.optional(),
  url: textField.optional(),
})

const personalSchema = z.looseObject({
  fullName: textField.optional(),
  headline: textField.optional(),
  email: textField.optional(),
  phone: textField.optional(),
  location: textField.optional(),
  website: textField.optional(),
  linkedin: textField.optional(),
  github: textField.optional(),
  links: z.array(linkSchema).max(50).optional(),
  photo: z.string().max(MAX_PHOTO).nullable().optional(),
  photoShape: z.enum(['circle', 'square']).optional(),
  photoPosition: z.number().optional(),
  photoVisible: z.boolean().optional(),
})

const skillSchema = z.looseObject({
  id: idField.optional(),
  name: textField.optional(),
  level: textField.optional(),
})

const itemSchema = z.looseObject({
  id: idField.optional(),
  visible: z.boolean().optional(),
  title: textField.optional(),
  subtitle: textField.optional(),
  location: textField.optional(),
  startDate: textField.optional(),
  endDate: textField.optional(),
  current: z.boolean().optional(),
  url: textField.optional(),
  description: htmlField.optional(),
  titleBold: z.boolean().optional(),
  titleItalic: z.boolean().optional(),
  skills: z.array(skillSchema).max(200).optional(),
})

const sectionSchema = z.looseObject({
  id: idField.optional(),
  type: z.string().max(40).optional(),
  title: textField.optional(),
  visible: z.boolean().optional(),
  content: htmlField.optional(),
  layout: z.string().max(20).optional(),
  density: z.number().optional(),
  fontFamily: textField.optional(),
  headingFontFamily: textField.optional(),
  fontScale: z.number().optional(),
  headingScale: z.number().optional(),
  items: z.array(itemSchema).max(MAX_ITEMS).optional(),
})

/** The native cv-builder document, as written by the JSON exporter. */
export const nativeResumeSchema = z.looseObject({
  app: z.string().max(40).optional(),
  schemaVersion: z.number().optional(),
  personal: personalSchema,
  sections: z.array(sectionSchema).min(1).max(MAX_SECTIONS),
  theme: z.unknown().optional(),
})

interface Issue {
  path: PropertyKey[]
  code: string
  message: string
}

function describeIssue(issue: Issue): string {
  const path = issue.path.length ? issue.path.map(String).join('.') : 'the document'
  const [root, index, field] = issue.path.map(String)
  if (issue.code === 'too_small') {
    if (root === 'sections') return 'the sections list is empty'
    return `${path} has fewer entries than the app allows`
  }
  if (issue.code === 'too_big') {
    if (root === 'sections') return `there are more than ${MAX_SECTIONS} sections`
    if (field === 'items') return `section ${Number(index) + 1} has more than ${MAX_ITEMS} entries`
    return `${path} is longer than this app allows`
  }
  if (issue.code === 'invalid_type') {
    if (root === 'personal' && issue.path.length === 1) {
      return 'the personal details block is not an object'
    }
    if (root === 'sections' && issue.path.length === 1) {
      return 'the sections list is missing or is not a list'
    }
    return `${path} has the wrong type (${issue.message.replace(/^Invalid input: /, '')})`
  }
  return `${path}: ${issue.message.replace(/^Invalid input: /, '')}`
}

function invalidDocument(issue: Issue): Error {
  return new Error(
    `This file is not a valid cv-builder backup — ${describeIssue(issue)}. ` +
      'Import an unmodified cv-builder JSON export, or start from a blank resume.',
  )
}

/**
 * Largest bracket nesting in a JSON text, ignoring brackets inside strings.
 *
 * Runs before `JSON.parse`, so a deeply nested payload cannot reach the parser
 * (or the structured-clone step that follows it) at all.
 */
export function maxNestingDepth(text: string): number {
  let depth = 0
  let deepest = 0
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (inString) {
      if (escaped) escaped = false
      else if (code === 92 /* \ */) escaped = true
      else if (code === 34 /* " */) inString = false
      continue
    }
    if (code === 34) {
      inString = true
      continue
    }
    if (code === 123 /* { */ || code === 91 /* [ */) {
      depth += 1
      if (depth > deepest) deepest = depth
    } else if (code === 125 /* } */ || code === 93 /* ] */) {
      depth -= 1
    }
  }
  return deepest
}

type MigrationStep = (record: Record<string, unknown>) => Record<string, unknown>

/**
 * One entry per historical version, keyed by the version it upgrades *from*.
 *
 * v0 is "everything written before `schemaVersion` existed": the same fields,
 * no marker. Nothing changes but the marker, which is the point — older files
 * keep their content untouched and come out stamped as the current version.
 */
const MIGRATIONS: Record<number, MigrationStep> = {
  0: (record) => ({ ...record, app: 'cv-builder', schemaVersion: 1 }),
}

export function migrateResumeRecord(
  record: Record<string, unknown>,
  from = readSchemaVersion(record),
): Record<string, unknown> {
  if (!Number.isInteger(from) || from < 0 || from > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `This backup uses format version ${from}, which this build cannot upgrade. ` +
        'Import a JSON backup exported by this version instead.',
    )
  }
  let current = record
  for (let version = from; version < CURRENT_SCHEMA_VERSION; version += 1) {
    const step = MIGRATIONS[version]
    if (!step) {
      throw new Error(
        `This backup uses format version ${version}, which this build cannot upgrade. ` +
          'Import a JSON backup exported by this version instead.',
      )
    }
    current = step(current)
  }
  return { ...current, schemaVersion: CURRENT_SCHEMA_VERSION }
}

function readSchemaVersion(record: Record<string, unknown>): number {
  const raw = record.schemaVersion
  if (raw === undefined || raw === null) return 0
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0) {
    throw new Error(
      `This file declares its format version as “${String(raw)}”, which is not a version cv-builder ` +
        'can read. Import a JSON backup exported by cv-builder.',
    )
  }
  if (raw > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `This backup was created by a newer version of cv-builder (format v${raw}); this app reads up to ` +
        `v${CURRENT_SCHEMA_VERSION}. Update the app, or export a fresh backup from the newer version.`,
    )
  }
  return raw
}

export interface ResumeDocumentJson {
  /** `json-resume` is the public schema (basics/work/education…), not our own. */
  format: 'native' | 'json-resume'
  /** Migrated, validated record — safe to hand to `normalizeResumeData`. */
  record: Record<string, unknown>
  /** Version the file declared before migration (0 when it had no marker). */
  importedVersion: number
  schemaVersion: number
}

/**
 * Read a JSON backup: preflight → parse → version → migrate → shape check.
 * Throws an `Error` whose message is written for the person holding the file.
 */
export function readResumeDocumentJson(text: string): ResumeDocumentJson {
  if (text.length > MAX_JSON_CHARS) {
    throw new Error(
      'That JSON file is too large to be a CV backup. Export a fresh backup from cv-builder, or split the document.',
    )
  }

  if (maxNestingDepth(text) > MAX_JSON_DEPTH) {
    throw new Error(
      'That file nests data too deeply to be a CV backup. Import a JSON file exported by cv-builder.',
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(
      'That JSON file is not valid JSON — it looks truncated or was saved by another tool. ' +
        'Re-export the backup, or import a PDF/DOCX instead.',
    )
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('That JSON file does not contain a resume object.')
  }

  const record = parsed as Record<string, unknown>

  // The public JSON Resume schema has no version marker and a different shape.
  if (record.basics && typeof record.basics === 'object' && !Array.isArray(record.basics)) {
    return { format: 'json-resume', record, importedVersion: 0, schemaVersion: CURRENT_SCHEMA_VERSION }
  }

  const importedVersion = readSchemaVersion(record)
  const migrated = migrateResumeRecord(record, importedVersion)
  const result = nativeResumeSchema.safeParse(migrated)
  if (!result.success) {
    throw invalidDocument(result.error.issues[0] as Issue)
  }

  return {
    format: 'native',
    record: migrated,
    importedVersion,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  }
}
