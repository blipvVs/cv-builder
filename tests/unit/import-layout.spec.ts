import { expect, test } from '@playwright/test'
import { parseResumeText } from '../../src/utils/resumeParser'
import type { ParsedLine } from '../../src/utils/pdfLayout'

/**
 * Bug 2: a split-sidebar PDF used to be read as one merged column and stored
 * with parts of its text missing. The parser must now (a) recognise the rail
 * from coordinates, (b) keep every line of text somewhere, and (c) ask for a
 * layout when the geometry does not match one of the eight.
 *
 * These lines are exactly what the PDF extractor hands over for
 * tests/fixtures/pdf/split-sidebar.pdf: two x positions, one per column.
 */

const WIDTH = 612

function line(text: string, x: number, y: number): ParsedLine {
  return { text, x, y, page: 1, pageWidth: WIDTH }
}

const SIDEBAR: ParsedLine[] = [
  line('Jane Doe', 40, 740),
  line('jane@example.com', 40, 720),
  line('Skills', 40, 700),
  line('Experience', 300, 690),
  line('TypeScript', 40, 680),
  line('Senior Engineer - Acme', 300, 670),
  line('React', 40, 660),
  line('2020 - 2024', 300, 650),
  line('Node.js', 40, 640),
  line('Built a design system used by 40 teams', 300, 630),
  line('Education', 40, 620),
  line('Led migration to TypeScript', 300, 610),
  line('BSc Computer Science', 40, 600),
  line('Projects', 300, 590),
  line('Languages', 40, 580),
  line('Portfolio analytics dashboard', 300, 570),
  line('English - Native', 40, 560),
  line('Volunteering', 300, 550),
  line('Certifications', 40, 540),
  line('Community mentor', 300, 530),
  line('AWS Certified', 40, 520),
  line('Awards', 300, 510),
  line('Engineer of the Year', 300, 490),
]

const UNMATCHED: ParsedLine[] = [
  line('Alex Chen', 180, 740),
  line('alex.chen@example.com', 180, 720),
  line('TECHNICAL EXPERTISE', 60, 700),
  line('Distributed systems', 60, 680),
  line('Observability', 60, 660),
  line('Side Projects', 60, 640),
  line('A tiny compiler', 60, 620),
  line('References', 60, 600),
  line('Available on request', 60, 580),
]

function tokens(text: string): string[] {
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

function resumeText(result: ReturnType<typeof parseResumeText>): string {
  const { data } = result
  return [
    data.personal.fullName,
    data.personal.headline,
    data.personal.email,
    ...data.sections.flatMap((section) => [
      section.title,
      section.content,
      ...section.items.flatMap((item) => [
        item.title,
        item.subtitle,
        item.startDate,
        item.endDate,
        item.description,
        ...item.skills.map((skill) => skill.name),
      ]),
    ]),
  ].join(' ')
}

function expectNoLoss(input: ParsedLine[], result: ReturnType<typeof parseResumeText>) {
  const output = new Set(tokens(resumeText(result)))
  const missing = new Set<string>()
  for (const source of input) {
    for (const token of tokens(source.text)) {
      if (token.length < 2) continue
      if (!output.has(token)) missing.add(token)
    }
  }
  expect([...missing], 'input text missing from the imported resume').toEqual([])
}

test.describe('PDF layout import', () => {
  test('a split-sidebar source is recognised and applied', () => {
    const result = parseResumeText(SIDEBAR, 'pdf')
    expect(result.layoutHint.twoColumn).toBe(true)
    expect(result.layoutHint.sidebarSide).toBe('left')
    expect(result.suggestion.confident).toBe(true)
    expect(result.suggestion.applied).toBe('sidebar')
    expect(result.theme.template).toBe('sidebar')
    expectNoLoss(SIDEBAR, result)
  })

  test('the rail is not glued onto the body lines', () => {
    const result = parseResumeText(SIDEBAR, 'pdf')
    const all = resumeText(result)
    // The old extractor produced "Skills Experience" on one line.
    expect(all).not.toContain('Skills Experience')
    expect(all).toContain('Skills')
    expect(all).toContain('Experience')
  })

  test('an unmatched layout keeps every word but does not guess a template', () => {
    const result = parseResumeText(UNMATCHED, 'pdf')
    expect(result.layoutHint.twoColumn).toBe(false)
    expect(result.suggestion.confident).toBe(false)
    expect(result.suggestion.applied).toBeNull()
    // Unknown headings such as TECHNICAL EXPERTISE used to vanish with the
    // header block; they now land in an "Other information" section.
    expectNoLoss(UNMATCHED, result)
    expect(result.data.sections.some((section) => section.title === 'Other information')).toBe(true)
  })

  test('plain text input has no geometry and never claims a layout', () => {
    const result = parseResumeText(['Jane Doe', 'jane@example.com', 'Experience', 'Engineer - Acme'], 'text')
    expect(result.layoutHint.hasGeometry).toBe(false)
    expect(result.suggestion.confident).toBe(false)
    expect(result.theme.template).toBe('executive')
  })
})
