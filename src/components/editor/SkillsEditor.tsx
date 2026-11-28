import { useState } from 'react'
import type { FocusEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { useResumeStore } from '@/store/useResumeStore'
import { Input } from '@/components/ui/field'
import { SKILL_LEVELS } from '@/lib/constants'
import { demoTextMatches, useDemoDraft } from '@/lib/samplePlaceholder'
import type { ResumeItem, ResumeSection, SkillLevel } from '@/types/resume'
import { useT } from '@/i18n'
import { skillLevelLabel } from '@/i18n/content'

export function SkillGroupEditor({ section, item }: { section: ResumeSection; item: ResumeItem }) {
  const t = useT()
  const updateItem = useResumeStore((state) => state.updateItem)
  const addSkill = useResumeStore((state) => state.addSkill)
  const updateSkill = useResumeStore((state) => state.updateSkill)
  const removeSkill = useResumeStore((state) => state.removeSkill)
  const [draft, setDraft] = useState('')

  const demo = useDemoDraft()
  const demoProps = (path: string, value: string) =>
    demoTextMatches(demo, path, value)
      ? {
          'data-demo-field': 'true',
          className: 'is-demo-text',
          onFocus: (event: FocusEvent<HTMLInputElement>) => {
            const input = event.currentTarget
            window.setTimeout(() => input.select(), 0)
          },
        }
      : {}

  const commit = () => {
    const names = draft
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
    names.forEach((name) => addSkill(section.id, item.id, name))
    setDraft('')
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <label className="field-label" htmlFor={`${item.id}-group`}>
          {t('skills.groupName')}
        </label>
        <Input
          id={`${item.id}-group`}
          value={item.title}
          placeholder={t('skills.groupPlaceholder')}
          onChange={(event) => updateItem(section.id, item.id, { title: event.target.value })}
          {...demoProps(`item:${section.id}:${item.id}:title`, item.title)}
        />
      </div>

      {item.skills.length ? (
        <ul
          className="flex flex-col gap-1.5"
          aria-label={t('skills.entries', { title: item.title || t('skills.groupName') })}
        >
          {item.skills.map((skill) => (
            <li key={skill.id} className="flex items-center gap-1.5">
              <Input
                value={skill.name}
                aria-label={t('skills.name', { name: skill.name || t('item.language') })}
                onChange={(event) =>
                  updateSkill(section.id, item.id, skill.id, { name: event.target.value })
                }
                {...demoProps(`item:${section.id}:${item.id}:skill:${skill.id}`, skill.name)}
              />
              <select
                className="select !w-[112px] !flex-none text-[11px]"
                value={skill.level}
                aria-label={t('skills.proficiency', {
                  name: skill.name || t('item.language'),
                })}
                onChange={(event) =>
                  updateSkill(section.id, item.id, skill.id, {
                    level: event.target.value as SkillLevel,
                  })
                }
              >
                {SKILL_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {skillLevelLabel(t, level.label)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn icon-btn--sm text-ink-3 hover:text-danger"
                aria-label={t('skills.remove', { name: skill.name || t('item.language') })}
                onClick={() => removeSkill(section.id, item.id, skill.id)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-inline">{t('skills.empty')}</p>
      )}

      <div className="flex items-center gap-1.5">
        <Input
          value={draft}
          placeholder={t('skills.addPlaceholder')}
          aria-label={t('skills.addAria')}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              commit()
            }
          }}
        />
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={commit}
          disabled={!draft.trim()}
        >
          <Plus size={13} aria-hidden="true" />
          {t('skills.add')}
        </button>
      </div>
    </div>
  )
}
