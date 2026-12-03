'use client'

import { message } from '@/i18n'

import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { ArticleDownloadSummary } from '@/lib/article-downloads'
import { formatNumber } from '@/lib/utils'

export function ArticleDownloads({
  postId,
  downloads,
}: {
  postId: number
  downloads: ArticleDownloadSummary[]
}) {
  const endpoint = `/api/article-downloads/${postId}`
  const [currentDownloads, setCurrentDownloads] = useState<ArticleDownloadSummary[] | null>(null)
  const refreshAfterSubmit = useRef<() => void>(() => {})

  useEffect(() => {
    let controller: AbortController | undefined
    let timer: number | undefined
    async function refresh() {
      controller?.abort()
      controller = new AbortController()
      try {
        const response = await fetch(endpoint, { signal: controller.signal })
        if (!response.ok) return
        setCurrentDownloads(await response.json())
      } catch {
        // Keep the last rendered count if the refresh fails.
      }
    }

    refreshAfterSubmit.current = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, 1500)
    }
    void refresh()
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      window.clearTimeout(timer)
      controller?.abort()
    }
  }, [endpoint])

  const items = currentDownloads ?? downloads
  if (items.length === 0) return null

  return (
    <section aria-label={message('articleDownloads')} className="mt-8 grid gap-3 font-sans">
      {items.map(({ id, label, total }) => (
        <form
          key={id}
          action={`${endpoint}?file=${id}`}
          method="post"
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
          onSubmit={() => refreshAfterSubmit.current()}
        >
          <button
            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-start text-sm font-medium leading-relaxed text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            type="submit"
          >
            <Download aria-hidden="true" size={18} className="shrink-0" />
            <span>{message('download')} {label}</span>
          </button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {message('downloaded')} {formatNumber(total, { useGrouping: true })} {message('times')}
          </span>
        </form>
      ))}
    </section>
  )
}
