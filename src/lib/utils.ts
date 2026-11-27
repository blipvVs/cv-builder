import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import DOMPurify from 'dompurify'
import type { DateFormat, PageSize } from '@/types/resume'
import { PAGE_DIMENSIONS } from '@/lib/constants'
import { HTML_LANG, getLocale, translatorFor, type Locale } from '@/i18n/core'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function uid(prefix = 'id') {
  const value =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}_${value}`
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/**
 * Month names follow the interface language, not the document: a Japanese
 * reader should see `2021年3月`, never the mixed `Mar 2021 — 現在`. Formatters
 * are cached per locale because the preview formats dozens of dates a render.
 */
const MONTH_YEAR_FORMATTERS = new Map<Locale, Intl.DateTimeFormat>()

function formatMonthYear(year: number, month: number, locale: Locale): string {
  let formatter = MONTH_YEAR_FORMATTERS.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(HTML_LANG[locale], {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
    MONTH_YEAR_FORMATTERS.set(locale, formatter)
  }
  return formatter.format(Date.UTC(year, month - 1, 1))
}

const MONTH_LOOKUP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
}

interface ParsedDate {
  year: number
  month?: number
}

export function parseDateValue(value: string): ParsedDate | null {
  const input = value.trim()
  if (!input) return null

  const iso = input.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/)
  if (iso) {
    return { year: Number(iso[1]), month: Number(iso[2]) }
  }

  const yearOnly = input.match(/^(\d{4})$/)
  if (yearOnly) return { year: Number(yearOnly[1]) }

  const slash = input.match(/^(\d{1,2})\/(\d{4})$/)
  if (slash) return { year: Number(slash[2]), month: Number(slash[1]) }

  const monthYear = input.match(/^([A-Za-z]{3,9})\.?\s+(\d{4})$/)
  if (monthYear) {
    const month = MONTH_LOOKUP[monthYear[1].toLowerCase()]
    if (month) return { year: Number(monthYear[2]), month }
  }

  return null
}

export function formatDateValue(
  value: string,
  format: DateFormat,
  locale: Locale = getLocale(),
): string {
  if (!value.trim()) return ''
  const parsed = parseDateValue(value)
  if (!parsed) return value.trim()
  if (format === 'YYYY' || !parsed.month) return String(parsed.year)
  return format === 'MM/YYYY'
    ? `${String(parsed.month).padStart(2, '0')}/${parsed.year}`
    : formatMonthYear(parsed.year, parsed.month, locale)
}

export function formatDateRange(
  start: string,
  end: string,
  current: boolean,
  format: DateFormat,
  locale: Locale = getLocale(),
): string {
  const startLabel = formatDateValue(start, format, locale)
  const endLabel = current
    ? translatorFor(locale)('date.present')
    : formatDateValue(end, format, locale)
  if (startLabel && endLabel) return `${startLabel} — ${endLabel}`
  return startLabel || endLabel
}

export function toMonthInput(value: string): string {
  const parsed = parseDateValue(value)
  if (!parsed) return ''
  return `${parsed.year}-${String(parsed.month ?? 1).padStart(2, '0')}`
}

/** Convert "Mar 2021" / "03/2021" style input into a native month value. */
export function normalizeDateInput(value: string): string {
  return toMonthInput(value)
}

export function monthToIso(value: string): string {
  return /^\d{4}-\d{2}$/.test(value) ? value : value
}

/** Only accept locally compressed raster portraits — never remote URLs or SVG. */
export function safePhotoDataUrl(value: unknown): string | null {
  return typeof value === 'string' &&
    /^data:image\/(?:jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(value)
    ? value
    : null
}

export function sanitizeHtml(html: string): string {
  if (!html) return ''
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p',
      'br',
      'strong',
      'em',
      'u',
      's',
      'strike',
      'del',
      'ul',
      'ol',
      'li',
      'a',
      'span',
      'b',
      'i',
      'div',
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'style'],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:|\/)/i,
  })
  return normalizeRichHtml(clean)
}

const VALID_FONT_SIZE = /^(?:\d+|\d*\.\d+)(?:em|rem|pt|px|%)$/i

/**
 * ContentEditable is looser than Tiptap: browsers emit `div`, `b`, `i`, and
 * arbitrary inline styles. Normalise those back to the small, safe subset the
 * resume renderer understands.
 */
export function normalizeRichHtml(html: string): string {
  if (typeof document === 'undefined') return html
  const wrapper = document.createElement('div')
  wrapper.innerHTML = html

  wrapper.querySelectorAll('div').forEach((element) => {
    const paragraph = document.createElement('p')
    paragraph.innerHTML = element.innerHTML
    const fontSize = (element as HTMLElement).style.fontSize
    if (fontSize) paragraph.style.fontSize = fontSize
    element.replaceWith(paragraph)
  })
  wrapper.querySelectorAll('b').forEach((element) => {
    const strong = document.createElement('strong')
    strong.innerHTML = element.innerHTML
    element.replaceWith(strong)
  })
  wrapper.querySelectorAll('i').forEach((element) => {
    const em = document.createElement('em')
    em.innerHTML = element.innerHTML
    element.replaceWith(em)
  })
  wrapper.querySelectorAll('strike, del').forEach((element) => {
    const strike = document.createElement('s')
    strike.innerHTML = element.innerHTML
    element.replaceWith(strike)
  })
  wrapper.querySelectorAll('span[style]').forEach((element) => {
    const htmlElement = element as HTMLElement
    const style = htmlElement.style
    const isBold = /^(bold|[6-9]00)$/i.test(style.fontWeight)
    const isItalic = style.fontStyle === 'italic'
    const isUnderlined =
      style.textDecorationLine.includes('underline') || style.textDecoration.includes('underline')
    if (!isBold && !isItalic && !isUnderlined) return
    const replacement = document.createElement(isBold ? 'strong' : isItalic ? 'em' : 'u')
    replacement.innerHTML = htmlElement.innerHTML
    if (style.fontSize) replacement.style.fontSize = style.fontSize
    htmlElement.replaceWith(replacement)
  })

  wrapper.querySelectorAll('[style]').forEach((element) => {
    const tag = element.tagName.toLowerCase()
    const fontSize = (element as HTMLElement).style.fontSize
    if (['p', 'span', 'li', 'strong', 'em', 'u', 's'].includes(tag) && VALID_FONT_SIZE.test(fontSize)) {
      element.setAttribute('style', `font-size: ${fontSize}`)
    } else {
      element.removeAttribute('style')
    }
  })

  return wrapper.innerHTML
}

export function stripHtml(html: string): string {
  if (!html) return ''
  const el = document.createElement('div')
  el.innerHTML = sanitizeHtml(html)
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function pageHeightPx(pageSize: PageSize): number {
  return (PAGE_DIMENSIONS[pageSize].heightMm * 96) / 25.4
}

export function pageWidthPx(pageSize: PageSize): number {
  return (PAGE_DIMENSIONS[pageSize].widthMm * 96) / 25.4
}

export function pageSizeLabel(pageSize: PageSize): string {
  return pageSize === 'A4' ? '210 × 297 mm' : '8.5 × 11 in'
}

export function safeFilename(fullName: string): string {
  // Letters and digits in any script: a CV in Chinese or Korean should keep its
  // name in the file name instead of falling back to "Resume".
  const base = fullName
    .trim()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '_')
  const today = new Date()
  const date = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')
  return `${base || 'Resume'}_Resume_${date}`
}

export function relativeTime(timestamp: number): string {
  const locale = getLocale()
  const t = translatorFor(locale)
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000))
  if (seconds < 60) return t('time.justNow')
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return t('time.minutesAgo', { count: minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('time.hoursAgo', { count: hours })
  const days = Math.round(hours / 24)
  if (days < 30) return t('time.daysAgo', { count: days })
  return new Intl.DateTimeFormat(HTML_LANG[locale], { month: 'short', day: 'numeric' }).format(
    timestamp,
  )
}

/** Downscale an uploaded portrait to a crisp 480px data URL so localStorage stays small. */
export async function compressImage(file: File, size = 480): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const scale = Math.min(bitmap.width, bitmap.height)
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable in this browser.')
  const sx = (bitmap.width - scale) / 2
  const sy = (bitmap.height - scale) / 2
  context.drawImage(bitmap, sx, sy, scale, scale, 0, 0, size, size)
  bitmap.close?.()
  return canvas.toDataURL('image/jpeg', 0.86)
}

export function hostLabel(url: string): string {
  try {
    return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '')
  } catch {
    return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  }
}

export function withProtocol(url: string): string {
  if (!url) return ''
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url
  return `https://${url}`
}

export function downloadFile(filename: string, content: string, type = 'application/json') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
