import type { ResumeData } from '@/types/resume'
import { stripHtml } from '@/lib/utils'

export interface Completion {
  percent: number
  filled: number
  total: number
  missing: string[]
  essentialsMissing: string[]
}

export function computeCompletion(data: ResumeData): Completion {
  const { personal, sections } = data
  const has = (type: string) => sections.find((section) => section.type === type && section.visible)
  const summary = has('summary')
  const experience = has('experience')
  const education = has('education')
  const skills = has('skills')

  const checks: { label: string; ok: boolean; essential?: boolean }[] = [
    { label: 'Full name', ok: Boolean(personal.fullName.trim()), essential: true },
    { label: 'Job title', ok: Boolean(personal.headline.trim()) },
    { label: 'Email address', ok: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(personal.email.trim()), essential: true },
    { label: 'Phone number', ok: Boolean(personal.phone.trim()) },
    { label: 'Location', ok: Boolean(personal.location.trim()) },
    {
      label: 'Professional summary',
      ok: Boolean(summary && stripHtml(summary.content).length > 40),
      essential: true,
    },
    {
      label: 'Work experience',
      ok: Boolean(
        experience?.items.some(
          (entry) =>
            entry.visible && entry.title.trim() && (entry.description || entry.subtitle),
        ),
      ),
      essential: true,
    },
    { label: 'Education', ok: Boolean(education?.items.some((entry) => entry.visible && entry.title.trim())) },
    {
      label: 'Skills',
      ok: Boolean(skills?.items.some((entry) => entry.visible && entry.skills.length > 0)),
      essential: true,
    },
  ]

  const filled = checks.filter((check) => check.ok).length
  const missing = checks.filter((check) => !check.ok).map((check) => check.label)

  return {
    percent: Math.round((filled / checks.length) * 100),
    filled,
    total: checks.length,
    missing,
    essentialsMissing: checks
      .filter((check) => check.essential && !check.ok)
      .map((check) => check.label),
  }
}
