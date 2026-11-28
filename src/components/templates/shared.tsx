import { Fragment } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Github, Globe, Link2, Linkedin, Mail, MapPin, Phone } from 'lucide-react'
import type {
  PersonalDetails,
  ResumeItem,
  ResumeSection,
  ThemeConfig,
} from '@/types/resume'
import { FONT_OPTIONS, MARGIN_MM, fontStackFor } from '@/lib/constants'
import { cn, formatDateRange, formatDateValue, safePhotoDataUrl, stripHtml, withProtocol } from '@/lib/utils'
import { demoItemById, demoTextMatches, useDemoDraft } from '@/lib/samplePlaceholder'
import { useLocale, useT } from '@/i18n'
import {
  InlineRichText,
  InlineText,
  PreviewItem,
  useInlineEdit,
} from '@/components/preview/inlineEditing'

export function documentStyle(theme: ThemeConfig): CSSProperties {
  const font = FONT_OPTIONS.find((option) => option.id === theme.fontFamily) ?? FONT_OPTIONS[0]
  const headingFont = fontStackFor(theme.headingFontFamily)
  return {
    '--doc-font': font.stack,
    '--doc-size': `${theme.fontSize}pt`,
    '--doc-leading': theme.lineHeight,
    '--doc-pad': `${MARGIN_MM[theme.margin]}mm`,
    '--doc-accent': theme.accentColor,
    '--doc-text': theme.textColor,
    '--doc-section-gap': theme.sectionSpacing,
    '--doc-heading-scale': theme.headingScale ?? 1,
    ...(headingFont ? { '--doc-heading-font': headingFont } : {}),
  } as CSSProperties
}

export function sectionHasContent(section: ResumeSection) {
  if (!section.visible) return false
  // A blank CV keeps its frame: the section title is part of the document even
  // while the body is empty, so the page opens with something to type into.
  if (section.skeleton) return true
  if (section.type === 'summary') return stripHtml(section.content).length > 0
  if (section.type === 'skills') {
    return section.items.some((entry) => entry.visible && entry.skills.length > 0)
  }
  return section.items.some(
    (entry) => entry.visible && Boolean(entry.title || entry.subtitle || entry.description),
  )
}

/** Per-section spacing and typography overrides consumed by document.css. */
export function sectionStyle(section: ResumeSection): CSSProperties {
  const font = fontStackFor(section.fontFamily)
  const headingFont = fontStackFor(section.headingFontFamily)
  return {
    '--section-density': String(section.density ?? 1),
    '--section-font-scale': String(section.fontScale ?? 1),
    '--section-heading-scale': String(section.headingScale ?? 1),
    ...(font ? { '--section-font': font } : {}),
    ...(headingFont ? { '--section-heading-font': headingFont } : {}),
  } as CSSProperties
}

/** Inline emphasis chosen in the editor, applied without changing the template. */
export function titleStyle(item: ResumeItem): CSSProperties {
  return {
    fontWeight: item.titleBold ? 700 : undefined,
    fontStyle: item.titleItalic ? 'italic' : undefined,
  }
}

export function visibleSections(sections: ResumeSection[]) {
  return sections.filter(sectionHasContent)
}

export function ContactList({
  personal,
  theme,
  className = '',
}: {
  personal: PersonalDetails
  theme: ThemeConfig
  className?: string
}) {
  const context = useInlineEdit()
  const entries: { key: string; icon: ReactNode; label: string; href?: string }[] = []
  if (personal.email) {
    entries.push({
      key: 'email',
      icon: <Mail aria-hidden="true" />,
      label: personal.email,
      href: `mailto:${personal.email}`,
    })
  }
  if (personal.phone) {
    entries.push({
      key: 'phone',
      icon: <Phone aria-hidden="true" />,
      label: personal.phone,
      href: `tel:${personal.phone.replace(/[^\d+]/g, '')}`,
    })
  }
  if (personal.location) {
    entries.push({ key: 'location', icon: <MapPin aria-hidden="true" />, label: personal.location })
  }
  if (personal.website) {
    entries.push({
      key: 'website',
      icon: <Globe aria-hidden="true" />,
      label: personal.website.replace(/^https?:\/\//, '').replace(/\/$/, ''),
      href: withProtocol(personal.website),
    })
  }
  if (personal.linkedin) {
    entries.push({
      key: 'linkedin',
      icon: <Linkedin aria-hidden="true" />,
      label: personal.linkedin.replace(/^https?:\/\/(www\.)?/, ''),
      href: withProtocol(personal.linkedin),
    })
  }
  if (personal.github) {
    entries.push({
      key: 'github',
      icon: <Github aria-hidden="true" />,
      label: personal.github.replace(/^https?:\/\/(www\.)?/, ''),
      href: withProtocol(personal.github),
    })
  }
  for (const link of personal.links ?? []) {
    const url = link.url.trim()
    if (!url) continue
    entries.push({
      key: `link:${link.id}`,
      icon: <Link2 aria-hidden="true" />,
      label: link.label.trim() || url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      href: withProtocol(url),
    })
  }

  return (
    <div className={`doc-contact ${className}`.trim()}>
      {entries.map((entry) => (
        <span className="doc-contact__item" key={entry.key}>
          {theme.showIcons ? entry.icon : null}
          {context?.enabled ? (
            <InlineText
              id={`personal:${entry.key}`}
              value={entry.label}
              placeholder={entry.key}
            />
          ) : entry.href ? (
            <a href={entry.href} target="_blank" rel="noreferrer noopener">
              {entry.label}
            </a>
          ) : (
            <span>{entry.label}</span>
          )}
        </span>
      ))}
    </div>
  )
}

export function Photo({ personal, className = '' }: { personal: PersonalDetails; className?: string }) {
  const photo = safePhotoDataUrl(personal.photo)
  if (!photo || !personal.photoVisible) return null
  return (
    <img
      className={`doc-photo ${className}`.trim()}
      data-shape={personal.photoShape}
      src={photo}
      alt={personal.fullName ? `${personal.fullName} portrait` : 'Profile photo'}
      style={{ objectPosition: `50% ${personal.photoPosition}%` }}
    />
  )
}

export function RichText({
  html,
  className = '',
  fieldId,
}: {
  html: string
  className?: string
  fieldId?: string
}) {
  return <InlineRichText id={fieldId} html={html} className={className} />
}

export function DateRange({
  item,
  theme,
  className = 'doc-meta',
}: {
  item: ResumeItem
  theme: ThemeConfig
  className?: string
}) {
  const { locale } = useLocale()
  const demo = useDemoDraft()
  const inline = useInlineEdit()
  const label = formatDateRange(item.startDate, item.endDate, item.current, theme.dateFormat, locale)
  const isDemo = Boolean(inline?.enabled) && demoDates(demo, item)
  if (!label) return null
  return (
    <span
      className={cn(className, isDemo && 'is-demo-text')}
      data-demo-field={isDemo ? 'true' : undefined}
    >
      {label}
    </span>
  )
}

export function SingleDate({
  item,
  theme,
  className = 'doc-meta',
}: {
  item: ResumeItem
  theme: ThemeConfig
  className?: string
}) {
  const { locale } = useLocale()
  const demo = useDemoDraft()
  const inline = useInlineEdit()
  const value = formatDateValue(item.endDate || item.startDate, theme.dateFormat, locale)
  const isDemo = Boolean(inline?.enabled) && demoDates(demo, item)
  if (!value) return null
  return (
    <span
      className={cn(className, isDemo && 'is-demo-text')}
      data-demo-field={isDemo ? 'true' : undefined}
    >
      {value}
    </span>
  )
}

/**
 * A date the template formats itself (the raw value is a `YYYY-MM` string, so
 * the shared text comparison cannot see it). The entry id is what ties it back
 * to the demo; changing either date on a demo entry turns the pale mark off.
 */
function demoDates(demo: boolean, item: ResumeItem): boolean {
  if (!demo) return false
  const sample = demoItemById(item.id)
  if (!sample) return false
  return (
    sample.startDate === item.startDate &&
    sample.endDate === item.endDate &&
    sample.current === item.current
  )
}

export function EntryItem({
  item,
  sectionId,
  theme,
  showDates = true,
  singleDate = false,
  linkTitle = false,
}: {
  item: ResumeItem
  sectionId: string
  theme: ThemeConfig
  showDates?: boolean
  singleDate?: boolean
  linkTitle?: boolean
}) {
  const meta = singleDate ? (
    <SingleDate item={item} theme={theme} />
  ) : showDates ? (
    <DateRange item={item} theme={theme} />
  ) : null

  const t = useT()
  return (
    <PreviewItem sectionId={sectionId} item={item} className="doc-item">
      <div className="doc-item-head">
        <div className="doc-item-head__main">
          {item.title ? (
            <InlineText
              as="div"
              className="doc-role"
              style={titleStyle(item)}
              id={`item:${sectionId}:${item.id}:title`}
              value={item.title}
              href={linkTitle && item.url ? withProtocol(item.url) : undefined}
              placeholder={t('item.title')}
            />
          ) : null}
          {item.subtitle ? (
            <InlineText
              as="div"
              className="doc-org"
              id={`item:${sectionId}:${item.id}:subtitle`}
              value={item.subtitle}
              placeholder={t('item.organisation')}
            />
          ) : null}
          {item.location ? (
            <InlineText
              as="div"
              className="doc-location"
              id={`item:${sectionId}:${item.id}:location`}
              value={item.location}
              placeholder={t('item.location')}
            />
          ) : null}
        </div>
        {meta}
      </div>
      <RichText
        html={item.description}
        fieldId={`item:${sectionId}:${item.id}:description`}
      />
    </PreviewItem>
  )
}

export function SkillGroups({
  section,
  variant,
}: {
  section: ResumeSection
  variant: 'inline' | 'pills' | 'swiss' | 'sidebar'
}) {
  const groups = section.items.filter((entry) => entry.visible && entry.skills.length > 0)
  // Print renders without an inline-edit provider: the demo mark is an editing
  // affordance only, never a colour change in the exported document.
  const demo = useDemoDraft() && Boolean(useInlineEdit()?.enabled)
  return (
    <div className={variant === 'pills' ? 'doc-skill-groups' : undefined}>
      {groups.map((group) => (
        <div className="doc-skill-group" key={group.id}>
          {group.title ? (
            <span
              className={cn(
                'doc-skill-group__label',
                demoTextMatches(demo, `item:${section.id}:${group.id}:title`, group.title) &&
                  'is-demo-text',
              )}
              data-demo-field={
                demoTextMatches(demo, `item:${section.id}:${group.id}:title`, group.title)
                  ? 'true'
                  : undefined
              }
            >
              {group.title}:
            </span>
          ) : null}
          <span className="doc-skill-list">
            {group.skills.map((skill, index) => {
              const demoSkill = demoTextMatches(
                demo,
                `item:${section.id}:${group.id}:skill:${skill.id}`,
                skill.name,
              )
              return variant === 'pills' || variant === 'sidebar' ? (
                <span
                  className={cn('doc-pill', demoSkill && 'is-demo-text')}
                  key={skill.id}
                  data-demo-field={demoSkill ? 'true' : undefined}
                >
                  {skill.name}
                  {skill.level !== 'hidden' ? (
                    <span className="doc-skill__level">&nbsp;· {skill.level}</span>
                  ) : null}
                </span>
              ) : (
                <Fragment key={skill.id}>
                  <span
                    className={cn('doc-skill', demoSkill && 'is-demo-text')}
                    data-demo-field={demoSkill ? 'true' : undefined}
                  >
                    {skill.name}
                    {skill.level !== 'hidden' ? (
                      <span className="doc-skill__level"> · {skill.level}</span>
                    ) : null}
                  </span>
                  {index < group.skills.length - 1 ? (
                    <span className="doc-skill-sep" aria-hidden="true">
                      {variant === 'swiss' ? ', ' : ' · '}
                    </span>
                  ) : null}
                </Fragment>
              )
            })}
          </span>
        </div>
      ))}
    </div>
  )
}

export function Languages({ section }: { section: ResumeSection }) {
  const items = section.items.filter((entry) => entry.visible && (entry.title || entry.subtitle))
  return (
    <div className="doc-langs">
      {items.map((entry) => (
        <span className="doc-lang" key={entry.id}>
          <InlineText
            id={`item:${section.id}:${entry.id}:title`}
            value={entry.title}
            style={titleStyle(entry)}
          />
          {entry.subtitle ? (
            <span className="doc-lang__level">
              {' — '}
              <InlineText
                id={`item:${section.id}:${entry.id}:subtitle`}
                value={entry.subtitle}
              />
            </span>
          ) : null}
        </span>
      ))}
    </div>
  )
}

export function SectionBody({
  section,
  theme,
  skillVariant,
}: {
  section: ResumeSection
  theme: ThemeConfig
  skillVariant: 'inline' | 'pills' | 'swiss' | 'sidebar'
}) {
  if (section.type === 'summary') {
    return (
      <RichText
        html={section.content}
        className="doc-summary"
        fieldId={`section:${section.id}:content`}
      />
    )
  }
  if (section.type === 'skills') {
    return <SkillGroups section={section} variant={skillVariant} />
  }
  if (section.type === 'languages') {
    return <Languages section={section} />
  }

  const items = section.items.filter(
    (entry) => entry.visible && (entry.title || entry.subtitle || entry.description),
  )

  if (section.type === 'certifications') {
    return (
      <>
        {items.map((entry) => (
          <EntryItem
            key={entry.id}
            item={entry}
            sectionId={section.id}
            theme={theme}
            singleDate
            linkTitle={Boolean(entry.url)}
          />
        ))}
      </>
    )
  }

  if (section.type === 'projects') {
    return (
      <>
        {items.map((entry) => (
          <EntryItem key={entry.id} item={entry} sectionId={section.id} theme={theme} linkTitle />
        ))}
      </>
    )
  }

  return (
    <>
      {items.map((entry) => (
        <EntryItem
          key={entry.id}
          item={entry}
          sectionId={section.id}
          theme={theme}
          showDates={section.type !== 'awards' ? true : false}
          singleDate={section.type === 'awards'}
          linkTitle={section.type === 'volunteering' && Boolean(entry.url)}
        />
      ))}
    </>
  )
}
