import type { ReactNode } from 'react'

import { newPostEditorHashes } from '@/lib/new-post-editor'

export function NewPostLink({
  guided,
  className,
  children,
}: {
  guided: boolean
  className?: string
  children: ReactNode
}) {
  const modeHash = guided ? newPostEditorHashes.guided : newPostEditorHashes.regular

  // Opening this URL creates a draft. A native link avoids speculative Next prefetching
  // and carries the fragment through Payload's redirect to the new document.
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className={className} href={`/admin/collections/posts/create/${modeHash}`}>
      {children}
    </a>
  )
}
