'use client'

import { siteLocale, withSiteName } from '@/i18n'

import { useSignupVerification } from "@/components/signup-verification"
import { CheckCircle2, Mail } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  NEWSLETTER_ACTION,
  NEWSLETTER_COPY as copy,
  NewsletterSignupError,
  newsletterEmailError,
  submitGhostNewsletter,
} from '@/lib/ghost-newsletter'

export function GhostNewsletter({ siteName, variant = 'footer' }: { siteName: string; variant?: 'footer' | 'inline' }) {
  const id = useId()
  const inline = variant === 'inline'
  const Container = inline ? 'aside' : 'section'
  const titleId = `newsletter-title-${id}`
  const emailId = `newsletter-email-${id}`
  const feedbackId = `newsletter-feedback-${id}`
  const human = useSignupVerification()
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const [email, setEmail] = useState('')
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const request = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setReady(true)
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || status === 'sent') return
    const invalid = newsletterEmailError(email)
    if (invalid) {
      setError(invalid)
      setStatus('error')
      input.current?.focus()
      return
    }
    const controller = new AbortController()
    request.current = controller
    setError(null)
    setStatus('sending')
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      const verification = await human.verify(siteKey, NEWSLETTER_ACTION)
      if (controller.signal.aborted) return
      timeout = setTimeout(() => controller.abort(), 20000)
      await submitGhostNewsletter(email, { verification, signal: controller.signal })
      if (request.current === controller) setStatus('sent')
    } catch (cause) {
      if (request.current !== controller) return
      setError(cause instanceof NewsletterSignupError && cause.reason === 'rate_limited'
        ? copy.rateLimited : copy.unavailable)
      setStatus('error')
    } finally {
      clearTimeout(timeout)
      if (request.current === controller) request.current = null
    }
  }

  return (
    <Container
      id={inline ? `newsletter-inline-${id}` : 'newsletter'}
      aria-labelledby={titleId}
      data-newsletter-placement={inline ? 'article' : 'footer'}
      className={inline
        ? 'newsletter-signup not-prose my-10 border-s-4 border-[var(--editorial-accent)] bg-[#f2f2f2] px-5 py-6 sm:px-7 sm:py-7'
        : 'newsletter-signup border-b border-border/70'}
    >
      <div className={inline
        ? 'mx-auto max-w-xl'
        : 'editorial-shell mx-auto grid gap-6 px-6 py-9 md:grid-cols-2 md:items-center md:gap-12'}
      >
        <div>
          <div className="flex items-start gap-3">
            {inline && <Mail aria-hidden className="mt-2 size-6 shrink-0 text-[var(--editorial-accent)]" />}
            <h2 id={titleId} className="m-0 p-0 font-display text-2xl font-normal leading-relaxed text-foreground before:hidden sm:text-[1.75rem]">
              {inline ? withSiteName(copy.inlineTitle, siteName) : copy.title}
            </h2>
          </div>
          <p className="mt-2 mb-0 max-w-xl font-sans text-base leading-relaxed text-muted-foreground">
            {inline ? copy.inlineDescription : withSiteName(copy.description, siteName)}
          </p>
        </div>
        <div className={inline ? 'mt-5' : 'w-full max-w-[480px] md:justify-self-end'}>
          {status === 'sent' ? (
            <div role="status" aria-live="polite" className="flex items-start gap-3 py-1">
              <CheckCircle2 aria-hidden className="mt-1 size-6 shrink-0 text-[var(--editorial-accent)]" />
              <div>
                <p className="m-0 font-display text-xl font-normal leading-relaxed text-foreground">{copy.successTitle}</p>
                <p className="mt-2 mb-0 font-sans text-sm leading-relaxed text-muted-foreground">{copy.successDescription}</p>
              </div>
            </div>
          ) : (
            <form method="post" onSubmit={onSubmit} noValidate aria-busy={status === 'sending'}>
              <label htmlFor={emailId} className="sr-only">{copy.email}</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={input}
                  id={emailId}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={191}
                  required
                  disabled={!ready}
                  readOnly={status === 'sending'}
                  value={email}
                  onChange={event => { setEmail(event.target.value); if (error) setError(null) }}
                  placeholder={copy.email}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? feedbackId : undefined}
                  className="min-h-14 w-full min-w-0 rounded-none border border-foreground/20 bg-background px-4 py-3 font-sans text-base leading-relaxed text-foreground outline-offset-2 placeholder:text-muted-foreground focus:border-[var(--editorial-accent)] focus:outline-2 focus:outline-[var(--editorial-accent)] sm:flex-1"
                />
                <button
                  type="submit"
                  disabled={!ready || status === 'sending'}
                  className="min-h-14 shrink-0 cursor-pointer bg-[var(--editorial-accent)] px-6 py-3 font-display text-2xl font-normal leading-relaxed text-white transition-colors hover:bg-[var(--editorial-accent-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-accent)] disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none"
                >
                  {status === 'sending' ? copy.sending : status === 'error' ? copy.retry : copy.submit}
                </button>
              </div>
              {human.widget}
              {error && <p id={feedbackId} role="alert" className="mt-3 mb-0 font-sans text-sm leading-relaxed text-[var(--editorial-accent-dark)]">{error}</p>}
              <p className="mt-3 mb-0 font-sans text-sm leading-relaxed text-muted-foreground">{copy.note}</p>
              <noscript><p className="mt-2 font-sans text-sm">{copy.noScript}</p></noscript>
            </form>
          )}
        </div>
      </div>
    </Container>
  )
}
