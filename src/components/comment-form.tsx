'use client'

import { message } from '@/i18n'

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useRef, useState, type FormEvent } from 'react'

type CommentFormProps = {
  postId: string
  // When set, this is a threaded reply to the given comment id.
  parent?: string
  replyingToName?: string
  variant?: 'reply' | 'root'
  onCancel?: () => void
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

type FormState = {
  authorEmail: string
  authorName: string
  company: string
  content: string
}

type FieldErrors = Partial<Record<keyof Pick<FormState, 'authorEmail' | 'authorName' | 'content'>, string>>

const emptyForm: FormState = {
  authorEmail: '',
  authorName: '',
  company: '',
  content: '',
}

export function CommentForm({
  postId,
  parent,
  replyingToName,
  variant = 'root',
  onCancel,
}: CommentFormProps) {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState(false)
  const [feedback, setMessage] = useState('')
  const [error, setError] = useState('')
  const [turnstileToken, setTurnstileToken] = useState<string>('')
  const turnstileRef = useRef<TurnstileInstance | null>(null)
  // Defer mounting the Turnstile widget until the visitor actually starts
  // filling the form. The Turnstile script (challenges.cloudflare.com) costs
  // ~2.9s of main-thread blocking on real mobile devices, and almost no
  // visitor comments — so loading it on every article page tanked TBT (and
  // starved LCP). We only need the token at submit; mounting on first field
  // focus gives Turnstile ample time to solve while the user types. This does
  // NOT weaken protection: the token is still required client- and server-side.
  const [commentingStarted, setCommentingStarted] = useState(false)

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: '' }))
  }

  function validateForm() {
    const nextErrors: FieldErrors = {}

    if (!form.authorName.trim()) {
      nextErrors.authorName = message('enterName')
    }

    if (!form.authorEmail.trim()) {
      nextErrors.authorEmail = message('enterEmail')
    } else if (!form.authorEmail.includes('@')) {
      nextErrors.authorEmail = message('validEmail')
    }

    if (!form.content.trim()) {
      nextErrors.content = message('enterComment')
    }

    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  function errorForResponse(status: number, code?: string) {
    if (status === 429 || code === 'rate_limited') return message('commentRateLimit')
    if (code === 'missing_fields') return message('checkFields')
    if (code === 'invalid_email') return message('validEmail')
    if (code === 'post_not_found') return message('commentsClosed')
    if (code === 'invalid_parent') return message('invalidReply')
    if (code === 'turnstile_failed' || code === 'missing_turnstile')
      return message('botCheck')
    return message('commentFieldError')
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (pending) return

    setPending(true)
    setMessage('')
    setError('')
    setFieldErrors({})

    if (!validateForm()) {
      setPending(false)
      return
    }

    if (!turnstileToken) {
      setError(message('botCheck'))
      setPending(false)
      return
    }

    try {
      const response = await fetch('/api/comment-submissions', {
        body: JSON.stringify({ ...form, postId, parent, turnstileToken }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })

      if (!response.ok) {
        // Turnstile tokens are single-use; reset the widget so the user can
        // try again without reloading the page.
        turnstileRef.current?.reset()
        setTurnstileToken('')
        let code = ''

        try {
          const data = (await response.json()) as { error?: string }
          code = data.error || ''
        } catch {
          code = ''
        }

        if (code === 'missing_fields') {
          setFieldErrors({
            authorEmail: form.authorEmail.trim() ? '' : message('enterEmail'),
            authorName: form.authorName.trim() ? '' : message('enterName'),
            content: form.content.trim() ? '' : message('enterComment'),
          })
        }

        if (code === 'invalid_email') {
          setFieldErrors({ authorEmail: message('validEmail') })
        }

        throw new Error(errorForResponse(response.status, code))
      }

      setForm(emptyForm)
      turnstileRef.current?.reset()
      setTurnstileToken('')
      setMessage(message('commentPending'))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : message('commentError'))
    } finally {
      setPending(false)
    }
  }

  return (
    <form
      className={variant === 'reply' ? 'mt-3 space-y-3 font-sans' : 'mt-6 space-y-4 font-sans'}
      onSubmit={(event) => void submitComment(event)}
      onFocus={() => setCommentingStarted(true)}
    >
      {variant === 'reply' && replyingToName && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">
            {message('replyingTo')} {replyingToName}
          </p>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-9 items-center rounded-sm px-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {message('cancel')}
            </button>
          )}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          {message('name')}
          <input
            required
            aria-invalid={Boolean(fieldErrors.authorName)}
            aria-describedby={fieldErrors.authorName ? 'comment-author-name-error' : undefined}
            value={form.authorName}
            onChange={(event) => updateField('authorName', event.target.value)}
            className="mt-2 h-11 w-full rounded-sm border border-border bg-background px-3 text-base font-normal text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/25"
            autoComplete="name"
            maxLength={120}
          />
          {fieldErrors.authorName && (
            <span id="comment-author-name-error" className="mt-1 block text-xs text-primary">
              {fieldErrors.authorName}
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold">
          {message('email')}
          <input
            required
            type="email"
            aria-invalid={Boolean(fieldErrors.authorEmail)}
            aria-describedby={fieldErrors.authorEmail ? 'comment-author-email-error' : undefined}
            value={form.authorEmail}
            onChange={(event) => updateField('authorEmail', event.target.value)}
            className="mt-2 h-11 w-full rounded-sm border border-border bg-background px-3 text-base font-normal text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/25"
            autoComplete="email"
            maxLength={254}
          />
          {fieldErrors.authorEmail && (
            <span id="comment-author-email-error" className="mt-1 block text-xs text-primary">
              {fieldErrors.authorEmail}
            </span>
          )}
        </label>
      </div>

      <div className="hidden" aria-hidden="true">
        <label>
          {message('company')}
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.company}
            onChange={(event) => updateField('company', event.target.value)}
          />
        </label>
      </div>

      <label className="block text-sm font-semibold">
        {message('comments')}
        <textarea
          required
          aria-invalid={Boolean(fieldErrors.content)}
          aria-describedby={fieldErrors.content ? 'comment-content-error' : undefined}
          value={form.content}
          onChange={(event) => updateField('content', event.target.value)}
          className="mt-2 min-h-36 w-full resize-y rounded-sm border border-border bg-background px-3 py-3 text-base font-normal leading-relaxed text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/25"
          maxLength={4000}
        />
        {fieldErrors.content && (
          <span id="comment-content-error" className="mt-1 block text-xs text-primary">
            {fieldErrors.content}
          </span>
        )}
      </label>

      {/* Mounted only once the visitor engages with the form (see
          commentingStarted above) so the heavy Turnstile script stays off the
          initial page load. min-height reserves the widget's space to avoid a
          layout shift when it appears. */}
      <div className="min-h-[65px]">
        {commentingStarted && TURNSTILE_SITE_KEY ? (
          <Turnstile
            ref={turnstileRef}
            siteKey={TURNSTILE_SITE_KEY}
            options={{ theme: 'light' }}
            onSuccess={setTurnstileToken}
            onError={() => setTurnstileToken('')}
            onExpire={() => setTurnstileToken('')}
          />
        ) : commentingStarted ? (
          <p className="text-sm text-primary" role="alert">
            {message('commentsUnavailable')}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={pending || !turnstileToken}
          className="inline-flex h-10 w-fit items-center rounded-sm bg-primary px-4 text-sm font-semibold uppercase tracking-normal text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? message('submitting') : message('submitComment')}
        </button>
        <p className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
          {feedback || error}
        </p>
      </div>
    </form>
  )
}
