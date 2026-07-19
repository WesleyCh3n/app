import { LOCALE } from './i18n'

export function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

export function monthPrefix(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString(LOCALE, {
    month: 'long',
    year: 'numeric',
  })
}

export function dayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const label = date.toLocaleDateString(LOCALE, {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
  })
  return dateStr === todayStr() ? `今天 · ${label}` : label
}
