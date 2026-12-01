import { expect, test } from '@playwright/test'
import { parseResumeText } from '../../src/utils/resumeParser'
import { detectColumns, type GeometryCell, type ParsedLine } from '../../src/utils/pdfLayout'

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

  test('a rail made of chips is found by its gutter, not by start positions', () => {
    // Real exports put every skill chip at its own x inside the rail. The old
    // detector measured the gap between neighbouring starts (19/22/27/45…),
    // never found one large enough, and glued both columns together.
    const WIDTH = 595.28
    const cells: GeometryCell[] = []
    const put = (text: string, x: number, y: number) =>
      cells.push({ text, x, width: text.length * 5, y, page: 1, pageWidth: WIDTH })
    put('jordan@example.com', 27, 800)
    put('+61 400 123 456', 27, 786)
    put('Melbourne, Victoria, Australia', 27, 772)
    put('EDUCATION', 19, 740)
    put('Master of Software Engineering', 19, 722)
    put('Riverside University', 19, 708)
    put('Feb 2018 - Nov 2019', 19, 694)
    put('SKILLS', 19, 660)
    put('Languages:', 19, 644)
    put('Python', 22, 630)
    put('Go', 66, 630)
    put('SQL', 92, 630)
    put('Frameworks:', 19, 616)
    put('React', 22, 602)
    put('Vue', 72, 602)
    put('Redux', 110, 602)

    put('Jordan Lake', 224, 800)
    put('Platform Engineer', 224, 782)
    put('PROFESSIONAL SUMMARY', 224, 760)
    put('Platform engineer with six years building reliable backend services for payment', 224, 742)
    put('platforms. Comfortable owning a service end to end and pairing with product teams.', 224, 728)
    put('WORK EXPERIENCE', 224, 700)
    put('Staff Platform Engineer', 224, 682)
    put('Owned the ledger import pipeline and cut settlement failures by half in a quarter.', 232, 664)
    put('Introduced schema checks that caught bad upstream data before every release.', 232, 650)

    const columns = detectColumns(cells)
    expect(columns).not.toBeNull()
    expect(columns!.railSide).toBe('left')
    expect(columns!.splitX).toBeGreaterThan(160)
    expect(columns!.splitX).toBeLessThan(224)
    expect(columns!.ratio).toBeLessThan(0.4)

    const result = parseResumeText(
      cells.map((cell) => ({
        text: cell.text,
        x: cell.x,
        width: cell.width,
        y: cell.y,
        page: cell.page,
        pageWidth: cell.pageWidth,
      })),
      'pdf',
    )
    expect(result.suggestion.applied).toBe('sidebar')
  })

  test('one projects section groups entries and returns a role printed after them', () => {
    const lines: ParsedLine[] = [
      line('Alex Doe', 224, 800),
      line('Engineer', 224, 786),
      line('Experience', 224, 760),
      line('Staff Engineer', 224, 742),
      line('2021 - 2024', 500, 742),
      line('Acme', 224, 728),
      line('Remote', 224, 714),
      line('Built the import pipeline.', 232, 700),
      line('Projects', 224, 680),
      line('Ledger Service - 2024', 224, 664),
      line('Tech: Node.js, SQL', 224, 650),
      line('Rebuilt the importer around a queue.', 232, 636),
      line('Queue Tool · 2023', 224, 620),
      line('Tech: React, TypeScript', 224, 606),
      line('Shipped the operator view.', 232, 592),
      line('Senior Engineer 2019', 224, 576),
      line('Blue Harbour', 224, 562),
      line('Sydney', 224, 548),
      line('Built the first exporter.', 232, 534),
      line('Projects', 224, 518),
      line('Data Playbook', 224, 504),
      line('Internal runbook.', 224, 490),
      line('Tech: SQL, Python', 224, 476),
      line('Documented the rollback steps.', 232, 462),
    ]
    const result = parseResumeText(lines, 'pdf')
    const byType = (type: string) => result.data.sections.filter((section) => section.type === type)

    expect(byType('projects')).toHaveLength(1)
    const projects = byType('projects')[0].items
    expect(projects.map((item) => item.title)).toEqual(['Ledger Service', 'Queue Tool', 'Data Playbook'])
    expect(projects[0].startDate).toBe('2024')
    expect(projects[0].description).toContain('Tech: Node.js, SQL')
    expect(projects[0].description).toContain('Rebuilt the importer')
    expect(projects[2].description).toContain('Documented the rollback steps')
    expectNoLoss(lines, result)

    const experience = byType('experience')
    expect(experience).toHaveLength(1)
    expect(experience[0].items.map((item) => item.title)).toEqual(['Staff Engineer', 'Senior Engineer'])
    expect(experience[0].items[1].subtitle).toBe('Blue Harbour · Sydney')
    expect(experience[0].items[1].current).toBe(true)
  })

  test('a certificate keeps its date out of the issuer line', () => {
    const lines: ParsedLine[] = [
      line('Alex Doe', 224, 800),
      line('Certifications', 224, 760),
      line('Cloud Architect', 224, 742),
      line('Example Cloud', 224, 728),
      line('2023', 224, 714),
    ]
    const result = parseResumeText(lines, 'pdf')
    const [certification] = result.data.sections.find((section) => section.type === 'certifications')!.items
    expect(certification.title).toBe('Cloud Architect')
    expect(certification.subtitle).toBe('Example Cloud')
    expect(certification.endDate).toBe('2023')
  })
})
