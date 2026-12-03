import assert from 'node:assert/strict'
import { test } from 'node:test'
import { messageFor, withSiteName } from '../src/i18n'
import { resolveLocale } from '../src/i18n/locale'
import {
  NEWSLETTER_COPY,
  NewsletterSignupError,
  newsletterEmailError,
  submitGhostNewsletter,
} from '../src/lib/ghost-newsletter'

test('Khmer signup copy covers the prompt, validation and confirmation', () => {
  const khmer = resolveLocale('km')
  const messages = ['newsletterInlineTitle', 'enterEmail', 'checkEmail'] as const
  for (const key of messages) {
    const message = messageFor(khmer, key)
    assert.match(message, /[\u1780-\u17ff]/)
    assert.doesNotMatch(withSiteName(message, 'ផ្លូវពិត'), /[a-z]/i)
  }
  assert.equal(newsletterEmailError('  '), NEWSLETTER_COPY.required)
  for (const email of ['missing-at', 'name@example', 'two@@example.com', 'a b@example.com', `${'a'.repeat(180)}@example.com`])
    assert.equal(newsletterEmailError(email), NEWSLETTER_COPY.invalid)
  assert.equal(newsletterEmailError('  reader+news@example.test  '), null)
})

test('signup uses the same-origin confirmation flow, trims email and passes cancellation to both requests', async () => {
  const calls: { url: string; options?: RequestInit }[] = []
  const signal = new AbortController().signal
  const fetcher = (async (url, options) => {
    calls.push({ url: String(url), options })
    return new Response(calls.length === 1 ? 'test-integrity-token' : '')
  }) as typeof fetch
  await submitGhostNewsletter(' reader@example.test ', { fetcher, signal, verification: 'verified' })
  assert.deepEqual(calls.map(call => call.url), ['/members/api/integrity-token/', '/members/api/send-magic-link/'])
  for (const call of calls) {
    assert.equal(call.options?.signal, signal)
    assert.equal(call.options?.cache, 'no-store')
    assert.equal(call.options?.credentials, 'same-origin')
  }
  assert.equal(new Headers(calls[1].options?.headers).get('x-newsletter-verification'), 'verified')
  assert.equal(calls[1].options?.method, 'POST')
  assert.deepEqual(JSON.parse(String(calls[1].options?.body)), {
    email: 'reader@example.test', emailType: 'signup', integrityToken: 'test-integrity-token',
  })
})

test('token failures stop signup and upstream errors expose only a safe error category', async () => {
  for (const token of [new Response('private diagnostic', { status: 503 }), new Response(''), new Response('x'.repeat(2049)), new Response('private diagnostic', { status: 429 })]) {
    let calls = 0
    await assert.rejects(submitGhostNewsletter('reader@example.test', {
      verification: 'verified',
      fetcher: (async () => { calls++; return token }) as typeof fetch,
    }), (error: unknown) => error instanceof NewsletterSignupError && error.reason === (token.status === 429 ? 'rate_limited' : 'unavailable'))
    assert.equal(calls, 1)
  }
  for (const status of [429, 503]) {
    let calls = 0
    await assert.rejects(submitGhostNewsletter('reader@example.test', {
      verification: 'verified',
      fetcher: (async () => new Response(++calls === 1 ? 'token' : 'private diagnostic', { status: calls === 1 ? 200 : status })) as typeof fetch,
    }), (error: unknown) => error instanceof NewsletterSignupError && error.reason === (status === 429 ? 'rate_limited' : 'unavailable'))
  }
})
