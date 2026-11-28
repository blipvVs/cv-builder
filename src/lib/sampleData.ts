import type { ResumeData, ResumeItem, ResumeSection, SectionType, SkillLevel } from '@/types/resume'
import { SECTION_LABELS } from '@/lib/constants'

const p = (...lines: string[]) => lines.map((line) => `<p>${line}</p>`).join('')
const ul = (...items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`

export function createItem(overrides: Partial<ResumeItem> = {}): ResumeItem {
  return {
    id: crypto.randomUUID(),
    visible: true,
    title: '',
    subtitle: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    url: '',
    description: '',
    skills: [],
    ...overrides,
  }
}

const item = (id: string, overrides: Partial<ResumeItem> = {}): ResumeItem =>
  createItem({ id, ...overrides })

export function createSection(type: SectionType, title: string, overrides: Partial<ResumeSection> = {}): ResumeSection {
  return {
    id: crypto.randomUUID(),
    type,
    title,
    visible: true,
    content: '',
    density: 1,
    items: [],
    ...overrides,
  }
}

const skill = (name: string, level: SkillLevel = 'hidden', id: string = crypto.randomUUID()) => ({ id, name, level })

export function createSampleResume(): ResumeData {
  return {
    personal: {
      fullName: 'Elena Marchetti',
      headline: 'Senior Product Engineer',
      email: 'elena.marchetti@hey.com',
      phone: '+31 6 2481 9047',
      location: 'Amsterdam, Netherlands',
      website: 'elenam.io',
      linkedin: 'linkedin.com/in/elenamarchetti',
      github: 'github.com/elenamarchetti',
      links: [],
      photo: null,
      photoShape: 'circle',
      photoPosition: 50,
      photoVisible: true,
    },
    sections: [
      {
        id: 'sec_summary',
        type: 'summary',
        title: 'Professional Summary',
        visible: true,
        content: p(
          'Product-minded engineer with eight years building accessible, high-traffic web applications. I pair strong systems thinking with a designer’s eye, and I care about the details that make software feel effortless.',
          'Currently focused on React architecture, design systems and front-end performance.',
        ),
        items: [],
      },
      {
        id: 'sec_experience',
        type: 'experience',
        title: 'Work Experience',
        visible: true,
        content: '',
        items: [
          item('exp_northwind', {
            title: 'Senior Product Engineer',
            subtitle: 'Northwind Labs',
            location: 'Amsterdam, NL',
            startDate: '2022-03',
            current: true,
            description: ul(
              'Led the rebuild of the checkout experience in Next.js, lifting conversion <strong>14%</strong> across 2.4M monthly sessions.',
              'Introduced a typed design-system layer adopted by six squads, cutting UI defect tickets by 38%.',
              'Partnered with product and data teams on a disciplined experiment programme, shipping 11 tests in the first year.',
              'Mentored four engineers; two were promoted within 18 months.',
            ),
          }),
          item('exp_atlas', {
            title: 'Frontend Engineer',
            subtitle: 'Atlas Commerce',
            location: 'Berlin, DE',
            startDate: '2019-06',
            endDate: '2022-02',
            description: ul(
              'Shipped a React storefront used by 300+ retail brands, reducing time-to-first-meaningful-paint by <strong>42%</strong>.',
              'Built an accessible component library audited to WCAG 2.1 AA.',
              'Automated visual regression coverage in Playwright, catching 90% of release regressions before merge.',
            ),
          }),
          item('exp_kestrel', {
            title: 'Junior Developer',
            subtitle: 'Studio Kestrel',
            location: 'Bologna, IT',
            startDate: '2017-09',
            endDate: '2019-05',
            description: ul(
              'Delivered marketing sites and internal tools for culture-sector clients across Italy.',
              'Standardised the studio’s build tooling, halving setup time for new projects.',
            ),
          }),
        ],
      },
      {
        id: 'sec_education',
        type: 'education',
        title: 'Education',
        visible: true,
        content: '',
        items: [
          item('edu_tudelft', {
            title: 'MSc Human-Computer Interaction',
            subtitle: 'Delft University of Technology',
            location: 'Delft, NL',
            startDate: '2015-09',
            endDate: '2017-08',
            description: p(
              'Thesis: reducing cognitive load in multi-step checkout flows. Graduated with distinction, GPA 8.4/10.',
            ),
          }),
          item('edu_bologna', {
            title: 'BSc Computer Science',
            subtitle: 'University of Bologna',
            location: 'Bologna, IT',
            startDate: '2012-09',
            endDate: '2015-07',
            description: p('Graduated with honours. Coursework: algorithms, databases, human-computer interaction.'),
          }),
        ],
      },
      {
        id: 'sec_skills',
        type: 'skills',
        title: 'Skills',
        visible: true,
        content: '',
        items: [
          item('grp_languages', {
            title: 'Languages',
            skills: [
              skill('TypeScript', 'expert', 'sk_ts'),
              skill('JavaScript', 'expert', 'sk_js'),
              skill('Python', 'intermediate', 'sk_py'),
              skill('SQL', 'advanced', 'sk_sql'),
            ],
          }),
          item('grp_frameworks', {
            title: 'Frameworks',
            skills: [
              skill('React', 'expert', 'sk_react'),
              skill('Next.js', 'advanced', 'sk_next'),
              skill('Node.js', 'advanced', 'sk_node'),
              skill('Tailwind CSS', 'expert', 'sk_tw'),
            ],
          }),
          item('grp_tools', {
            title: 'Tools & Platforms',
            skills: [
              skill('Figma', 'advanced', 'sk_figma'),
              skill('Playwright', 'advanced', 'sk_pw'),
              skill('Docker', 'intermediate', 'sk_docker'),
              skill('AWS', 'intermediate', 'sk_aws'),
            ],
          }),
        ],
      },
      {
        id: 'sec_projects',
        type: 'projects',
        title: 'Selected Projects',
        visible: true,
        content: '',
        items: [
          item('prj_ledger', {
            title: 'Ledgerline',
            subtitle: 'Open-source finance dashboard',
            startDate: '2024-02',
            url: 'https://github.com/elenamarchetti/ledgerline',
            description: p(
              'A local-first dashboard for personal finance built with React and IndexedDB. 2.1k stars on GitHub and used by 9k monthly visitors.',
            ),
          }),
          item('prj_waypoint', {
            title: 'Waypoint Design System',
            subtitle: 'Northwind Labs',
            startDate: '2023-05',
            url: 'https://waypoint.design',
            description: p(
              'A 60-component system and documentation site adopted across three product teams, with tokens shared between design and code.',
            ),
          }),
        ],
      },
      {
        id: 'sec_certifications',
        type: 'certifications',
        title: 'Certifications',
        visible: true,
        content: '',
        items: [
          item('cert_aws', {
            title: 'AWS Certified Cloud Practitioner',
            subtitle: 'Amazon Web Services',
            endDate: '2024-05',
            url: 'https://aws.amazon.com/certification/',
          }),
          item('cert_psm', {
            title: 'Professional Scrum Master I',
            subtitle: 'Scrum.org',
            endDate: '2021-11',
          }),
        ],
      },
      {
        id: 'sec_awards',
        type: 'awards',
        title: 'Awards',
        visible: true,
        content: '',
        items: [
          item('award_impact', {
            title: 'Northwind Impact Award',
            subtitle: 'Northwind Labs',
            endDate: '2024-11',
            description: p('Recognised for leading the checkout platform rewrite and its measurable commercial impact.'),
          }),
        ],
      },
      {
        id: 'sec_languages',
        type: 'languages',
        title: 'Languages',
        visible: true,
        content: '',
        items: [
          item('lang_en', { title: 'English', subtitle: 'Fluent · C1' }),
          item('lang_it', { title: 'Italian', subtitle: 'Native' }),
          item('lang_nl', { title: 'Dutch', subtitle: 'Intermediate · B1' }),
        ],
      },
      {
        id: 'sec_volunteering',
        type: 'volunteering',
        title: 'Volunteering',
        visible: true,
        content: '',
        items: [
          item('vol_wit', {
            title: 'Mentor',
            subtitle: 'Women in Tech Amsterdam',
            location: 'Amsterdam, NL',
            startDate: '2021-09',
            current: true,
            description: p('Mentor two early-career engineers each year on front-end craft and career planning.'),
          }),
        ],
      },
    ],
  }
}

/**
 * A blank CV is not an empty document: it is the frame a person types into.
 *
 * v0.4 keeps the four sections they asked for (summary, experience, education,
 * skills) and marks each one `skeleton`, so the document shows its section
 * headings even before there is any content. Everything else is empty: no
 * placeholder company, school or skill — printing it must never look like real
 * data. Experience and education carry one empty entry so there is a card to
 * click into; skills carries one empty group for the same reason.
 */
export function createBlankResume(): ResumeData {
  const emptyItem = () => createItem()
  return {
    personal: {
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
    },
    sections: [
      createSection('summary', SECTION_LABELS.summary, { skeleton: true }),
      createSection('experience', SECTION_LABELS.experience, {
        skeleton: true,
        items: [emptyItem()],
      }),
      createSection('education', SECTION_LABELS.education, {
        skeleton: true,
        items: [emptyItem()],
      }),
      createSection('skills', SECTION_LABELS.skills, {
        skeleton: true,
        items: [emptyItem()],
      }),
    ],
  }
}

/**
 * Whether a stored draft is still the demo document earlier builds seeded on a
 * first visit, untouched.
 *
 * v0.4.6 opens a first visit on that same demo again (drawn as placeholders), so
 * a workspace holding this untouched demo is not rewritten. The match stays
 * narrow — the demo's own name, email and section list — so a document the
 * person has made their own never qualifies.
 */
export function isSeedDemoResume(data: ResumeData): boolean {
  const { personal, sections } = data
  if (personal.fullName !== 'Elena Marchetti') return false
  if (personal.email !== 'elena.marchetti@hey.com') return false
  return (
    sections.map((section) => section.type).join(',') ===
    'summary,experience,education,skills,projects,certifications,awards,languages,volunteering'
  )
}

/**
 * Whether a draft is the untouched blank frame v0.4.5 seeded: nothing typed in
 * any field, no photo, and exactly the four skeleton sections.
 *
 * v0.4.6 restores the demo as the default, so a workspace that never moved past
 * that blank frame is upgraded once (see `hydrate`). One character anywhere —
 * or a photo, an added section, a reordered list — and this is false, so a draft
 * the person actually worked on is never swapped for demo content.
 */
export function isPristineBlankResume(data: ResumeData): boolean {
  const { personal, sections } = data
  const personalEmpty = [
    personal.fullName,
    personal.headline,
    personal.email,
    personal.phone,
    personal.location,
    personal.website,
    personal.linkedin,
    personal.github,
  ].every((value) => value.trim() === '')
  if (!personalEmpty || personal.photo !== null) return false
  if ((personal.links ?? []).some((link) => link.label.trim() || link.url.trim())) return false
  if (sections.map((section) => section.type).join(',') !== 'summary,experience,education,skills') {
    return false
  }
  return sections.every(
    (section) =>
      section.content.trim() === '' &&
      section.items.every(
        (entry) =>
          [entry.title, entry.subtitle, entry.location, entry.startDate, entry.endDate, entry.url, entry.description].every(
            (value) => value.trim() === '',
          ) && entry.skills.length === 0,
      ),
  )
}

/** A second seeded version so the multi-resume manager has something to show. */
export function createFullStackResume(): ResumeData {
  const data = structuredClone(createSampleResume())
  data.personal.headline = 'Full-Stack Engineer'
  data.sections = data.sections.filter((section) => section.id !== 'sec_awards')
  const summary = data.sections.find((section) => section.type === 'summary')
  if (summary) {
    summary.content = p(
      'Full-stack engineer with eight years shipping products from database to interface. Comfortable owning Node services, React front ends and the design systems that connect them.',
      'Most recently focused on checkout and payments infrastructure at scale.',
    )
  }
  const experience = data.sections.find((section) => section.type === 'experience')
  if (experience?.items[0]) {
    experience.items[0].description = ul(
      'Owned the end-to-end checkout stack — React clients, Node services and the event pipeline behind them.',
      'Cut p95 checkout latency from 1.8s to 640ms by reshaping API payloads and caching at the edge.',
      'Introduced typed contracts between front end and services, eliminating an entire class of integration bugs.',
      'Mentored four engineers across two squads.',
    )
  }
  return data
}
