import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useResumeStore } from '@/store/useResumeStore'
import { Input } from '@/components/ui/field'
import { SKILL_LEVELS } from '@/lib/constants'
import type { ResumeItem, ResumeSection, SkillLevel } from '@/types/resume'

export function SkillGroupEditor({ section, item }: { section: ResumeSection; item: ResumeItem }) {
  const updateItem = useResumeStore((state) => state.updateItem)
  const addSkill = useResumeStore((state) => state.addSkill)
  const updateSkill = useResumeStore((state) => state.updateSkill)
  const removeSkill = useResumeStore((state) => state.removeSkill)
  const [draft, setDraft] = useState('')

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
          Group name
        </label>
        <Input
          id={`${item.id}-group`}
          value={item.title}
          placeholder="Languages, Frameworks, Tools…"
          onChange={(event) => updateItem(section.id, item.id, { title: event.target.value })}
        />
      </div>

      {item.skills.length ? (
        <ul className="flex flex-col gap-1.5" aria-label={`${item.title || 'Skill group'} entries`}>
          {item.skills.map((skill) => (
            <li key={skill.id} className="flex items-center gap-1.5">
              <Input
                value={skill.name}
                aria-label={`${skill.name || 'Skill'} name`}
                onChange={(event) =>
                  updateSkill(section.id, item.id, skill.id, { name: event.target.value })
                }
              />
              <select
                className="select !w-[112px] !flex-none text-[11px]"
                value={skill.level}
                aria-label={`${skill.name || 'Skill'} proficiency`}
                onChange={(event) =>
                  updateSkill(section.id, item.id, skill.id, {
                    level: event.target.value as SkillLevel,
                  })
                }
              >
                {SKILL_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn icon-btn--sm text-ink-3 hover:text-danger"
                aria-label={`Remove ${skill.name || 'skill'}`}
                onClick={() => removeSkill(section.id, item.id, skill.id)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-inline">No skills in this group yet.</p>
      )}

      <div className="flex items-center gap-1.5">
        <Input
          value={draft}
          placeholder="Add a skill, then press Enter"
          aria-label="Add a skill"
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
          Add
        </button>
      </div>
    </div>
  )
}
