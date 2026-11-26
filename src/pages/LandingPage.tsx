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
import { useT } from '@/i18n'
import type { MessageKey } from '@/i18n'
import { atsLabel, templateDescription, templateName } from '@/i18n/content'
import type { TemplateId } from '@/types/resume'

const FEATURES: Array<{ id: string; icon: typeof HardDrive }> = [
  { id: 'local', icon: HardDrive },
  { id: 'ats', icon: ScanText },
  { id: 'onePage', icon: Wand2 },
  { id: 'import', icon: FileUp },
  { id: 'inline', icon: MousePointerClick },
  { id: 'portable', icon: FileDown },
]

const COMPARISON: Array<{
  id: string
  us: MessageKey
  novo: MessageKey
  canva: MessageKey
}> = [
  { id: 'account', us: 'landing.compare.account.us', novo: 'landing.compare.account.novo', canva: 'landing.compare.account.canva' },
  { id: 'limit', us: 'landing.compare.limit.us', novo: 'landing.compare.limit.novo', canva: 'landing.compare.limit.canva' },
  { id: 'brand', us: 'landing.compare.brand.us', novo: 'landing.compare.brand.novo', canva: 'landing.compare.brand.canva' },
  { id: 'ai', us: 'landing.compare.ai.us', novo: 'landing.compare.ai.novo', canva: 'landing.compare.ai.canva' },
  { id: 'where', us: 'landing.compare.where.us', novo: 'landing.compare.where.novo', canva: 'landing.compare.where.canva' },
  { id: 'offline', us: 'landing.compare.offline.us', novo: 'landing.compare.offline.novo', canva: 'landing.compare.offline.canva' },
]

const FAQS = ['account', 'upload', 'clear', 'linkedin', 'ats', 'cost'] as const

const STEPS: Array<{ id: string; icon: typeof HardDrive }> = [
  { id: 'import', icon: FileUp },
  { id: 'shape', icon: LayoutTemplate },
  { id: 'export', icon: FileDown },
]

function ResumeMock() {
  const t = useT()
  return (
    <div className="landing-paper-wrap">
      <div className="landing-paper-stage">
        <div className="landing-paper" aria-hidden="true">
          <div className="landing-paper__top">
            <span>Curriculum Vitae · 2026</span>
            <span className="landing-paper__sample">{t('landing.mock.sample')}</span>
          </div>
          <header className="landing-paper__header">
            <div className="landing-paper__name">Alex Morgan</div>
            <div className="landing-paper__headline">Product Engineer · Platform &amp; Developer Tools</div>
            <div className="landing-paper__contact">
              <span>alex@example.com</span>
              <span>Berlin, DE</span>
              <span>github.com/alexm</span>
            </div>
          </header>
          <div className="landing-paper__rule" />
          <section className="landing-paper__section">
            <h4 className="landing-paper__label">Summary</h4>
            <p className="landing-paper__summary">
              Product-minded engineer with eight years building accessible, high-traffic web
              applications. Strong systems thinking, a designer&rsquo;s eye, and a focus on the details
              that make software feel effortless.
            </p>
          </section>
          <section className="landing-paper__section">
            <h4 className="landing-paper__label">Experience</h4>
            <div className="landing-paper__entry">
              <div className="landing-paper__row">
                <strong>Staff Engineer</strong>
                <span>2022 — Present</span>
              </div>
              <div className="landing-paper__meta">Northwind Systems · Berlin</div>
              <ul className="landing-paper__bullets">
                <li>Led the migration of a 40-service platform to a typed event bus, cutting p95 latency by 38%.</li>
                <li>Built the internal design-system pipeline used by 12 product teams.</li>
              </ul>
            </div>
            <div className="landing-paper__entry">
              <div className="landing-paper__row">
                <strong>Senior Frontend Engineer</strong>
                <span>2019 — 2022</span>
              </div>
              <div className="landing-paper__meta">Kite &amp; Co · Remote</div>
              <ul className="landing-paper__bullets">
                <li>Shipped a local-first editor used by 80k monthly writers, halving the bundle size.</li>
                <li>Introduced automated visual regression coverage before every release.</li>
              </ul>
            </div>
            <div className="landing-paper__entry">
              <div className="landing-paper__row">
                <strong>Frontend Engineer</strong>
                <span>2017 — 2019</span>
              </div>
              <div className="landing-paper__meta">Atlas Studio · Hamburg</div>
              <ul className="landing-paper__bullets">
                <li>Delivered marketing sites and internal tools for culture-sector clients.</li>
              </ul>
            </div>
          </section>
          <section className="landing-paper__section">
            <h4 className="landing-paper__label">Skills</h4>
            <div className="landing-paper__pills">
              <span>TypeScript</span>
              <span>React</span>
              <span>Node</span>
              <span>Postgres</span>
              <span>Design systems</span>
              <span>Accessibility</span>
            </div>
          </section>
          <section className="landing-paper__section">
            <h4 className="landing-paper__label">Education</h4>
            <div className="landing-paper__row">
              <strong>BSc Computer Science</strong>
              <span>2015 — 2019</span>
            </div>
            <div className="landing-paper__meta">University of Edinburgh</div>
          </section>
          <section className="landing-paper__section landing-paper__section--last">
            <h4 className="landing-paper__label">Languages</h4>
            <p className="landing-paper__line">
              English — Native · German — Professional · Italian — Conversational
            </p>
          </section>
        </div>
        <div className="landing-paper__badge">
          <LockKeyhole size={13} aria-hidden="true" />
          {t('landing.mock.badge')}
        </div>
      </div>
      <p className="landing-paper__caption">{t('landing.mock.caption')}</p>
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
  const t = useT()

  useEffect(() => {
    document.title = t('landing.meta.title')
    applyPageMeta({ path: '/' })
    const description = document.querySelector('meta[name="description"]')
    description?.setAttribute('content', t('landing.meta.description'))
  }, [t])

  return (
    <SiteLayout>
      <section className="landing-hero">
        <div className="landing-hero__grid" aria-hidden="true" />
        <div className="landing-container landing-hero__inner">
          <div className="landing-hero__copy">
            <span className="site-pill">
              <span className="site-dot" aria-hidden="true" />
              {t('landing.badge')}
            </span>
            <h1>
              {t('landing.hero.titleA')}
              <br />
              {t('landing.hero.titleB')}
            </h1>
            <p className="landing-lead">{t('landing.hero.lead')}</p>
            <div className="landing-cta-row">
              <a href="/app" className="site-btn site-btn--primary">
                {t('landing.cta.start')}
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <a href="#templates" className="site-btn site-btn--secondary">
                {t('landing.cta.templates')}
              </a>
            </div>
            <ul className="landing-assurances">
              <li>
                <ShieldCheck size={14} aria-hidden="true" /> {t('landing.assurance.device')}
              </li>
              <li>
                <WifiOff size={14} aria-hidden="true" /> {t('landing.assurance.offline')}
              </li>
              <li>
                <FileDown size={14} aria-hidden="true" /> {t('landing.assurance.export')}
              </li>
            </ul>
          </div>
          <ResumeMock />
        </div>
      </section>

      <section className="landing-proof" aria-label={t('landing.proof.label')}>
        <div className="landing-container landing-proof__inner">
          <div>
            <strong>{t('landing.proof.uploadedValue')}</strong>
            <span>{t('landing.proof.uploaded')}</span>
          </div>
          <div>
            <strong>{t('landing.proof.templatesValue')}</strong>
            <span>{t('landing.proof.templates')}</span>
          </div>
          <div>
            <strong>{t('landing.proof.parsingValue')}</strong>
            <span>{t('landing.proof.parsing')}</span>
          </div>
          <div>
            <strong>{t('landing.proof.pageValue')}</strong>
            <span>{t('landing.proof.page')}</span>
          </div>
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">{t('landing.features.eyebrow')}</span>
            <h2>{t('landing.features.title')}</h2>
            <p>{t('landing.features.lead')}</p>
          </div>
          <div className="landing-feature-grid">
            {FEATURES.map(({ id, icon: Icon }) => (
              <article key={id} className="landing-card">
                <span className="landing-card__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3>{t(`landing.feature.${id}.title` as MessageKey)}</h3>
                <p>{t(`landing.feature.${id}.body` as MessageKey)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="templates" className="landing-section landing-section--tinted">
        <div className="landing-container">
          <div className="landing-section__head landing-section__head--row">
            <div>
              <span className="site-eyebrow">{t('landing.templates.eyebrow')}</span>
              <h2>{t('landing.templates.title')}</h2>
              <p>{t('landing.templates.lead')}</p>
            </div>
            <a href="/app" className="site-btn site-btn--secondary site-btn--sm">
              {t('landing.templates.cta')}
              <ArrowRight size={14} aria-hidden="true" />
            </a>
          </div>
          <div className="landing-template-grid">
            {TEMPLATES.map((template) => (
              <article key={template.id} className="landing-template-card">
                <TemplatePreview id={template.id} />
                <div className="landing-template-card__body">
                  <div className="landing-template-card__title">
                    <h3>{templateName(t, template.id)}</h3>
                    <span
                      className={
                        template.ats === 'Excellent'
                          ? 'site-badge site-badge--success'
                          : 'site-badge'
                      }
                    >
                      {atsLabel(t, template.ats)}
                    </span>
                  </div>
                  <p>{templateDescription(t, template.id as TemplateId)}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">{t('landing.steps.eyebrow')}</span>
            <h2>{t('landing.steps.title')}</h2>
          </div>
          <div className="landing-steps">
            {STEPS.map(({ id, icon: Icon }, index) => (
              <article key={id} className="landing-step">
                <span className="landing-step__index">{String(index + 1).padStart(2, '0')}</span>
                <span className="landing-step__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3>{t(`landing.step.${id}.title` as MessageKey)}</h3>
                <p>{t(`landing.step.${id}.body` as MessageKey)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="ats" className="landing-section landing-section--tinted">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">{t('landing.ats.eyebrow')}</span>
            <h2>{t('landing.ats.title')}</h2>
            <p>{t('landing.ats.lead')}</p>
          </div>
          <div className="landing-ats">
            <ul>
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.ats.bullet1')}
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.ats.bullet2')}
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.ats.bullet3')}
              </li>
            </ul>
            <p className="landing-ats__limits">
              {t('landing.ats.limits')}{' '}
              <a href="#faq">{t('landing.ats.limitsLink')}</a>
            </p>
          </div>
        </div>
      </section>

      <section id="privacy" className="landing-section landing-section--dark">
        <div className="landing-container landing-privacy">
          <div>
            <span className="site-eyebrow site-eyebrow--light">{t('landing.privacy.eyebrow')}</span>
            <h2>{t('landing.privacy.title')}</h2>
            <p>{t('landing.privacy.body')}</p>
            <ul className="landing-privacy__list">
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.privacy.bullet1')}
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.privacy.bullet2')}
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.privacy.bullet3')}
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                {t('landing.privacy.bullet4')}
              </li>
            </ul>
          </div>
          <div className="landing-privacy__diagram" aria-label={t('landing.privacy.diagramLabel')}>
            <div className="landing-privacy__node landing-privacy__node--device">
              <HardDrive size={18} aria-hidden="true" />
              <strong>{t('landing.privacy.browser')}</strong>
              <span>{t('landing.privacy.browserSub')}</span>
              <em>{t('landing.privacy.indexeddb')}</em>
            </div>
            <div className="landing-privacy__arrow" aria-hidden="true">
              <span>{t('landing.privacy.optionalEncrypted')}</span>
              <ArrowRight size={16} />
            </div>
            <div className="landing-privacy__node">
              <LockKeyhole size={18} aria-hidden="true" />
              <strong>{t('landing.privacy.backup')}</strong>
              <span>{t('landing.privacy.ciphertext')}</span>
              <em>{t('landing.privacy.noPlaintext')}</em>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-container">
          <div className="landing-section__head">
            <span className="site-eyebrow">{t('landing.compare.eyebrow')}</span>
            <h2>{t('landing.compare.title')}</h2>
            <p>{t('landing.compare.lead')}</p>
          </div>
          <div
            className="landing-compare landing-compare--named"
            role="table"
            aria-label={t('landing.compare.tableLabel')}
          >
            <div className="landing-compare__row landing-compare__row--head" role="row">
              <span role="columnheader">{t('landing.compare.header')}</span>
              <span role="columnheader">cv-builder</span>
              <span role="columnheader">{t('landing.compare.novo')}</span>
              <span role="columnheader">{t('landing.compare.canva')}</span>
            </div>
            {COMPARISON.map((row) => (
              <div className="landing-compare__row" role="row" key={row.id}>
                <span role="cell">{t(`landing.compare.${row.id}.label` as MessageKey)}</span>
                <span role="cell">{t(row.us)}</span>
                <span role="cell">{t(row.novo)}</span>
                <span role="cell">{t(row.canva)}</span>
              </div>
            ))}
          </div>
          <p className="landing-compare__note">{t('landing.compare.note')}</p>
          <p className="landing-compare__note landing-compare__sources">
            {t('landing.compare.sources')}{' '}
            <a href="https://novoresume.com/pricing" target="_blank" rel="noopener noreferrer">
              novoresume.com/pricing
            </a>{' '}
            and{' '}
            <a href="https://www.canva.com/pricing/" target="_blank" rel="noopener noreferrer">
              canva.com/pricing
            </a>
            .
          </p>
        </div>
      </section>

      <section id="faq" className="landing-section landing-section--tinted">
        <div className="landing-container landing-faq">
          <div className="landing-section__head">
            <span className="site-eyebrow">{t('landing.faq.eyebrow')}</span>
            <h2>{t('landing.faq.title')}</h2>
          </div>
          <div className="landing-faq__list">
            {FAQS.map((id) => (
              <details key={id} className="landing-faq__item">
                <summary>
                  {t(`landing.faq.${id}.q` as MessageKey)}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{t(`landing.faq.${id}.a` as MessageKey)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-final">
        <div className="landing-container landing-final__inner">
          <div>
            <span className="site-eyebrow site-eyebrow--light">{t('landing.final.eyebrow')}</span>
            <h2>{t('landing.final.title')}</h2>
            <p>{t('landing.final.body')}</p>
          </div>
          <a href="/app" className="site-btn site-btn--light">
            {t('landing.final.cta')}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
    </SiteLayout>
  )
}
