'use client'

import { contentLocale } from '@/i18n/locale'
import { contentSlug } from '@/lib/content-slug'

import { useField, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'

const DEBOUNCE_MS = 1200
const KHMER_RE = /[\u1780-\u17ff]/

type SlugResponse = {
  error?: string
  slug?: string
}

function normalizeTitle(value: unknown) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

async function requestSlug(title: string, signal: AbortSignal) {
  const res = await fetch('/api/admin-ai/slug', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title }),
    signal,
  })

  const data = (await res.json().catch(() => ({}))) as SlugResponse
  if (!res.ok) throw new Error(data.error || String(res.status))

  return data.slug || ''
}

export function AITranslatedSlugField({
  sourceField = 'title',
}: {
  sourceField?: 'title' | 'name'
}) {
  const id = useId()
  const { value, setValue, showError, errorMessage } = useField<string>({ path: 'slug' })
  const title = useFormFields(([fields]) => normalizeTitle(fields[sourceField]?.value))
  const [status, setStatus] = useState<
    'idle' | 'waiting' | 'generating' | 'ready' | 'manual' | 'error'
  >('idle')
  const [manualInput, setManualInput] = useState<string | null>(null)
  const isEditing = manualInput !== null
  const [message, setMessage] = useState('')
  const cacheRef = useRef(new Map<string, string>())
  const inputRef = useRef<HTMLInputElement>(null)
  const lastGeneratedRef = useRef('')
  const slugRef = useRef('')
  const titleRef = useRef('')

  const slug = typeof value === 'string' ? value : ''
  const hasKhmer = useMemo(() => contentLocale.language === 'km' && KHMER_RE.test(title), [title])
  const modeLabel = isEditing ? 'Manual edit' : status === 'manual' ? 'Manual' : 'Automatic'

  useEffect(() => {
    slugRef.current = slug
  }, [slug])

  useEffect(() => {
    titleRef.current = title
  }, [title])

  useEffect(() => {
    if (isEditing) {
      setStatus('manual')
      setMessage(
        `Use ${contentLocale.language === 'km' ? 'English words' : 'letters and numbers'} separated by hyphens. Clear the field to use the ${sourceField} again.`,
      )
      return
    }

    if (!title) {
      setStatus('idle')
      setMessage(`The site makes a web address from the ${sourceField}.`)
      return
    }

    const currentSlug = slugRef.current
    const ownedByAuto = !currentSlug || currentSlug === lastGeneratedRef.current

    if (!ownedByAuto) {
      setStatus('manual')
      setMessage('Choose Edit to change this web address.')
      return
    }

    const localSlug = contentSlug(title)
    if (localSlug && !hasKhmer) {
      if (currentSlug !== localSlug) {
        lastGeneratedRef.current = localSlug
        setValue(localSlug)
      }
      setStatus('ready')
      setMessage(`Web address made from the ${sourceField}.`)
      return
    }

    if (!hasKhmer) {
      setStatus('idle')
      setMessage(`The site makes a web address from the ${sourceField}.`)
      return
    }

    const cached = cacheRef.current.get(title)
    if (cached) {
      if (currentSlug !== cached) {
        lastGeneratedRef.current = cached
        setValue(cached)
      }
      setStatus('ready')
      setMessage(`English web address made from the Khmer ${sourceField}.`)
      return
    }

    setStatus('waiting')
    setMessage('The site will make the address when you stop typing.')

    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      setStatus('generating')
      setMessage(`Making an English address from the Khmer ${sourceField}.`)

      requestSlug(title, controller.signal)
        .then((generatedSlug) => {
          if (!generatedSlug) throw new Error('empty_slug')
          cacheRef.current.set(title, generatedSlug)

          const latestSlug = slugRef.current
          if (
            titleRef.current === title &&
            (!latestSlug || latestSlug === lastGeneratedRef.current)
          ) {
            lastGeneratedRef.current = generatedSlug
            setValue(generatedSlug)
            setStatus('ready')
            setMessage(`English web address made from the Khmer ${sourceField}.`)
          }
        })
        .catch((error) => {
          if (controller.signal.aborted) return
          setStatus('error')
          setMessage(
            error instanceof Error && error.message === 'rate_limited'
              ? 'Please wait a minute and try again.'
              : 'Could not make a web address. Click Edit to enter one in English.',
          )
        })
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [hasKhmer, isEditing, setValue, slug, sourceField, title])

  const regenerate = () => {
    setManualInput(null)
    lastGeneratedRef.current = slugRef.current
    setValue('')
    cacheRef.current.delete(title)
  }

  const startEditing = () => {
    setManualInput(slug)
    window.requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
  }

  const stopEditing = () => {
    setManualInput(null)
  }

  return (
    <div className="ai-slug-field">
      <div className="ai-slug-field__label-row">
        <label className="field-label" htmlFor={id}>
          Web address <span className="required">*</span>
        </label>
        <span className="ai-slug-field__mode">{modeLabel}</span>
      </div>
      <input
        id={id}
        ref={inputRef}
        name="editorial-post-slug"
        type="text"
        className="ai-slug-field__input"
        value={manualInput ?? slug}
        placeholder="my-post-title"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        data-1p-ignore="true"
        data-bwignore="true"
        data-form-type="other"
        data-lpignore="true"
        data-op-ignore="true"
        inputMode="url"
        readOnly={!isEditing}
        aria-readonly={!isEditing}
        aria-invalid={showError || undefined}
        aria-describedby={showError ? `${id}-description ${id}-error` : `${id}-description`}
        spellCheck={false}
        onKeyDown={(event) => {
          if (isEditing && event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            stopEditing()
          }
        }}
        onChange={(event) => {
          if (!isEditing) return
          const input = event.target.value
          const normalized = contentSlug(input)
          setManualInput(input)
          if (normalized !== slug) {
            lastGeneratedRef.current = ''
            setValue(normalized)
          }
        }}
      />
      {showError && (
        <p className="ai-slug-field__error" role="alert" id={`${id}-error`}>
          {errorMessage === 'Value must be unique'
            ? 'This web address is already used. Click Edit to change it.'
            : errorMessage || 'Check the web address before you publish.'}
        </p>
      )}
      <div className="ai-slug-field__footer">
        <p className="field-description" id={`${id}-description`}>
          {message}
        </p>
        <div className="ai-slug-field__actions">
          <button
            className="ai-slug-field__button"
            type="button"
            onClick={isEditing ? stopEditing : startEditing}
          >
            {isEditing ? 'Done' : 'Edit'}
          </button>
          {hasKhmer && !isEditing ? (
            <button
              className="ai-slug-field__button"
              type="button"
              onClick={regenerate}
              disabled={!title || status === 'generating' || status === 'waiting'}
            >
              {status === 'generating'
                ? 'Generating…'
                : status === 'error'
                  ? 'Try again'
                  : 'Regenerate'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
