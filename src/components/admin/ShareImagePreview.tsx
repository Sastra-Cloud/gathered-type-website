'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useState } from 'react'

// Custom Field for `social.shareImage`. The image is generated automatically on
// publish, so instead of the default upload picker we show a live preview of the
// card (rendered on-the-fly from the current title + featured image) plus
// Regenerate and Download actions. Styling lives in (payload)/custom.scss.
export function ShareImagePreview() {
  const { id } = useDocumentInfo()
  const slug = useFormFields(([fields]) => (fields?.slug?.value as string | undefined) || '')
  const [busy, setBusy] = useState(false)
  const [cacheBust, setCacheBust] = useState('')
  const [previewError, setPreviewError] = useState(false)
  const [message, setMessage] = useState<{ text: string; tone: 'posted' | 'failed' } | null>(null)

  if (!id || !slug) {
    return (
      <div style={{ marginBottom: '1.5rem' }}>
        <div className="admin-field-heading">Share image</div>
        <p className="share-image-help">Save the post (so it has a slug) to preview its share image.</p>
      </div>
    )
  }

  const previewSrc = `/share-image/${slug}/${cacheBust ? `?v=${cacheBust}` : ''}`

  const regenerate = async () => {
    // The button is the single loading indicator — it shows "Regenerating…"
    // (disabled) for the whole window, so there's no separate pending pill. On
    // completion we refresh the preview and show one brief "Updated" pill; on
    // failure, one error pill. No overlapping states.
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch(`/share-image/${slug}/regenerate/`, { method: 'POST' })
      if (!res.ok) throw new Error(await res.text())
      // Give the background job a moment, then refresh + confirm.
      setTimeout(() => {
        setPreviewError(false)
        setCacheBust(String(Date.now()))
        setBusy(false)
        setMessage({ text: 'Updated', tone: 'posted' })
        setTimeout(() => setMessage(null), 2500)
      }, 2500)
    } catch (error) {
      setBusy(false)
      setMessage({
        text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
        tone: 'failed',
      })
    }
  }

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div className="admin-field-heading">Share image</div>
      <div className="share-image-card">
        {previewError ? (
          <p className="share-image-help" style={{ margin: 0, padding: '0.75rem' }}>
            Preview unavailable — try Regenerate.
          </p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewSrc} alt="Share image preview" onError={() => setPreviewError(true)} />
        )}
      </div>
      <div className="share-image-actions">
        <button
          type="button"
          className="btn btn--style-secondary btn--size-small share-image-regen"
          onClick={regenerate}
          disabled={busy}
        >
          {busy ? 'Regenerating…' : 'Regenerate'}
        </button>
        <a
          href={`/share-image/${slug}/?download=1`}
          className="btn btn--style-secondary btn--size-small"
          target="_blank"
          rel="noreferrer"
        >
          Download
        </a>
        {message && (
          <span className={`status-pill status-pill--${message.tone}`}>
            <span className="status-pill__dot" />
            {message.text}
          </span>
        )}
      </div>
      <p className="share-image-help">
        Auto-generated on publish (<span className="tabular">1080×1350</span>).
      </p>
    </div>
  )
}
