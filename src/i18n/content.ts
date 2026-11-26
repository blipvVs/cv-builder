import type { MessageKey, Translator } from '@/i18n'
import type { SectionType, TemplateDefinition } from '@/types/resume'

/** Strings in `lib/constants.ts` are stable identifiers + English seed data.
 *  These helpers turn an id into the active locale's label without changing
 *  the stored document. */

export function templateName(t: Translator, id: string): string {
  return t(`tpl.${id}.name` as MessageKey)
}

export function templateDescription(t: Translator, id: string): string {
  return t(`tpl.${id}.desc` as MessageKey)
}

export function atsLabel(t: Translator, ats: TemplateDefinition['ats']): string {
  if (ats === 'Excellent') return t('tpl.ats.excellent')
  if (ats === 'Review layout') return t('tpl.ats.review')
  return t('tpl.ats.good')
}

export function sectionLabel(t: Translator, type: SectionType): string {
  return t(`section.${type}` as MessageKey)
}

export function densityLabel(t: Translator, label: 'Tight' | 'Normal' | 'Roomy'): string {
  if (label === 'Tight') return t('density.tight')
  if (label === 'Roomy') return t('density.roomy')
  return t('density.normal')
}

export function skillLevelLabel(
  t: Translator,
  label: 'No label' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert',
): string {
  if (label === 'No label') return t('level.hidden')
  if (label === 'Beginner') return t('level.beginner')
  if (label === 'Intermediate') return t('level.intermediate')
  if (label === 'Advanced') return t('level.advanced')
  return t('level.expert')
}

export function marginLabel(t: Translator, margin: 'compact' | 'normal' | 'generous'): string {
  if (margin === 'compact') return t('design.margin.compact')
  if (margin === 'generous') return t('design.margin.generous')
  return t('design.margin.normal')
}

export function swatchLabel(t: Translator, name: string): string {
  const map: Record<string, MessageKey> = {
    Navy: 'swatch.navy',
    Slate: 'swatch.slate',
    Emerald: 'swatch.emerald',
    Burgundy: 'swatch.burgundy',
    Ink: 'swatch.ink',
    Charcoal: 'swatch.charcoal',
    Graphite: 'swatch.graphite',
    Espresso: 'swatch.espresso',
  }
  const key = map[name]
  return key ? t(key) : name
}
