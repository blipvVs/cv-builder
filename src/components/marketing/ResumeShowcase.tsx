import { useEffect, useId, useRef, useState } from 'react'
import type {
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactElement,
} from 'react'
import { LockKeyhole, Pause, Play } from 'lucide-react'
import { useT } from '@/i18n'
import type { Translator } from '@/i18n'
import { templateName } from '@/i18n/content'

/**
 * The example CV on the landing page. One document, four layouts, rotating on
 * its own so a visitor sees what the editor can do without signing in.
 *
 * Only the control bar is exposed to assistive tech: the sheets are decoration,
 * exactly like the single mock they replaced. Everything the sheets show is
 * illustrative copy in English, so it stays out of the dictionaries.
 */

const ORDER = ['executive', 'modern', 'sidebar', 'timeline'] as const
type ShowcaseTemplate = (typeof ORDER)[number]

/** One interval per sheet. Slow enough to read a line, quick enough to show
 *  all four before a visitor scrolls on. */
const ROTATE_MS = 7000

const SAMPLE = {
  name: 'Alex Morgan',
  headline: 'Product Engineer — Platform & Developer Tools',
  contact: [
    'alex@example.com',
    'Berlin, DE',
    'github.com/alexm',
    'linkedin.com/in/alexmorgan',
  ],
  summary:
    'Product-minded engineer with eight years building accessible, high-traffic web applications. ' +
    'Leads platform work end to end — typed APIs, design systems and the details that make software feel effortless.',
  metrics: [
    { value: '−38%', label: 'p95 latency' },
    { value: '80k', label: 'monthly writers' },
    { value: '12', label: 'product teams' },
    { value: 'AA', label: 'WCAG 2.2 audit' },
  ],
  roles: [
    {
      title: 'Staff Engineer',
      org: 'Northwind Systems',
      place: 'Berlin',
      dates: '2022 — Present',
      bullets: [
        'Led a 40-service platform migration to a typed event bus; p95 latency down 38% and incidents down 60%.',
        'Built the design-system pipeline now used by 12 product teams, shipping 40 releases a week.',
        'Mentor five engineers and run the accessibility guild and its quarterly audits.',
      ],
    },
    {
      title: 'Senior Frontend Engineer',
      org: 'Kite & Co',
      place: 'Remote',
      dates: '2019 — 2022',
      bullets: [
        'Shipped a local-first editor for 80k monthly writers; bundle size down 52%, first paint 1.4s.',
        'Put visual-regression and accessibility checks on every pull request; UI regressions down 70%.',
      ],
    },
    {
      title: 'Frontend Engineer',
      org: 'Atlas Studio',
      place: 'Hamburg',
      dates: '2017 — 2019',
      bullets: [
        'Delivered marketing sites and internal tools for 20+ culture-sector clients.',
        'Introduced a component library that cut project setup from two weeks to three days.',
      ],
    },
    {
      title: 'Junior Developer',
      org: 'Nimbus Labs',
      place: 'Hamburg',
      dates: '2016 — 2017',
      bullets: [],
    },
  ],
  skills: {
    core: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'GraphQL'],
    craft: ['Design systems', 'Accessibility (WCAG 2.2)', 'Performance', 'Testing'],
    tools: ['Vite', 'Playwright', 'Cloudflare Workers', 'Figma'],
  },
  skillLevels: [
    { name: 'TypeScript', level: 5 },
    { name: 'React', level: 5 },
    { name: 'Design systems', level: 4 },
    { name: 'Accessibility', level: 4 },
    { name: 'PostgreSQL', level: 3 },
  ],
  education: {
    degree: 'BSc Computer Science, First Class',
    school: 'University of Edinburgh',
    dates: '2015 — 2019',
  },
  certifications:
    'IAAP CPACC — Certified Professional in Accessibility Core Competencies (2023)',
  languages: [
    { name: 'English', level: 'Native' },
    { name: 'German', level: 'Professional (C1)' },
    { name: 'Italian', level: 'Conversational (A2)' },
  ],
  project: 'atlas-ds — 18-component design system, 4.2k stars on GitHub',
}

function TopStrip({ label }: { label: string }) {
  return (
    <div className="landing-paper__top">
      <span>Curriculum Vitae · 2026</span>
      <span className="landing-paper__sample">{label}</span>
    </div>
  )
}

function Contact({ separator }: { separator?: boolean }) {
  return (
    <div
      className={
        separator ? 'landing-paper__contact rs-contact--pipes' : 'landing-paper__contact'
      }
    >
      {SAMPLE.contact.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </div>
  )
}

function RoleEntry({
  role,
  bullets,
}: {
  role: (typeof SAMPLE.roles)[number]
  bullets: number
}) {
  return (
    <div className="landing-paper__entry">
      <div className="landing-paper__row">
        <strong>{role.title}</strong>
        <span>{role.dates}</span>
      </div>
      <div className="landing-paper__meta">
        {role.org} · {role.place}
      </div>
      {bullets > 0 ? (
        <ul className="landing-paper__bullets">
          {role.bullets.slice(0, bullets).map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function SkillGroup({ label, items }: { label: string; items: readonly string[] }) {
  return (
    <div className="rs-skillgroup">
      <span className="rs-skillgroup__label">{label}</span>
      <div className="landing-paper__pills">
        {items.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    </div>
  )
}

function EducationBlock({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <div className="landing-paper__row">
        <strong>{SAMPLE.education.degree}</strong>
        <span>{SAMPLE.education.dates}</span>
      </div>
      <div className="landing-paper__meta">{SAMPLE.education.school}</div>
      {compact ? null : (
        <p className="landing-paper__line rs-cert">
          <strong>Certifications</strong> {SAMPLE.certifications}
        </p>
      )}
    </>
  )
}

function LanguagesLine() {
  return (
    <p className="landing-paper__line">
      {SAMPLE.languages.map((language, index) => (
        <span key={language.name}>
          {index > 0 ? ' · ' : ''}
          {language.name} — {language.level}
        </span>
      ))}
    </p>
  )
}

/** 1 — Executive: centred serif masthead, ruled section titles, dense body. */
function PaperExecutive({ t }: { t: Translator }) {
  return (
    <div className="landing-paper landing-paper--executive">
      <TopStrip label={t('landing.mock.sample')} />
      <header className="landing-paper__header">
        <div className="landing-paper__name">{SAMPLE.name}</div>
        <div className="landing-paper__headline">{SAMPLE.headline}</div>
        <Contact />
      </header>
      <div className="landing-paper__rule" />
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Summary</h4>
        <p className="landing-paper__summary">{SAMPLE.summary}</p>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Experience</h4>
        <RoleEntry role={SAMPLE.roles[0]} bullets={3} />
        <RoleEntry role={SAMPLE.roles[1]} bullets={2} />
        <RoleEntry role={SAMPLE.roles[2]} bullets={2} />
        <p className="landing-paper__line rs-earlier">
          <strong>2016 — 2017</strong> Junior Developer · Nimbus Labs, Hamburg
        </p>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Skills</h4>
        <SkillGroup label="Core" items={SAMPLE.skills.core} />
        <SkillGroup label="Craft" items={SAMPLE.skills.craft} />
        <SkillGroup label="Tools" items={SAMPLE.skills.tools} />
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Education</h4>
        <EducationBlock />
      </section>
      <section className="landing-paper__section landing-paper__section--last">
        <h4 className="landing-paper__label">Languages</h4>
        <LanguagesLine />
      </section>
    </div>
  )
}

/** 2 — Modern Tech: left aligned, blue accent, metric strip, filled pills. */
function PaperModern({ t }: { t: Translator }) {
  return (
    <div className="landing-paper landing-paper--modern">
      <TopStrip label={t('landing.mock.sample')} />
      <header className="rs-modern__head">
        <div className="landing-paper__name">{SAMPLE.name}</div>
        <div className="landing-paper__headline">{SAMPLE.headline}</div>
        <Contact separator />
      </header>
      <div className="rs-metrics">
        {SAMPLE.metrics.map((metric) => (
          <div key={metric.label} className="rs-metric">
            <strong>{metric.value}</strong>
            <span>{metric.label}</span>
          </div>
        ))}
      </div>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Summary</h4>
        <p className="landing-paper__summary">{SAMPLE.summary}</p>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Experience</h4>
        <RoleEntry role={SAMPLE.roles[0]} bullets={2} />
        <RoleEntry role={SAMPLE.roles[1]} bullets={2} />
        <RoleEntry role={SAMPLE.roles[2]} bullets={2} />
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Skills</h4>
        <div className="landing-paper__pills rs-pills--accent">
          {[...SAMPLE.skills.core, ...SAMPLE.skills.craft].map((item, index) => (
            <span key={item} className={index < 3 ? 'is-accent' : undefined}>
              {item}
            </span>
          ))}
        </div>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Education</h4>
        <EducationBlock />
      </section>
      <section className="landing-paper__section landing-paper__section--last">
        <h4 className="landing-paper__label">Languages</h4>
        <LanguagesLine />
      </section>
    </div>
  )
}

/** 3 — Split Sidebar: full-width masthead over a tinted rail and a main column. */
function PaperSidebar({ t }: { t: Translator }) {
  return (
    <div className="landing-paper landing-paper--sidebar">
      <div className="rs-side__masthead">
        <div className="landing-paper__top">
          <span>Curriculum Vitae · 2026</span>
          <span className="landing-paper__sample">{t('landing.mock.sample')}</span>
        </div>
        <div className="landing-paper__name">{SAMPLE.name}</div>
        <div className="landing-paper__headline">{SAMPLE.headline}</div>
      </div>
      <div className="rs-side__grid">
        <aside className="rs-side__rail">
          <div className="rs-side__block">
            <h4 className="rs-side__label">Contact</h4>
            <ul className="rs-side__list">
              {SAMPLE.contact.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rs-side__block">
            <h4 className="rs-side__label">Skills</h4>
            <ul className="rs-side__levels">
              {SAMPLE.skillLevels.map((skill) => (
                <li key={skill.name}>
                  <span>{skill.name}</span>
                  <span className="rs-level" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, index) => (
                      <i key={index} className={index < skill.level ? 'is-on' : undefined} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rs-side__block">
            <h4 className="rs-side__label">Education</h4>
            <p className="rs-side__text">{SAMPLE.education.degree}</p>
            <p className="rs-side__muted">{SAMPLE.education.school}</p>
            <p className="rs-side__muted">{SAMPLE.education.dates}</p>
          </div>
          <div className="rs-side__block">
            <h4 className="rs-side__label">Languages</h4>
            <ul className="rs-side__list">
              {SAMPLE.languages.map((language) => (
                <li key={language.name}>
                  {language.name}
                  <span className="rs-side__muted"> · {language.level}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rs-side__block">
            <h4 className="rs-side__label">Certifications</h4>
            <p className="rs-side__muted">
              IAAP CPACC — Certified Professional in Accessibility Core Competencies (2023)
            </p>
          </div>
        </aside>
        <div className="rs-side__main">
          <section className="landing-paper__section">
            <h4 className="landing-paper__label">Summary</h4>
            <p className="landing-paper__summary">{SAMPLE.summary}</p>
          </section>
          <section className="landing-paper__section landing-paper__section--last">
            <h4 className="landing-paper__label">Experience</h4>
            <RoleEntry role={SAMPLE.roles[0]} bullets={2} />
            <RoleEntry role={SAMPLE.roles[1]} bullets={2} />
            <RoleEntry role={SAMPLE.roles[2]} bullets={2} />
          </section>
        </div>
      </div>
    </div>
  )
}

/** 4 — Career Timeline: dated gutter with a rule and a dot per role. */
function PaperTimeline({ t }: { t: Translator }) {
  return (
    <div className="landing-paper landing-paper--timeline">
      <TopStrip label={t('landing.mock.sample')} />
      <header className="rs-tl__head">
        <div className="landing-paper__name">{SAMPLE.name}</div>
        <div className="landing-paper__headline">{SAMPLE.headline}</div>
        <Contact separator />
      </header>
      <div className="landing-paper__rule" />
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Experience</h4>
        <div className="rs-timeline">
          {SAMPLE.roles.map((role, index) => (
            <div key={role.title} className="rs-tl__item">
              <div className="rs-tl__dates">
                <strong>{role.dates}</strong>
                <span>{role.place}</span>
              </div>
              <div className="rs-tl__body">
                <div className="rs-tl__title">
                  {role.title}
                  <em>{role.org}</em>
                </div>
                {role.bullets.length > 0 ? (
                  <ul className="landing-paper__bullets">
                    {role.bullets.slice(0, index === 0 ? 2 : 1).map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Summary</h4>
        <p className="landing-paper__summary">{SAMPLE.summary}</p>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Skills</h4>
        <p className="landing-paper__line rs-inline-list">
          {[...SAMPLE.skills.core, ...SAMPLE.skills.craft].map((item, index) => (
            <span key={item}>
              {index > 0 ? <i aria-hidden="true"> · </i> : null}
              {item}
            </span>
          ))}
        </p>
        <p className="landing-paper__line rs-tl__project">
          <strong>Selected work</strong> {SAMPLE.project}
        </p>
      </section>
      <section className="landing-paper__section">
        <h4 className="landing-paper__label">Education</h4>
        <EducationBlock compact />
      </section>
      <section className="landing-paper__section landing-paper__section--last">
        <h4 className="landing-paper__label">Languages</h4>
        <LanguagesLine />
      </section>
    </div>
  )
}

const PAPERS: Record<ShowcaseTemplate, (props: { t: Translator }) => ReactElement> = {
  executive: PaperExecutive,
  modern: PaperModern,
  sidebar: PaperSidebar,
  timeline: PaperTimeline,
}

export function ResumeShowcase() {
  const t = useT()
  const stageId = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [reduced, setReduced] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focusWithin, setFocusWithin] = useState(false)
  const [pageHidden, setPageHidden] = useState(false)
  // Bumped whenever the reader picks a sheet by hand, so the countdown starts
  // again from the new sheet instead of firing a second later.
  const [round, setRound] = useState(0)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => {
      setReduced(query.matches)
      if (query.matches) setPlaying(false)
    }
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const apply = () => setPageHidden(document.hidden)
    apply()
    document.addEventListener('visibilitychange', apply)
    return () => document.removeEventListener('visibilitychange', apply)
  }, [])

  const rotating = playing && !reduced && !hovered && !focusWithin && !pageHidden

  useEffect(() => {
    if (!rotating) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % ORDER.length)
    }, ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [rotating, round])

  const select = (next: number) => {
    setIndex(next)
    setRound((current) => current + 1)
  }

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, current: number) => {
    let next = -1
    if (event.key === 'ArrowRight') next = (current + 1) % ORDER.length
    else if (event.key === 'ArrowLeft') next = (current - 1 + ORDER.length) % ORDER.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = ORDER.length - 1
    if (next < 0) return
    event.preventDefault()
    select(next)
    tabRefs.current[next]?.focus()
  }

  // A pointer click leaves focus on the tab, which used to hold the carousel
  // still until the reader clicked somewhere else. Only keyboard focus (the
  // browser's own :focus-visible) is a sign that someone needs it frozen; a
  // mouse already pauses it through hover.
  const onFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    const target = event.target
    setFocusWithin(target instanceof Element && target.matches(':focus-visible'))
  }

  const onBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusWithin(false)
  }

  return (
    <div
      className="landing-paper-wrap rs-showcase"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="rs-paper-holder">
        <div
          className="rs-stage"
          id={stageId}
          role="tabpanel"
          aria-labelledby={`${stageId}-${ORDER[index]}`}
        >
          {ORDER.map((id, position) => {
            const Paper = PAPERS[id]
            return (
              <div
                key={id}
                className={position === index ? 'rs-slide is-active' : 'rs-slide'}
                aria-hidden="true"
              >
                <Paper t={t} />
              </div>
            )
          })}
        </div>
        <div className="landing-paper__badge">
          <LockKeyhole size={13} aria-hidden="true" />
          {t('landing.mock.badge')}
        </div>
      </div>

      <div className="rs-controls">
        <div className="rs-tabs" role="tablist" aria-label={t('landing.mock.tabs')}>
          {ORDER.map((id, position) => (
            <button
              key={id}
              ref={(element) => {
                tabRefs.current[position] = element
              }}
              type="button"
              role="tab"
              id={`${stageId}-${id}`}
              className="rs-tab"
              aria-selected={position === index}
              aria-controls={stageId}
              tabIndex={position === index ? 0 : -1}
              onClick={() => select(position)}
              onKeyDown={(event) => onTabKeyDown(event, position)}
            >
              {templateName(t, id)}
            </button>
          ))}
        </div>
        {reduced ? null : (
          <button
            type="button"
            className="rs-play"
            aria-pressed={playing}
            aria-label={t(playing ? 'landing.mock.pause' : 'landing.mock.play')}
            onClick={() => {
              setPlaying((current) => !current)
              setRound((current) => current + 1)
            }}
          >
            {playing ? (
              <Pause size={13} aria-hidden="true" />
            ) : (
              <Play size={13} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <p className="landing-paper__caption">{t('landing.mock.caption')}</p>
    </div>
  )
}
