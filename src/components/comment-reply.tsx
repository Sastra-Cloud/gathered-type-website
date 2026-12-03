'use client'

import { message } from '@/i18n'

import { useState } from 'react'

import { CommentForm } from './comment-form'

// Per-comment Reply affordance. Keeps the thread itself server-rendered — only
// this toggle + the revealed reply form are client. The reply is created
// `approved: false`, so it goes through moderation before appearing (matching
// top-level comments); the form shows the "awaiting review" message in place.
export function CommentReply({
  postId,
  parentId,
  replyingToName,
}: {
  postId: string
  parentId: string
  replyingToName: string
}) {
  const [open, setOpen] = useState(false)

  if (open) {
    return (
      <CommentForm
        postId={postId}
        parent={parentId}
        replyingToName={replyingToName}
        variant="reply"
        onCancel={() => setOpen(false)}
      />
    )
  }

  return (
    <button type="button" onClick={() => setOpen(true)} className="comment-reply-btn">
      <span aria-hidden="true">↩</span> {message('reply')}
    </button>
  )
}
