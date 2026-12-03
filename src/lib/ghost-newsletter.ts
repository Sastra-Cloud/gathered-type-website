import { message } from '@/i18n'
export const NEWSLETTER_ACTION = 'newsletter_signup'
export const NEWSLETTER_COPY = {
  title: message('newsletterTitle'),
  inlineTitle: message('newsletterInlineTitle'),
  description: message('newsletterDescription'),
  inlineDescription: message('newsletterInlineDescription'),
  email: message('yourEmail'),
  submit: message('subscribe'),
  sending: message('sending'),
  retry: message('retryNewsletter'),
  note: message('unsubscribe'),
  required: message('enterEmail'),
  invalid: message('enterValidEmail'),
  unavailable: message('subscriptionError'),
  rateLimited: message('waitToRetry'),
  successTitle: message('checkEmail'),
  successDescription: message('confirmEmail'),
  noScript: message('enableScripts'),
} as const

export function newsletterEmailError(value: string): string | null {
  const email = value.trim()
  if (!email) return NEWSLETTER_COPY.required
  if (email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return NEWSLETTER_COPY.invalid
  return null
}

export class NewsletterSignupError extends Error {
  constructor(public readonly reason: 'rate_limited' | 'unavailable') {
    super(reason)
    this.name = 'NewsletterSignupError'
  }
}

export async function submitGhostNewsletter(
  email: string,
  { verification, signal, fetcher = fetch }: { verification: string; signal?: AbortSignal; fetcher?: typeof fetch },
) {
  const tokenResponse = await fetcher('/members/api/integrity-token/', {
    cache: 'no-store',
    credentials: 'same-origin',
    signal,
  })
  if (!tokenResponse.ok)
    throw new NewsletterSignupError(tokenResponse.status === 429 ? 'rate_limited' : 'unavailable')
  const integrityToken = await tokenResponse.text()
  if (!integrityToken || integrityToken.length > 2048)
    throw new NewsletterSignupError('unavailable')
  const response = await fetcher('/members/api/send-magic-link/', {
    method: 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Newsletter-Verification': verification },
    body: JSON.stringify({
      email: email.trim(),
      emailType: 'signup',
      integrityToken,
    }),
  })
  if (!response.ok)
    throw new NewsletterSignupError(response.status === 429 ? 'rate_limited' : 'unavailable')
}
