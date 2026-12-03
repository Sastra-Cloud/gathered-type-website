'use client'

import { message, siteLocale, withSiteName } from '@/i18n'

import { useSignupVerification } from "@/components/signup-verification"
import { Download, Loader2, X } from 'lucide-react'
import { createContext, useCallback, useContext, useId, useRef, useState } from 'react'

import { downloadCampaign, formsOrigin } from '@/lib/deployment'
import { CampaignError, hasProof, signup, type SignupFields } from '@/lib/download-campaign'

const copy = {
  title: message('downloadBook'),
  intro: message('bookGateIntro'),
  email: message('email'),
  phone: message('phone'),
  name: message('name'),
  organization: message('organizationOptional'),
  emailOptIn: message('bookEmailOptIn'),
  phoneOptIn: message('bookSmsOptIn'),
  privacy: message('privacy'),
  submit: message('download'),
  close: message('close'),
  gate: message('bookGateRequired'),
  nameRequired: message('bookGateNameRequired'),
  invalid: message('bookGateInvalid'),
  wait: (seconds: number) => message('bookGateWait', seconds),
  retry: message('bookGateRetry'),
  consent: message('bookGateRefresh'),
}

// Updates are ticked by default; visitors untick to opt out. An opt-in only goes with a contact
// it applies to, because the service rejects an email opt-in without an email (and the same for phone).
const EMPTY: SignupFields = {
  name: '',
  email: '',
  phone: '',
  organization: '',
  emailOptIn: true,
  phoneOptIn: true,
  website: '',
}

type Gate = (onUnlocked: () => void) => void
const GateContext = createContext<Gate | null>(null)
const gateEnabled = Boolean(formsOrigin && downloadCampaign && process.env.NEXT_PUBLIC_DOWNLOAD_CONSENT_VERSION)

function errorMessage(error: unknown) {
  if (!(error instanceof CampaignError)) return copy.retry
  if (error.code === 'name_required') return copy.nameRequired
  if (error.code === 'consent_version') return copy.consent
  if (error.status === 429) return copy.wait(error.retryAfter ?? 60)
  if (error.status === 400) return copy.invalid
  return copy.retry
}

const inputClass =
  'min-h-12 w-full min-w-0 rounded-none border border-foreground/20 bg-background px-4 py-2.5 font-sans text-base leading-relaxed text-foreground outline-offset-2 placeholder:text-muted-foreground focus:border-[var(--editorial-accent)] focus:outline-2 focus:outline-[var(--editorial-accent)]'

/**
 * Asks for the configured signup before a book download. Once this browser has signed up
 * (for a year), downloads go straight through and the site's own download counts carry on.
 */
export function DownloadGateProvider({ children, siteName }: { children: React.ReactNode; siteName: string }) {
  const privacyUrl = process.env.NEXT_PUBLIC_DOWNLOAD_PRIVACY_URL
  const fineprint = process.env.NEXT_PUBLIC_DOWNLOAD_CONSENT_NOTE || ''
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<(() => void) | null>(null)
  // One ID per distinct submission, so a retry of the same details is not a second signup.
  const request = useRef<{ body: string; id: string } | null>(null)
  const [fields, setFields] = useState<SignupFields>(EMPTY)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const titleId = useId()

  const gate = useCallback<Gate>((onUnlocked) => {
    if (!gateEnabled || hasProof()) return onUnlocked()
    pending.current = onUnlocked
    setError('')
    dialog.current?.showModal()
  }, [])

  const close = () => dialog.current?.close()

  const human = useSignupVerification()

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (sending) return
    const email = fields.email.trim()
    const phone = fields.phone.trim()
    const values: SignupFields = {
      ...fields,
      name: fields.name.trim(),
      email,
      phone,
      organization: fields.organization.trim(),
      emailOptIn: fields.emailOptIn && Boolean(email),
      phoneOptIn: fields.phoneOptIn && Boolean(phone),
    }
    if (!email && !phone) return setError(copy.gate)
    if (!email && !values.name) return setError(copy.nameRequired)
    const body = JSON.stringify(values)
    if (request.current?.body !== body) request.current = { body, id: crypto.randomUUID() }
    setSending(true)
    setError('')
    try {
      const result = await signup(values, siteLocale.language === 'km' ? 'km' : 'en', request.current.id, human.verify)
      if (!result.proof) throw new CampaignError(403, 'proof')
      close()
      const next = pending.current
      pending.current = null
      next?.()
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setSending(false)
    }
  }

  const set = (key: keyof SignupFields) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setFields((current) => ({
      ...current,
      [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }))

  if (!gateEnabled) return <GateContext.Provider value={gate}>{children}</GateContext.Provider>

  return (
    <GateContext.Provider value={gate}>
      {children}
      <dialog
        ref={dialog}
        onClose={human.cancel}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md bg-background p-0 text-foreground backdrop:bg-black/60"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-3 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2
              id={titleId}
              className="m-0 p-0 font-display text-2xl font-normal leading-relaxed before:hidden"
            >
              {copy.title}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label={copy.close}
              className="-mr-2 p-2 text-muted-foreground hover:text-foreground"
            >
              <X aria-hidden size={18} />
            </button>
          </div>
          <p className="m-0 font-sans text-sm leading-relaxed text-muted-foreground">
            {copy.intro}
          </p>
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={191}
            placeholder={copy.email}
            aria-label={copy.email}
            value={fields.email}
            onChange={set('email')}
            className={inputClass}
          />
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={64}
            placeholder={copy.phone}
            aria-label={copy.phone}
            value={fields.phone}
            onChange={set('phone')}
            className={inputClass}
          />
          <input
            name="name"
            autoComplete="name"
            maxLength={191}
            placeholder={copy.name}
            aria-label={copy.name}
            value={fields.name}
            onChange={set('name')}
            className={inputClass}
          />
          <input
            name="organization"
            autoComplete="organization"
            maxLength={191}
            placeholder={copy.organization}
            aria-label={copy.organization}
            value={fields.organization}
            onChange={set('organization')}
            className={inputClass}
          />
          <label className="flex items-start gap-2.5 font-sans text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={fields.emailOptIn}
              onChange={set('emailOptIn')}
              className="mt-1 size-4 shrink-0 accent-[var(--editorial-accent)]"
            />
            <span>{withSiteName(copy.emailOptIn, siteName)}</span>
          </label>
          <label className="flex items-start gap-2.5 font-sans text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={fields.phoneOptIn}
              onChange={set('phoneOptIn')}
              className="mt-1 size-4 shrink-0 accent-[var(--editorial-accent)]"
            />
            <span>{withSiteName(copy.phoneOptIn, siteName)}</span>
          </label>
          <input
            name="website"
            type="text"
            hidden
            tabIndex={-1}
            autoComplete="off"
            value={fields.website}
            onChange={set('website')}
          />
          {error ? (
            <p
              role="alert"
              className="m-0 font-sans text-sm leading-relaxed text-[var(--editorial-accent-dark)]"
            >
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={sending}
            className="inline-flex min-h-12 items-center justify-center gap-2 bg-[var(--editorial-accent)] px-6 py-2.5 font-display text-xl font-normal text-white transition-colors hover:bg-[var(--editorial-accent-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-accent)] disabled:cursor-wait disabled:opacity-70"
          >
            {sending ? (
              <Loader2 aria-hidden size={18} className="animate-spin" />
            ) : (
              <Download aria-hidden size={18} />
            )}
            {copy.submit}
          </button>
          <p className="m-0 font-sans text-xs leading-relaxed text-muted-foreground">
            {fineprint}{' '}
            {privacyUrl && <a
              href={privacyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {copy.privacy}
            </a>}
          </p>
          {human.widget}
        </form>
      </dialog>
    </GateContext.Provider>
  )
}

/** Runs `onUnlocked` now if this browser has signed up, otherwise after the signup. */
export function useDownloadGate(): Gate {
  return useContext(GateContext) ?? ((onUnlocked) => onUnlocked())
}
