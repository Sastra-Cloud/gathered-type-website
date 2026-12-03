'use client'

import { useDocumentInfo, useField, useForm } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

type SeoGeoResponse = {
  description?: unknown
  error?: string
  geoDescription?: unknown
  message?: string
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function decodeJsonString(value: string) {
  try {
    return JSON.parse(`"${value}"`) as string
  } catch {
    return value
  }
}

function parseGeneratedObject(value: string): Record<string, unknown> | null {
  const trimmed = value.trim()
  if (!trimmed.includes('{')) return null

  const candidates = [trimmed]
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')

  if (start >= 0 && end > start) {
    candidates.push(trimmed.slice(start, end + 1))
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      // Try the next candidate.
    }
  }

  return null
}

function findJsonStringValue(source: string, key: 'description' | 'geoDescription') {
  const pattern = new RegExp(`"${key}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`)
  const match = source.match(pattern)

  return match ? decodeJsonString(match[1]) : ''
}

function extractGeneratedFields(
  value: unknown,
  depth = 0,
): { description?: string; geoDescription?: string } {
  if (depth > 4 || value == null) return {}

  if (typeof value === 'string') {
    const parsed = parseGeneratedObject(value)

    if (parsed) {
      return extractGeneratedFields(parsed, depth + 1)
    }

    return {
      description: findJsonStringValue(value, 'description') || undefined,
      geoDescription: findJsonStringValue(value, 'geoDescription') || undefined,
    }
  }

  if (typeof value !== 'object' || Array.isArray(value)) return {}

  const record = value as Record<string, unknown>
  const fields: { description?: string; geoDescription?: string } = {}

  if (typeof record.description === 'string') {
    fields.description = record.description.trim()
  }

  if (typeof record.geoDescription === 'string') {
    fields.geoDescription = record.geoDescription.trim()
  }

  if (fields.description || fields.geoDescription) return fields

  for (const nestedValue of Object.values(record)) {
    const nestedFields = extractGeneratedFields(nestedValue, depth + 1)
    if (nestedFields.description || nestedFields.geoDescription) return nestedFields
  }

  return {}
}

function charCount(value: string) {
  return Array.from(value).length
}

function descriptionState(count: number) {
  if (count === 0) return { label: 'Missing', tone: 'missing' }
  if (count < 100) return { label: `${100 - count} to go`, tone: 'short' }
  if (count <= 150) return { label: 'Good length', tone: 'ready' }
  return { label: `${count - 150} over`, tone: 'long' }
}

function geoState(count: number) {
  if (count === 0) return { label: 'Missing', tone: 'missing' }
  if (count < 320) return { label: `${320 - count} to go`, tone: 'short' }
  if (count <= 650) return { label: 'Good length', tone: 'ready' }
  return { label: `${count - 650} over`, tone: 'long' }
}

async function requestSeoGeo(doc: unknown) {
  const res = await fetch('/api/admin-ai/seo-geo', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ doc }),
  })

  const data = (await res.json().catch(() => ({}))) as SeoGeoResponse
  if (!res.ok) throw new Error(data.message || data.error || String(res.status))

  return {
    description: stringValue(data.description),
    geoDescription: stringValue(data.geoDescription),
  }
}

export function SeoGeoGenerator() {
  const { collectionSlug } = useDocumentInfo()

  if (collectionSlug !== 'posts') return null

  return <SeoGeoGeneratorInner />
}

function SeoGeoGeneratorInner() {
  const { getData } = useForm()
  const { value: geoValue, setValue: setGeoDescription } = useField<string>({
    path: 'geoDescription',
  })
  const { value: metaValue, setValue: setMetaDescription } = useField<string>({
    path: 'meta.description',
  })
  const [status, setStatus] = useState<'idle' | 'generating' | 'ready' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const metaDescription = stringValue(metaValue)
  const geoDescription = stringValue(geoValue)
  const metaCount = charCount(metaDescription)
  const geoCount = charCount(geoDescription)
  const metaStatus = descriptionState(metaCount)
  const geoStatus = geoState(geoCount)
  const isGenerating = status === 'generating'

  useEffect(() => {
    const metaFields = extractGeneratedFields(metaDescription)
    const geoFields = extractGeneratedFields(geoDescription)
    const nextDescription = metaFields.description || geoFields.description
    const nextGeoDescription = geoFields.geoDescription || metaFields.geoDescription
    let cleaned = false

    if (nextDescription && nextDescription !== metaDescription) {
      setMetaDescription(nextDescription)
      cleaned = true
    }

    if (nextGeoDescription && nextGeoDescription !== geoDescription) {
      setGeoDescription(nextGeoDescription)
      cleaned = true
    }

    if (cleaned) {
      setStatus('idle')
      setMessage('The search text and summary are ready to review.')
    }
  }, [geoDescription, metaDescription, setGeoDescription, setMetaDescription])

  const generate = async () => {
    setStatus('generating')
    setMessage('Reading the article body and writing Khmer search text text.')

    try {
      const result = await requestSeoGeo(getData())

      if (result.description) {
        setMetaDescription(result.description)
      }

      if (result.geoDescription) {
        setGeoDescription(result.geoDescription)
      }

      setStatus('ready')
      setMessage('Text added. Read it before you publish.')
    } catch (error) {
      setStatus('error')
      setMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Could not write the search text.',
      )
    }
  }

  const markEdited = (text: string) => {
    setStatus('idle')
    setMessage(text)
  }

  return (
    <div className={`seo-geo-generator seo-geo-generator--${status}`}>
      <div className="seo-geo-generator__header">
        <div>
          <p className="seo-geo-generator__eyebrow">Khmer search text</p>
          <p className="field-description">
            Write both fields yourself or use the article to fill them in.
          </p>
        </div>
        <button
          className="seo-geo-generator__button"
          type="button"
          onClick={() => {
            void generate()
          }}
          disabled={isGenerating}
        >
          {isGenerating ? (
            <>
              <span className="seo-geo-generator__spinner" aria-hidden="true" />
              Generating...
            </>
          ) : (
            'Use article text'
          )}
        </button>
      </div>

      {message ? (
        <p className="seo-geo-generator__status" aria-live="polite">
          {message}
        </p>
      ) : null}

      <div className="seo-geo-generator__fields">
        <div className="seo-geo-generator__field">
          <div className="seo-geo-generator__label-row">
            <label className="field-label" htmlFor="seo-meta-description">
              Search description
            </label>
            <span className={`seo-geo-generator__count seo-geo-generator__count--${metaStatus.tone}`}>
              {metaCount}/100-150 · {metaStatus.label}
            </span>
          </div>
          <textarea
            id="seo-meta-description"
            className="seo-geo-generator__textarea"
            value={metaDescription}
            rows={3}
            placeholder="Write a short description in Khmer"
            onChange={(event) => {
              setMetaDescription(event.target.value)
              markEdited('Search description edited manually.')
            }}
          />
          <p className="field-description seo-geo-generator__help">
            This short text can appear in search results and when someone shares the post.
          </p>
        </div>

        <div className="seo-geo-generator__field">
          <div className="seo-geo-generator__label-row">
            <label className="field-label" htmlFor="seo-geo-summary">
              AI answer summary
            </label>
            <span className={`seo-geo-generator__count seo-geo-generator__count--${geoStatus.tone}`}>
              {geoCount}/320-650 · {geoStatus.label}
            </span>
          </div>
          <textarea
            id="seo-geo-summary"
            className="seo-geo-generator__textarea"
            value={geoDescription}
            rows={5}
            placeholder="Write a short summary in Khmer"
            onChange={(event) => {
              setGeoDescription(event.target.value)
              markEdited('AI answer summary edited manually.')
            }}
          />
          <p className="field-description seo-geo-generator__help">
            Search and AI tools can use this summary. Aim for three short sentences.
          </p>
        </div>
      </div>
    </div>
  )
}
