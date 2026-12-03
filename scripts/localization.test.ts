import assert from 'node:assert/strict'
import { test } from 'node:test'
import { messageFor, withSiteName } from '../src/i18n'
import { ar } from '../src/i18n/ar'
import { en } from '../src/i18n/en'
import { es } from '../src/i18n/es'
import { km } from '../src/i18n/km'
import { resolveLocale } from '../src/i18n/locale'
import type { MessageKey } from '../src/i18n/types'
import { contentSlug } from '../src/lib/content-slug'
import { decodeRouteSlug } from '../src/lib/urls'

test('locale configuration defaults to English and handles Latin and RTL regional tags', () => {
  assert.deepEqual(resolveLocale(''), {
    tag: 'en',
    language: 'en',
    direction: 'ltr',
    openGraph: 'en_US',
  })
  assert.deepEqual(resolveLocale('ES-mx'), {
    tag: 'es-MX',
    language: 'es',
    direction: 'ltr',
    openGraph: 'es_MX',
  })
  assert.deepEqual(resolveLocale('ar-EG'), {
    tag: 'ar-EG',
    language: 'ar',
    direction: 'rtl',
    openGraph: 'ar_EG',
  })
  assert.equal(resolveLocale('az-Arab').direction, 'rtl')
  assert.equal(resolveLocale('az-Latn').direction, 'ltr')
  assert.throws(() => resolveLocale('es_MX'), RangeError)
})

test('regional locales select their language catalog and unregistered catalogs fall back to English', () => {
  assert.equal(messageFor(resolveLocale('km'), 'home'), 'ទំព័រដើម')
  assert.equal(messageFor(resolveLocale('es-CO'), 'home'), 'Inicio')
  assert.equal(messageFor(resolveLocale('ar-EG'), 'home'), 'الرئيسية')
  assert.equal(messageFor(resolveLocale('ja-JP'), 'home'), 'Home')
  assert.equal(
    messageFor(resolveLocale('es-MX'), 'queryResults', 2, 'oración'),
    'Resultados para «oración»: 2',
  )
  assert.equal(
    withSiteName(messageFor(resolveLocale('es'), 'newsletterInlineTitle'), 'Ministerio'),
    'Lee lo último de Ministerio',
  )
})

test('translations preserve every required interpolation placeholder', () => {
  const placeholders = (value: string) =>
    Array.from(value.matchAll(/\{[^}]+\}/g), (match) => match[0]).sort()
  for (const catalog of [km, es, ar]) {
    for (const key of Object.keys(en) as MessageKey[]) {
      assert.deepEqual(placeholders(catalog[key]), placeholders(en[key]), key)
    }
  }
})

test('editor slugs preserve Unicode letters and eliminate path delimiters outside of the Khmer defaults', () => {
  assert.equal(contentSlug('Oracio\u0301n: Para hoy', 'es'), 'oración-para-hoy')
  assert.equal(contentSlug('رِسالة / اليوم?#', 'ar'), 'رِسالة-اليوم')
  assert.equal(contentSlug('Życie i wiara', 'pl'), 'życie-i-wiara')
  assert.equal(contentSlug('今夜の話', 'ja'), '今夜の話')
  assert.equal(contentSlug('Oración para hoy', 'km'), 'oracion-para-hoy')
  assert.equal(contentSlug(' /? ', 'ar'), '')
  assert.equal(Array.from(contentSlug('ሀ'.repeat(500), 'am')).length, 96)
})

test('route slug lookup accepts Unicode and URL-encoded Next.js route parameters', () => {
  assert.equal(decodeRouteSlug('oración-para-hoy'), 'oración-para-hoy')
  assert.equal(decodeRouteSlug('oraci%C3%B3n-para-hoy'), 'oración-para-hoy')
  assert.equal(decodeRouteSlug(encodeURIComponent('صلاة-اليوم')), 'صلاة-اليوم')
  assert.equal(decodeRouteSlug('legacy-100%'), 'legacy-100%')
  assert.equal(decodeRouteSlug('%2F%3F%23'), '%2F%3F%23')
  assert.equal(decodeRouteSlug('/?#'), '%2F%3F%23')
})
