import { siteLocale } from '../i18n/locale'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩']

const KHMER_MONTHS = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ',
] as const

export function toKhmerNumerals(value: number | string): string {
  return String(value).replace(/\d/g, (d) => KHMER_DIGITS[Number(d)])
}

export function formatNumber(value: number | string, options?: Intl.NumberFormatOptions): string {
  if (siteLocale.language === 'km') {
    return toKhmerNumerals(typeof value === 'number' && options ? value.toLocaleString('en-US', options) : value)
  }
  if (typeof value === 'string') return value
  return new Intl.NumberFormat(siteLocale.tag, options).format(value)
}

const dateFormatter = new Intl.DateTimeFormat(siteLocale.tag, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return ''
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  if (siteLocale.language !== 'km') return dateFormatter.format(d)
  const day = toKhmerNumerals(d.getDate())
  const month = KHMER_MONTHS[d.getMonth()]
  const year = toKhmerNumerals(d.getFullYear())
  return `${day} ${month} ${year}`
}
