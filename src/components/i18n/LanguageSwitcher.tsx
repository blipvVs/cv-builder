import { Globe } from 'lucide-react'
import { useLocale, type Locale } from '@/i18n'
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownTrigger,
} from '@/components/ui/dropdown'

/** Endonyms never depend on the active locale: a reader scanning the list
 *  looks for their own language written their own way. */
const LOCALE_NAME_KEY = {
  en: 'locale.en',
  ja: 'locale.ja',
  ko: 'locale.ko',
  'zh-TW': 'locale.zh-TW',
  'zh-CN': 'locale.zh-CN',
} as const

const ORDER: Locale[] = ['en', 'ja', 'ko', 'zh-TW', 'zh-CN']

export function LanguageSwitcher({
  variant = 'site',
}: {
  variant?: 'site' | 'app'
}) {
  const { locale, setLocale, t } = useLocale()
  const current = t(LOCALE_NAME_KEY[locale])

  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button
          type="button"
          className={variant === 'site' ? 'site-lang-btn' : 'icon-btn lang-btn'}
          aria-label={t('locale.label')}
          title={t('locale.label')}
        >
          <Globe size={15} aria-hidden="true" />
          <span className={variant === 'site' ? 'site-lang-btn__name' : 'lang-btn__name'}>
            {current}
          </span>
        </button>
      </DropdownTrigger>
      <DropdownContent align="end">
        <DropdownLabel className="menu__label">{t('locale.label')}</DropdownLabel>
        {ORDER.map((entry) => (
          <DropdownItem
            key={entry}
            className="menu__item"
            onSelect={() => setLocale(entry)}
            data-active={entry === locale}
            aria-current={entry === locale ? 'true' : undefined}
          >
            <span className="w-4 text-center font-mono text-[10px] text-ink-3">
              <span aria-hidden="true">{entry === locale ? '✓' : ''}</span>
            </span>
            {t(LOCALE_NAME_KEY[entry])}
          </DropdownItem>
        ))}
      </DropdownContent>
    </Dropdown>
  )
}
