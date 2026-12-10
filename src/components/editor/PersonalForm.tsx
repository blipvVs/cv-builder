import { useRef, useState } from 'react'
import type { FocusEvent } from 'react'
import {
  Circle,
  Github,
  Globe,
  ImagePlus,
  Link2,
  Linkedin,
  Plus,
  Square,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useResumeStore } from '@/store/useResumeStore'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { Switch } from '@/components/ui/controls'
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from '@/components/ui/dropdown'
import { toast } from '@/components/ui/toast'
import { PERSONAL_SECTION_ID } from '@/lib/constants'
import { compressImage } from '@/lib/utils'
import { demoTextMatches, useDemoDraft } from '@/lib/samplePlaceholder'
import { useT } from '@/i18n'

const LINK_PRESETS = [
  { key: 'website', label: 'Website', placeholder: 'yourname.com', icon: Globe },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/in/you', icon: Linkedin },
  { key: 'github', label: 'GitHub', placeholder: 'github.com/you', icon: Github },
] as const

type LinkPresetKey = (typeof LINK_PRESETS)[number]['key']

export function PersonalForm() {
  const t = useT()
  const personal = useResumeStore((state) => state.data.personal)
  const updatePersonal = useResumeStore((state) => state.updatePersonal)
  const addPersonalLink = useResumeStore((state) => state.addPersonalLink)
  const updatePersonalLink = useResumeStore((state) => state.updatePersonalLink)
  const removePersonalLink = useResumeStore((state) => state.removePersonalLink)
  const fileRef = useRef<HTMLInputElement>(null)
  const linkInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [emailError, setEmailError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [addingLink, setAddingLink] = useState(false)
  const [addedLinks, setAddedLinks] = useState<LinkPresetKey[]>([])

  const presetLabel = (preset: (typeof LINK_PRESETS)[number]) =>
    preset.key === 'website' ? t('personal.website') : preset.label

  // A field still holding the demo's words looks like a placeholder and is
  // selected on focus, so the first keystroke replaces it instead of appending
  // to "Elena Marchetti". Typing changes the value and the mark disappears.
  const demo = useDemoDraft()
  const demoProps = (path: string, value: string) =>
    demoTextMatches(demo, path, value)
      ? {
          'data-demo-field': 'true',
          className: 'is-demo-text',
          onFocus: (event: FocusEvent<HTMLInputElement>) => {
            // The click that focused the box places a caret; selecting on the
            // next tick is what makes the first keystroke replace the demo text.
            const input = event.currentTarget
            window.setTimeout(() => input.select(), 0)
          },
        }
      : {}

  const customLinks = personal.links ?? []
  const visiblePresets = LINK_PRESETS.filter(
    (preset) => personal[preset.key].trim() !== '' || addedLinks.includes(preset.key),
  )

  const focusLinkInput = (key: string) => {
    window.setTimeout(() => linkInputRefs.current[key]?.focus(), 60)
  }

  const addPresetLink = (key: LinkPresetKey) => {
    setAddedLinks((keys) => (keys.includes(key) ? keys : [...keys, key]))
    setAddingLink(false)
    focusLinkInput(key)
  }

  const removePresetLink = (key: LinkPresetKey, label: string) => {
    updatePersonal({ [key]: '' })
    setAddedLinks((keys) => keys.filter((entry) => entry !== key))
    toast(t('personal.linkRemoved', { label }), 'info')
  }

  const addCustomLink = () => {
    const id = addPersonalLink()
    setAddingLink(false)
    focusLinkInput(id)
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast(t('personal.chooseImage'), 'danger')
      return
    }
    setUploading(true)
    try {
      const photo = await compressImage(file)
      updatePersonal({ photo, photoVisible: true })
      toast(t('personal.photoAdded'))
    } catch {
      toast(t('personal.photoFailed'), 'danger')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const validateEmail = () => {
    if (!personal.email.trim()) {
      setEmailError('')
      return
    }
    setEmailError(
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(personal.email.trim())
        ? ''
        : t('personal.emailInvalid'),
    )
  }

  return (
    <section aria-labelledby="personal-heading" data-section-id={PERSONAL_SECTION_ID}>
      <div className="editor-subhead">
        <span className="eyebrow" id="personal-heading">
          {t('personal.profile')}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
          {t('personal.visibleOnCv')}
        </span>
      </div>

      <div className="form-grid">
        <Field label={t('personal.fullName')} htmlFor="personal-name" className="form-grid--full">
          <Input
            id="personal-name"
            value={personal.fullName}
            autoComplete="name"
            placeholder="Your full name"
            onChange={(event) => updatePersonal({ fullName: event.target.value })}
            {...demoProps('personal:fullName', personal.fullName)}
          />
        </Field>

        <Field label={t('personal.jobTitle')} htmlFor="personal-headline" className="form-grid--full">
          <Input
            id="personal-headline"
            value={personal.headline}
            autoComplete="organization-title"
            placeholder="Your job title"
            onChange={(event) => updatePersonal({ headline: event.target.value })}
            {...demoProps('personal:headline', personal.headline)}
          />
        </Field>

        <Field
          label={t('personal.email')}
          htmlFor="personal-email"
          error={emailError}
          hint={!emailError ? t('common.required') : undefined}
        >
          <Input
            id="personal-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={personal.email}
            placeholder="you@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'personal-email-error' : undefined}
            onChange={(event) => updatePersonal({ email: event.target.value })}
            onBlur={validateEmail}
            {...demoProps('personal:email', personal.email)}
          />
        </Field>

        <Field label={t('personal.phone')} htmlFor="personal-phone">
          <Input
            id="personal-phone"
            type="tel"
            autoComplete="tel"
            value={personal.phone}
            placeholder="+1 555 0100"
            onChange={(event) => updatePersonal({ phone: event.target.value })}
            {...demoProps('personal:phone', personal.phone)}
          />
        </Field>

        <Field label={t('personal.location')} htmlFor="personal-location" className="form-grid--full">
          <Input
            id="personal-location"
            autoComplete="address-level2"
            value={personal.location}
            placeholder="City, Country"
            onChange={(event) => updatePersonal({ location: event.target.value })}
            {...demoProps('personal:location', personal.location)}
          />
        </Field>
      </div>

      <div className="mt-3" aria-labelledby="personal-links-heading">
        <div className="field-label">
          <span id="personal-links-heading">{t('personal.links')}</span>
          <span className="font-mono text-[9.5px] text-ink-3">{t('common.optional')}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          {visiblePresets.map((preset) => {
            const Icon = preset.icon
            return (
              <div className="link-row" key={preset.key}>
                <span className="link-row__label">
                  <Icon size={12} aria-hidden="true" />
                  <label htmlFor={`personal-${preset.key}`}>{presetLabel(preset)}</label>
                </span>
                <Input
                  id={`personal-${preset.key}`}
                  ref={(node) => {
                    linkInputRefs.current[preset.key] = node
                  }}
                  inputMode="url"
                  value={personal[preset.key]}
                  placeholder={preset.placeholder}
                  onChange={(event) => updatePersonal({ [preset.key]: event.target.value })}
                  {...demoProps(`personal:${preset.key}`, personal[preset.key])}
                />
                <button
                  type="button"
                  className="icon-btn icon-btn--sm hover:!text-danger"
                  aria-label={t('personal.removeLink', { label: presetLabel(preset) })}
                  title={t('personal.removeLink', { label: presetLabel(preset) })}
                  onClick={() => removePresetLink(preset.key, presetLabel(preset))}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            )
          })}

          {customLinks.map((link) => (
            <div className="link-row link-row--custom" key={link.id}>
              <Input
                aria-label={t('personal.linkLabel')}
                value={link.label}
                placeholder="Label"
                onChange={(event) => updatePersonalLink(link.id, { label: event.target.value })}
              />
              <Input
                aria-label={t('personal.linkUrl')}
                ref={(node) => {
                  linkInputRefs.current[link.id] = node
                }}
                inputMode="url"
                value={link.url}
                placeholder="yoursite.com/page"
                onChange={(event) => updatePersonalLink(link.id, { url: event.target.value })}
              />
              <button
                type="button"
                className="icon-btn icon-btn--sm hover:!text-danger"
                aria-label={t('personal.removeLink', {
                  label: link.label.trim() || link.url.trim() || 'custom',
                })}
                title={t('personal.removeLink', { label: link.label.trim() || 'custom' })}
                onClick={() => {
                  removePersonalLink(link.id)
                  toast(t('personal.linkRemovedGeneric'), 'info')
                }}
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {visiblePresets.length === 0 && customLinks.length === 0 ? (
          <p className="empty-inline !py-2">{t('personal.noLinks')}</p>
        ) : null}

        <Dropdown open={addingLink} onOpenChange={setAddingLink}>
          <DropdownTrigger asChild>
            <Button variant="dashed" size="sm" block className="mt-2">
              <Plus size={13} aria-hidden="true" />
              {t('personal.addLink')}
            </Button>
          </DropdownTrigger>
          <DropdownContent align="start">
            <DropdownLabel className="menu__label">{t('personal.profileLinks')}</DropdownLabel>
            {LINK_PRESETS.map((preset) => {
              const Icon = preset.icon
              const alreadyVisible = visiblePresets.some((entry) => entry.key === preset.key)
              return (
                <DropdownItem
                  key={preset.key}
                  className="menu__item"
                  disabled={alreadyVisible}
                  onSelect={() => addPresetLink(preset.key)}
                >
                  <Icon size={13} aria-hidden="true" />
                  {presetLabel(preset)}
                  {alreadyVisible ? (
                    <span className="ml-auto font-mono text-[9px] uppercase text-ink-3">
                      {t('common.added')}
                    </span>
                  ) : null}
                </DropdownItem>
              )
            })}
            <DropdownSeparator className="menu__sep" />
            <DropdownItem className="menu__item" onSelect={addCustomLink}>
              <Link2 size={13} aria-hidden="true" />
              {t('personal.customLink')}
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>

      <div className="mt-3.5">
        <div className="photo-row">
          <div className="photo-preview" data-shape={personal.photoShape}>
            {personal.photo ? (
              <img
                src={personal.photo}
                alt=""
                style={{ objectPosition: `50% ${personal.photoPosition}%` }}
              />
            ) : (
              <UserRound size={20} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-medium text-ink">{t('personal.photo')}</div>
            <div className="mt-0.5 text-[10.5px] leading-snug text-ink-3">
              {t('personal.photoHint')}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                id="photo-upload"
                aria-label={t('personal.uploadPhoto')}
                tabIndex={-1}
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={13} aria-hidden="true" />
                {uploading
                  ? t('personal.processing')
                  : personal.photo
                    ? t('personal.replace')
                    : t('personal.upload')}
              </button>
              {personal.photo ? (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm text-danger hover:bg-danger-soft"
                  onClick={() => updatePersonal({ photo: null })}
                >
                  <Trash2 size={12} aria-hidden="true" />
                  {t('personal.remove')}
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-ink-2">{t('personal.crop')}</span>
            <div className="seg" role="group" aria-label={t('personal.photoShape')}>
              <button
                type="button"
                className="seg__btn !h-6 !w-7 !flex-none"
                data-active={personal.photoShape === 'circle'}
                aria-pressed={personal.photoShape === 'circle'}
                aria-label={t('personal.circular')}
                onClick={() => updatePersonal({ photoShape: 'circle' })}
              >
                <Circle size={11} className="mx-auto" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="seg__btn !h-6 !w-7 !flex-none"
                data-active={personal.photoShape === 'square'}
                aria-pressed={personal.photoShape === 'square'}
                aria-label={t('personal.square')}
                onClick={() => updatePersonal({ photoShape: 'square' })}
              >
                <Square size={11} className="mx-auto" aria-hidden="true" />
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-ink-2">
            <Switch
              checked={personal.photoVisible}
              onCheckedChange={(checked) => updatePersonal({ photoVisible: checked })}
              aria-label={t('personal.showPhoto')}
            />
            {t('personal.showOnCv')}
          </label>

          {personal.photo ? (
            <label className="flex flex-1 items-center gap-2 text-[11px] text-ink-2">
              {t('personal.vertical')}
              <input
                type="range"
                min={0}
                max={100}
                value={personal.photoPosition}
                onChange={(event) => updatePersonal({ photoPosition: Number(event.target.value) })}
                className="min-w-16 flex-1 accent-[var(--brand)]"
                aria-label={t('personal.photoPosition')}
              />
            </label>
          ) : null}
        </div>
      </div>
    </section>
  )
}
