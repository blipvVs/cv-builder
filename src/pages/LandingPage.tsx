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
import { AdSlot } from '@/components/ads/AdSlot'
import { ResumeShowcase } from '@/components/marketing/ResumeShowcase'
import { SiteLayout } from '@/components/marketing/SiteShell'
import { applyPageMeta } from '@/lib/pageMeta'
import { GITHUB_LINK_ENABLED, GITHUB_URL } from '@/lib/site'
import { staticDescription, staticTitle } from '@/lib/staticRoutes'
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

const FAQS = ['account', 'upload', 'clear', 'linkedin', 'ats', 'cost'] as const
const STEPS: Array<{ id: string; icon: typeof HardDrive }> = [
  { id: 'import', icon: FileUp },
  { id: 'shape', icon: LayoutTemplate },
  { id: 'export', icon: FileDown },
]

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
    document.title = staticTitle(t, '/')
    applyPageMeta({ path: '/' })
    const description = document.querySelector('meta[name="description"]')
    // Same helper the build-time prerender uses, so the served head cannot
    // drift from the one this effect writes. See src/lib/staticRoutes.ts.
    description?.setAttribute('content', staticDescription(t, '/') ?? '')
  }, [t])

  const faqs: readonly string[] = [
    ...FAQS,
    // The open-source answers and their links only exist once the repository is
    // public; until then they would point at a 404. See src/lib/site.ts.
    ...(GITHUB_LINK_ENABLED ? ['openSource'] : []),
    'support',
  ]

  return (
    <SiteLayout>
      <section className="landing-hero">        <div className="landing-hero__grid" aria-hidden="true" />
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
          <ResumeShowcase />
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

      <div className="landing-container">
        <AdSlot />
      </div>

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

      {GITHUB_LINK_ENABLED ? (
        <section id="open-source" className="landing-section">
          <div className="landing-container landing-open">
            <div>
              <span className="site-eyebrow">{t('landing.open.eyebrow')}</span>
              <h2>{t('landing.open.title')}</h2>
              <p>{t('landing.open.body')}</p>
            </div>
            <a
              href={GITHUB_URL}
              className="site-btn site-btn--secondary"
              target="_blank"
              rel="noreferrer noopener"
              aria-label={t('site.githubTitle')}
            >
              {t('landing.open.link')}
              <ArrowRight size={14} aria-hidden="true" />
            </a>
          </div>
        </section>
      ) : null}

      <section id="privacy" className="landing-section landing-section--dark">
        <div className="landing-container landing-privacy">
          <div>
            <span className="site-eyebrow site-eyebrow--light">{t('landing.privacy.eyebrow')}</span>
            <h2>{t('landing.privacy.title')}</h2>
            <p>{t('landing.privacy.body')}</p>
            <p className="landing-privacy__ads">
              {t('landing.privacy.adsNote')}{' '}
              <a href="/privacy">{t('landing.privacy.adsLink')} →</a>
            </p>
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

      <section id="faq" className="landing-section landing-section--tinted">
        <div className="landing-container landing-faq">
          <div className="landing-section__head">
            <span className="site-eyebrow">{t('landing.faq.eyebrow')}</span>
            <h2>{t('landing.faq.title')}</h2>
          </div>
          <div className="landing-faq__list">
            {faqs.map((id) => (
              <details key={id} className="landing-faq__item">
                <summary>
                  {t(`landing.faq.${id}.q` as MessageKey)}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{t(`landing.faq.${id}.a` as MessageKey)}</p>
              </details>
            ))}
          </div>
          <p className="landing-faq__more">
            <a href="/guides">{t('landing.faq.guidesLink')}</a>
          </p>
        </div>
      </section>

      <section className="landing-final">
        <div className="landing-container landing-final__inner">
          <div>
            <span className="site-eyebrow site-eyebrow--light">{t('landing.final.eyebrow')}</span>
            <h2>{t('landing.final.title')}</h2>
            <p>{t('landing.final.body')}</p>
            <p className="mt-3 text-[13px]">
              <a
                href="/support"
                className="text-inherit underline underline-offset-4 hover:text-white"
              >
                {t('footer.support')}
              </a>
            </p>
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
