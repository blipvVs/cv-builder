import { useEffect } from 'react'
import {
  ArrowRight,
  Check,
  FileDown,
  FileUp,
  HardDrive,
  LayoutTemplate,
  LockKeyhole,
  MousePointerClick,
  ScanText,
  ShieldCheck,
  Wand2,
  WifiOff,
} from 'lucide-react'
import { SiteLayout } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import { TEMPLATES } from '@/lib/constants'

const FEATURES = [
  {
    icon: HardDrive,
    title: 'Local by default',
    body: 'Your CV lives in this browser’s IndexedDB, with no document upload and no account wall before you can export. Encrypted backup is opt-in and stores ciphertext only.',
  },
  {
    icon: ScanText,
    title: 'ATS-aware output',
    body: 'Single-column templates, selectable PDF text, real headings and restrained letter-spacing. Designed to survive resume parsers.',
  },
  {
    icon: Wand2,
    title: 'One-page discipline',
    body: 'The canvas shows exactly how far you overflow, then Fill page tightens type, leading and spacing in one undoable action.',
  },
  {
    icon: FileUp,
    title: 'Import in seconds',
    body: 'Drop a PDF, DOCX or JSON file. pdf.js and mammoth read it locally, and a deterministic parser reconstructs sections and dates.',
  },
  {
    icon: MousePointerClick,
    title: 'Edit on the paper',
    body: 'Click a name, heading or bullet and type directly on the page. Drag sections and entries without losing the document structure.',
  },
  {
    icon: FileDown,
    title: 'Portable by design',
    body: 'Export a designed PDF with a selectable text layer, a vector print PDF, or a JSON backup. Your data is never trapped in an account.',
  },
]

const COMPARISON = [
  { label: 'Account needed to create and save', us: 'No', novo: 'Yes', canva: 'Yes' },
  {
    label: 'Free-tier document limit',
    us: 'No limit on local drafts',
    novo: 'One resume, one page',
    canva: 'No resume limit published',
  },
  {
    label: 'Branding on the free download',
    us: 'None',
    novo: '“Novoresume branding on your PDF”',
    canva: 'No Canva branding; premium templates and elements need Pro',
  },
  {
    label: 'AI writing on the free tier',
    us: 'None',
    novo: '2 AI credits a month',
    canva: '“Limited access to Standard and Premium AI”',
  },
  {
    label: 'Where the document lives',
    us: 'This browser (IndexedDB)',
    novo: 'Your Novoresume account',
    canva: 'Your Canva account',
  },
  {
    label: 'Works offline after first load',
    us: 'Yes',
    novo: 'Not listed',
    canva: 'Not verified for resumes',
  },
]

const FAQS = [
  {
    q: 'Do I need an account?',
    a: 'No. The editor opens straight into a local document. An optional account exists for encrypted backup, including restoring on another device; share links are planned. It is never a gate on editing or downloading.',
  },
  {
    q: 'Is my CV uploaded anywhere?',
    a: 'No. Parsing, editing, previewing and PDF generation all run in your browser. If you later enable encrypted backup, only ciphertext leaves the device.',
  },
  {
    q: 'What happens if I clear my browser data?',
    a: 'The document stored in this browser is removed. That is why the app offers a JSON backup and a one-time reminder. Treat the browser as the working copy, not the only long-term archive.',
  },
  {
    q: 'Can I import my LinkedIn PDF?',
    a: 'Usually. Export your profile as a PDF from LinkedIn and drop it into the importer; the same local parser reads it and proposes sections you can clean up. A dedicated LinkedIn import is not built yet, so unusual layouts may need more tidying.',
  },
  {
    q: 'Is the PDF really ATS-readable?',
    a: 'The direct PDF includes a selectable, invisible text layer over the exact template. For a fully vector PDF, use Print / Save as PDF. Both paths keep the visual layout and expose real text to parsers.',
  },
  {
    q: 'How much will it cost?',
    a: 'The local editor is free during public beta. Paid plans, if introduced, will cover cloud conveniences such as encrypted sync and share links — not the ability to write and export a CV.',
  },
]

function ResumeMock() {
  return (
    <div className="landing-paper-wrap">
      <div className="landing-paper" aria-hidden="true">
        <span className="landing-paper__sample">Sample</span>
        <div className="landing-paper__top">
          <span>Curriculum Vitae</span>
          <span>2026</span>
        </div>
        <div className="landing-paper__name">Alex Morgan</div>
        <div className="landing-paper__headline">Product Engineer · Platform &amp; Developer Tools</div>
        <div className="landing-paper__contact">
          <span>alex@example.com</span>
          <span>Berlin, DE</span>
          <span>github.com/alexm</span>
        </div>
        <div className="landing-paper__rule" />
        <div className="landing-paper__section">
          <div className="landing-paper__label">Experience</div>
          <div className="landing-paper__entry">
            <div className="landing-paper__row">
              <strong>Staff Engineer</strong>
              <span>2022 — Present</span>
            </div>
            <div className="landing-paper__meta">Northwind Systems · Berlin</div>
            <p>Led the migration of a 40-service platform to a typed event bus, cutting p95 latency by 38%.</p>
            <p>Built the internal design-system pipeline used by 12 product teams.</p>
          </div>
          <div className="landing-paper__entry">
            <div className="landing-paper__row">
              <strong>Senior Frontend Engineer</strong>
              <span>2019 — 2022</span>
            </div>
            <div className="landing-paper__meta">Kite &amp; Co · Remote</div>
            <p>Shipped a local-first editor used by 80k monthly writers; reduced bundle size by 54%.</p>
          </div>
        </div>
        <div className="landing-paper__section">
          <div className="landing-paper__label">Skills</div>
          <div className="landing-paper__pills">
            <span>TypeScript</span>
            <span>React</span>
            <span>Node</span>
            <span>Postgres</span>
            <span>Design systems</span>
          </div>
        </div>
        <div className="landing-paper__section">
          <div className="landing-paper__label">Education</div>
          <div className="landing-paper__row">
            <strong>BSc Computer Science</strong>
            <span>2015 — 2019</span>
          </div>
          <div className="landing-paper__meta">University of Edinburgh</div>
        </div>
      </div>
      <div className="landing-paper__badge">
        <LockKeyhole size={13} aria-hidden="true" />
        Stored on this device
      </div>
      <p className="landing-paper__caption">
        Sample resume — name, employers and figures are illustrative.
      </p>
    </div>
  )
}

function TemplatePreview({ id }: { id: string }) {
  return (
    <div className={`tpl-mini tpl-mini--${id}`} aria-hidden="true">
      <div className="tpl-mini__head" />
      <div className="tpl-mini__name" />
      <div className="tpl-mini__sub" />
      <div className="tpl-mini__rule" />
      <div className="tpl-mini__lines">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="tpl-mini__rule" />
      <div className="tpl-mini__lines">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}

export function LandingPage() {
  useEffect(() => {
    document.title = 'cv-builder — A private, local-first CV builder'
    applyPageMeta({ path: '/' })
    const description = document.querySelector('meta[name="description"]')
    description?.setAttribute(
      'content',
      'Build an ATS-ready CV with a live canvas, eight templates and local PDF import. Your CV stays in your browser unless you enable encrypted backup. No AI rewriting.',
    )
  }, [])

  return (
    <SiteLayout>
      <section className="landing-hero">
        <div className="landing-hero__grid" aria-hidden="true" />
        <div className="landing-container landing-hero__inner">
          <div className="landing-hero__copy">
            <span className="site-pill">
              <span className="site-dot" aria-hidden="true" />
              Public beta · No account required
            </span>
            <h1>
              A CV that never
              <br />
              leaves your browser.
            </h1>
            <p className="landing-lead">
              A precise, local-first resume editor with a live A4 canvas, eight ATS-aware templates
              and a deterministic PDF importer. Nothing is uploaded unless you turn on encrypted
              backup. No AI rewriting. No lock-in.
            </p>
            <div className="landing-cta-row">
              <a href="/app" className="site-btn site-btn--primary">
                Start writing — free
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <a href="#templates" className="site-btn site-btn--secondary">
                See the templates
              </a>
            </div>
            <ul className="landing-assurances">
              <li>
                <ShieldCheck size={14} aria-hidden="true" /> Your document stays on this device
              </li>
              <li>
                <WifiOff size={14} aria-hidden="true" /> Works offline
              </li>
              <li>
                <FileDown size={14} aria-hidden="true" /> Export anytime
              </li>
            </ul>
          </div>
          <ResumeMock />
        </div>
      </section>

      <section className="landing-proof" aria-label="Product facts">
        <div className="landing-container landing-proof__inner">
          <div>
            <strong>0 bytes</strong>
            <span>of CV content uploaded by default</span>
          </div>
          <div>
            <strong>8</strong>
            <span>templates with ATS grades</span>
          </div>
          <div>
            <strong>100%</strong>
            <span>of parsing runs in the browser</span>
          </div>
          <div>
            <strong>1 page</strong>
            <span>target with a live overflow budget</span>
          </div>
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">Why it feels different</span>
            <h2>Privacy is the feature, not a setting.</h2>
            <p>
              Most resume tools ask you to upload your career history before they show you a
              template. cv-builder starts with the document already on your device.
            </p>
          </div>
          <div className="landing-feature-grid">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <article key={title} className="landing-card">
                <span className="landing-card__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="templates" className="landing-section landing-section--tinted">
        <div className="landing-container">
          <div className="landing-section__head landing-section__head--row">
            <div>
              <span className="site-eyebrow">Eight starting points</span>
              <h2>Templates that respect the parser.</h2>
              <p>
                Every layout uses real headings, readable dates and text that survives PDF
                extraction. Some are deliberately conservative; Split Sidebar is the one marked
                Review layout because it uses two columns.
              </p>
            </div>
            <a href="/app" className="site-btn site-btn--secondary site-btn--sm">
              Open the editor
              <ArrowRight size={14} aria-hidden="true" />
            </a>
          </div>
          <div className="landing-template-grid">
            {TEMPLATES.map((template) => (
              <article key={template.id} className="landing-template-card">
                <TemplatePreview id={template.id} />
                <div className="landing-template-card__body">
                  <div className="landing-template-card__title">
                    <h3>{template.name}</h3>
                    <span
                      className={
                        template.ats === 'Excellent'
                          ? 'site-badge site-badge--success'
                          : 'site-badge'
                      }
                    >
                      {template.ats}
                    </span>
                  </div>
                  <p>{template.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">From file to final draft</span>
            <h2>Three steps. No account detour.</h2>
          </div>
          <div className="landing-steps">
            {[
              {
                icon: FileUp,
                title: 'Bring your current CV',
                body: 'Drop a PDF, DOCX, TXT or JSON file. The importer reads it locally and proposes sections, dates and contact details.',
              },
              {
                icon: LayoutTemplate,
                title: 'Shape the one-pager',
                body: 'Pick a template, edit on the paper, drag sections and use Fill page when the document spills over the budget.',
              },
              {
                icon: FileDown,
                title: 'Export and keep a copy',
                body: 'Download a designed PDF with a selectable text layer, a vector print PDF, or a JSON backup you own.',
              },
            ].map(({ icon: Icon, title, body }, index) => (
              <article key={title} className="landing-step">
                <span className="landing-step__index">{String(index + 1).padStart(2, '0')}</span>
                <span className="landing-step__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="ats" className="landing-section landing-section--tinted">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">Parsers, not promises</span>
            <h2>What “ATS-aware” means here</h2>
            <p>
              An applicant tracking system reads your file as text. Our PDF keeps a real text
              layer, real headings and one reading order — then we stop short of claiming a pass
              rate.
            </p>
          </div>
          <div className="landing-ats">
            <ul>
              <li>
                <Check size={15} aria-hidden="true" />
                Both download paths keep real text: the direct PDF carries a selectable text
                layer, and Print / Save as PDF produces a fully vector file.
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                Seven of eight templates use a single reading order. Split Sidebar is the one
                exception, labelled Review layout.
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                No text built from images, icon fonts or text boxes.
              </li>
            </ul>
            <p className="landing-ats__limits">
              No tool can guarantee that a specific ATS will read a specific file. Fonts, job
              boards and each vendor’s parser change the result. Send yourself the PDF and check
              that the text can be selected before you apply. <a href="#faq">Read the limits →</a>
            </p>
          </div>
        </div>
      </section>

      <section id="privacy" className="landing-section landing-section--dark">
        <div className="landing-container landing-privacy">
          <div>
            <span className="site-eyebrow site-eyebrow--light">The local-first promise</span>
            <h2>Your career history is not our dataset.</h2>
            <p>
              No server can read your CV. The working copy lives in IndexedDB inside your browser;
              parsing uses pdf.js and mammoth on your machine. The only opt-in upload is encrypted
              backup, which the Worker stores as ciphertext it cannot decrypt. Remote fonts,
              tracking scripts and ad networks are not part of the editor.
            </p>
            <ul className="landing-privacy__list">
              <li>
                <Check size={15} aria-hidden="true" />
                No account needed to write, import or export.
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                Photos are downscaled locally before they are stored.
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                Optional encrypted backup stores ciphertext only, and you can delete it at any time.
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                JSON backup gives you a portable copy at any time.
              </li>
            </ul>
          </div>
          <div className="landing-privacy__diagram" aria-label="Data flow diagram">
            <div className="landing-privacy__node landing-privacy__node--device">
              <HardDrive size={18} aria-hidden="true" />
              <strong>This browser</strong>
              <span>CV · photos · drafts</span>
              <em>IndexedDB</em>
            </div>
            <div className="landing-privacy__arrow" aria-hidden="true">
              <span>optional, encrypted</span>
              <ArrowRight size={16} />
            </div>
            <div className="landing-privacy__node">
              <LockKeyhole size={18} aria-hidden="true" />
              <strong>Backup</strong>
              <span>ciphertext only</span>
              <em>no plaintext</em>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">A fair comparison</span>
            <h2>Different defaults, not a different job.</h2>
            <p>
              Cloud builders are convenient. This one is for people who would rather keep the
              document, the account and the AI out of the critical path.
            </p>
          </div>
          <div
            className="landing-compare landing-compare--named"
            role="table"
            aria-label="Comparison with Novoresume and Canva"
          >
            <div className="landing-compare__row landing-compare__row--head" role="row">
              <span role="columnheader">Default behaviour</span>
              <span role="columnheader">cv-builder</span>
              <span role="columnheader">Novoresume (Basic)</span>
              <span role="columnheader">Canva (Free)</span>
            </div>
            {COMPARISON.map((row) => (
              <div className="landing-compare__row" role="row" key={row.label}>
                <span role="cell">{row.label}</span>
                <span role="cell">{row.us}</span>
                <span role="cell">{row.novo}</span>
                <span role="cell">{row.canva}</span>
              </div>
            ))}
          </div>
          <p className="landing-compare__note">
            Comparison describes defaults, not every competitor or paid tier. Cloud tools can be
            the right choice when collaboration matters more than keeping the file local.
          </p>
          <p className="landing-compare__note landing-compare__sources">
            Plan terms read from each vendor’s own pricing page on 24 November 2026:{' '}
            <a href="https://novoresume.com/pricing" target="_blank" rel="noopener noreferrer">
              novoresume.com/pricing
            </a>{' '}
            and{' '}
            <a href="https://www.canva.com/pricing/" target="_blank" rel="noopener noreferrer">
              canva.com/pricing
            </a>
            . They change; we re-check before launch.
          </p>
        </div>
      </section>

      <section id="faq" className="landing-section landing-section--tinted">
        <div className="landing-container landing-faq">
          <div className="landing-section__head">
            <span className="site-eyebrow">Questions, answered plainly</span>
            <h2>What local-first actually means.</h2>
          </div>
          <div className="landing-faq__list">
            {FAQS.map((item) => (
              <details key={item.q} className="landing-faq__item">
                <summary>
                  {item.q}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-final">
        <div className="landing-container landing-final__inner">
          <div>
            <span className="site-eyebrow site-eyebrow--light">Ready when you are</span>
            <h2>Write the CV. Keep the data.</h2>
            <p>
              Open a sample, import your current file or start from a blank page. Everything is
              editable, undoable and exportable without an account.
            </p>
          </div>
          <a href="/app" className="site-btn site-btn--light">
            Open the editor
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
    </SiteLayout>
  )
}
