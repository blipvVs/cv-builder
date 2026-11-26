import { HTML_LANG, getLocale, type Locale } from '@/i18n/core'

/**
 * Byte sizes for people, e.g. `3.4 MB`.
 *
 * Units are 1024-based because that is what `navigator.storage.estimate()`
 * numbers mean in practice, and the label stays the same in every language
 * (KB / MB / GB), so only the number follows the interface locale.
 */

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export function formatBytes(bytes: number, locale: Locale = getLocale()): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  // One decimal can round up to exactly 1024 KB; show the next unit instead so
  // the reader never sees "1,024 KB".
  if (unit > 0 && unit < UNITS.length - 1 && Number(value.toFixed(1)) >= 1024) {
    value /= 1024
    unit += 1
  }
  const maximumFractionDigits = unit === 0 ? 0 : value < 10 ? 1 : 0
  const formatted = new Intl.NumberFormat(HTML_LANG[locale], {
    maximumFractionDigits,
  }).format(value)
  return `${formatted} ${UNITS[unit]}`
}

export interface StorageUsageEstimate {
  usage: number
  quota: number
}

/**
 * The two already-formatted numbers for `versions.spaceUsed`, or null when the
 * browser will not tell us the quota. Null must hide the whole line: printing
 * "0 B" would claim the account holds nothing, which is a different statement.
 */
export function formatStorageUsage(
  estimate: StorageUsageEstimate | null | undefined,
  locale: Locale = getLocale(),
): { used: string; quota: string } | null {
  if (!estimate) return null
  const { usage, quota } = estimate
  if (!Number.isFinite(quota) || quota <= 0) return null
  if (!Number.isFinite(usage) || usage < 0) return null
  return { used: formatBytes(usage, locale), quota: formatBytes(quota, locale) }
}
