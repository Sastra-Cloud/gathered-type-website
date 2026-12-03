'use client'

import { message } from '@/i18n'

import { ArrowUpRight, Download } from 'lucide-react'

import { useDownloadGate } from './download-gate'

type BookActionsProps = {
  documentId: string
  ebookUrl?: null | string
  purchaseUrl?: null | string
  title: string
}

function postBookEvent(event: 'book-open' | 'download', documentId: string) {
  const body = JSON.stringify({ documentId })
  void fetch(`/api/books/track/${event}/`, {
    body,
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    method: 'POST',
  })
}

export function BookActions({ documentId, ebookUrl, purchaseUrl, title }: BookActionsProps) {
  const gate = useDownloadGate()

  if (!ebookUrl && !purchaseUrl) return null

  const downloadPdf = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    gate(() => {
      postBookEvent('book-open', documentId)
      // A fresh link, so the signup's callback can start the same download the button would have.
      const link = document.createElement('a')
      link.href = ebookUrl ?? ''
      link.download = `${title}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
    })
  }

  return (
    <div className="mt-8 flex flex-wrap items-stretch gap-3">
      {ebookUrl ? (
        <a
          href={ebookUrl}
          download={`${title}.pdf`}
          onClick={downloadPdf}
          className="group inline-flex items-center gap-3 bg-primary px-5 py-3.5 text-primary-foreground transition-colors hover:bg-[var(--editorial-accent-dark)]"
        >
          <Download aria-hidden size={18} className="shrink-0" />
          <span className="flex flex-col items-start leading-tight">
            <span className="font-display text-[1.1rem] font-normal">{message('downloadPdf')}</span>
            <span className="mt-0.5 font-label text-[0.78rem] text-primary-foreground/85">
              {message('readDocuments')}
            </span>
          </span>
        </a>
      ) : null}
      {purchaseUrl ? (
        <a
          href={purchaseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex items-center gap-3 border border-foreground/20 px-5 py-3.5 text-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <ArrowUpRight
            aria-hidden
            size={18}
            className="shrink-0 transition-transform group-hover:-translate-y-px group-hover:translate-x-px"
          />
          <span className="flex flex-col items-start leading-tight">
            <span className="font-display text-[1.1rem] font-normal">{message('buyBook')}</span>
            <span className="mt-0.5 font-label text-[0.78rem] text-muted-foreground/80">
              {message('externalStore')}
            </span>
          </span>
        </a>
      ) : null}
    </div>
  )
}
