import type { ResumeData, ResumeItem, ResumeSection, ThemeConfig } from '@/types/resume'
import {
  ContactList,
  DateRange,
  Photo,
  RichText,
  SectionBody,
  SingleDate,
  documentStyle,
  titleStyle,
  visibleSections,
} from '@/components/templates/shared'
import {
  InlineText,
  PersonalHeadline,
  PersonalName,
  PreviewItem,
  PreviewSection,
  SectionHeading,
} from '@/components/preview/inlineEditing'
import { PERSONAL_SECTION_ID } from '@/lib/constants'
import { withProtocol } from '@/lib/utils'
import { useT } from '@/i18n'

export function ExecutiveTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--executive"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <Photo personal={data.personal} />
        <PersonalName personal={data.personal} />
        <PersonalHeadline personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <PreviewSection key={section.id} section={section} className="doc-section">
          <SectionHeading section={section} />
          <SectionBody section={section} theme={theme} skillVariant="inline" />
        </PreviewSection>
      ))}
    </article>
  )
}

export function ModernTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--modern"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <Photo personal={data.personal} />
        <PersonalName personal={data.personal} />
        <PersonalHeadline personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <PreviewSection key={section.id} section={section} className="doc-section">
          <SectionHeading section={section} />
          <SectionBody section={section} theme={theme} skillVariant="pills" />
        </PreviewSection>
      ))}
    </article>
  )
}

export function SidebarTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  const railTypes = new Set(['skills', 'education', 'languages', 'certifications', 'awards'])
  const railSections = sections.filter((section) => railTypes.has(section.type))
  const mainSections = sections.filter((section) => !railTypes.has(section.type))

  return (
    <article
      className="doc doc--sidebar"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <aside className="doc-rail" data-section-id={PERSONAL_SECTION_ID}>
        <Photo personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} className="doc-rail-contact" />
        {railSections.map((section) => (
          <PreviewSection key={section.id} section={section} className="doc-rail-block">
            <SectionHeading section={section} className="doc-rail-h" />
            <SectionBody section={section} theme={theme} skillVariant="sidebar" />
          </PreviewSection>
        ))}
      </aside>

      <div className="doc-main">
        <header className="doc-main-header" data-section-id={PERSONAL_SECTION_ID}>
          <PersonalName personal={data.personal} />
          <PersonalHeadline personal={data.personal} />
        </header>

        {mainSections.map((section) => (
          <PreviewSection key={section.id} section={section} className="doc-section">
            <SectionHeading section={section} />
            <SectionBody section={section} theme={theme} skillVariant="pills" />
          </PreviewSection>
        ))}
      </div>
    </article>
  )
}

export function SwissTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--swiss"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <div>
          <PersonalName personal={data.personal} />
          <PersonalHeadline personal={data.personal} />
        </div>
        <Photo personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <PreviewSection key={section.id} section={section} className="doc-section">
          <SectionHeading section={section} />
          <div className="doc-section__body">
            <SectionBody section={section} theme={theme} skillVariant="swiss" />
          </div>
        </PreviewSection>
      ))}
    </article>
  )
}

export function CompactTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--compact"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <div className="doc-header__id">
          <PersonalName personal={data.personal} />
          <PersonalHeadline personal={data.personal} />
        </div>
        <Photo personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <PreviewSection key={section.id} section={section} className="doc-section">
          <SectionHeading section={section} />
          <SectionBody section={section} theme={theme} skillVariant="inline" />
        </PreviewSection>
      ))}
    </article>
  )
}

export function BannerTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--banner"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <div className="doc-header__id">
          <PersonalName personal={data.personal} />
          <PersonalHeadline personal={data.personal} />
        </div>
        <Photo personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <PreviewSection key={section.id} section={section} className="doc-section">
          <SectionHeading section={section} />
          <SectionBody section={section} theme={theme} skillVariant="pills" />
        </PreviewSection>
      ))}
    </article>
  )
}

export function EditorialTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--editorial"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <Photo personal={data.personal} />
        <PersonalName personal={data.personal} />
        <PersonalHeadline personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <PreviewSection key={section.id} section={section} className="doc-section">
          <SectionHeading section={section} />
          <SectionBody section={section} theme={theme} skillVariant="inline" />
        </PreviewSection>
      ))}
    </article>
  )
}

const TIMELINE_TYPES = new Set(['experience', 'education', 'projects', 'certifications', 'awards', 'volunteering'])

function TimelineEntry({
  item,
  section,
  theme,
}: {
  item: ResumeItem
  section: ResumeSection
  theme: ThemeConfig
}) {
  const linkTitle = item.url && (section.type === 'projects' || section.type === 'volunteering')
  const singleDate = section.type === 'awards' || section.type === 'certifications'
  const date = singleDate ? (
    <SingleDate item={item} theme={theme} className="doc-tl-date__value" />
  ) : (
    <DateRange item={item} theme={theme} className="doc-tl-date__value" />
  )

  const t = useT()
  return (
    <PreviewItem sectionId={section.id} item={item} className="doc-tl-item">
      <div className="doc-tl-date">
        {date}
        {item.location ? <span className="doc-tl-loc">{item.location}</span> : null}
      </div>
      <div className="doc-tl-content">
        {item.title ? (
          <InlineText
            as="div"
            className="doc-role"
            style={titleStyle(item)}
            id={`item:${section.id}:${item.id}:title`}
            value={item.title}
            href={linkTitle ? withProtocol(item.url) : undefined}
            placeholder={t('item.title')}
          />
        ) : null}
        {item.subtitle ? (
          <InlineText
            as="div"
            className="doc-org"
            id={`item:${section.id}:${item.id}:subtitle`}
            value={item.subtitle}
            placeholder={t('item.organisation')}
          />
        ) : null}
        <RichText
          html={item.description}
          fieldId={`item:${section.id}:${item.id}:description`}
        />
      </div>
    </PreviewItem>
  )
}

function TimelineSection({ section, theme }: { section: ResumeSection; theme: ThemeConfig }) {
  const isTimeline = TIMELINE_TYPES.has(section.type)
  const items = isTimeline
    ? section.items.filter(
        (entry) => entry.visible && Boolean(entry.title || entry.subtitle || entry.description),
      )
    : []

  return (
    <PreviewSection key={section.id} section={section} className="doc-section">
      <SectionHeading section={section} />
      {isTimeline ? (
        <div className="doc-tl-body">
          {items.map((item) => (
            <TimelineEntry key={item.id} item={item} section={section} theme={theme} />
          ))}
        </div>
      ) : (
        <SectionBody section={section} theme={theme} skillVariant="pills" />
      )}
    </PreviewSection>
  )
}

export function TimelineTemplate({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  const sections = visibleSections(data.sections)
  return (
    <article
      className="doc doc--timeline"
      style={documentStyle(theme)}
      data-density={theme.lineHeight < 1.32 ? 'compact' : 'comfortable'}
    >
      <header className="doc-header" data-section-id={PERSONAL_SECTION_ID}>
        <div className="doc-header__id">
          <PersonalName personal={data.personal} />
          <PersonalHeadline personal={data.personal} />
        </div>
        <Photo personal={data.personal} />
        <ContactList personal={data.personal} theme={theme} />
      </header>

      {sections.map((section) => (
        <TimelineSection key={section.id} section={section} theme={theme} />
      ))}
    </article>
  )
}
