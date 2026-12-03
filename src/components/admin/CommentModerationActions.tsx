'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useEffect, useId, useRef, useState, useTransition } from 'react'

const feedback = {
  approve: {
    pending: 'Approving…',
    success: 'Comment approved.',
    failure: 'Could not approve this comment.',
  },
  unapprove: {
    pending: 'Unapproving…',
    success: 'Comment moved to pending review.',
    failure: 'Could not unapprove this comment.',
  },
  delete: {
    pending: 'Deleting…',
    success: 'Comment deleted.',
    failure: 'Could not delete this comment.',
  },
  reply: { pending: 'Posting…', success: 'Reply posted.', failure: 'Could not post your reply.' },
}

type Action = keyof typeof feedback

// Payload REST enforces collection access and runs the comment hooks.
export function CommentModerationActions({
  commentId,
  postId,
  approved,
  staffName,
  staffEmail,
}: {
  commentId: string
  postId: string
  approved: boolean
  staffName: string
  staffEmail: string
}) {
  const router = useRouter()
  const [refreshing, startRefresh] = useTransition()
  const [action, setAction] = useState<Action | null>(null)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<'reply' | 'delete' | null>(null)
  const [reply, setReply] = useState('')
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)
  const replyInput = useRef<HTMLTextAreaElement>(null)
  const replyButton = useRef<HTMLButtonElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)
  const cancelDeleteButton = useRef<HTMLButtonElement>(null)
  const busy = action !== null || refreshing

  useEffect(() => {
    if (panel === 'reply') replyInput.current?.focus()
    if (panel === 'delete') cancelDeleteButton.current?.focus()
  }, [panel])

  function closePanel() {
    const trigger = panel === 'reply' ? replyButton : deleteButton
    trigger.current?.focus()
    setPanel(null)
    setError('')
  }

  async function run(operation: Action, request: () => Promise<Response>) {
    if (busy) return
    setAction(operation)
    setError('')
    try {
      const response = await request()
      if (!response.ok) {
        const detail =
          response.status === 401 || response.status === 403
            ? 'Check that you are signed in and have permission.'
            : 'Try again.'
        setError(`${feedback[operation].failure} ${detail}`)
        return
      }

      // Restore focus only if it is still inside the row when the request finishes.
      if (root.current?.contains(document.activeElement)) {
        if (operation === 'reply') {
          replyButton.current?.focus()
        } else {
          const card = root.current.closest('li')
          const neighbor = card?.nextElementSibling ?? card?.previousElementSibling
          const target =
            neighbor?.querySelector<HTMLButtonElement>('[data-moderation-primary]') ??
            card?.closest('section')?.querySelector<HTMLElement>('h2')
          target?.focus()
        }
      }
      if (operation === 'reply') {
        setReply('')
        setPanel(null)
      }
      toast.success(feedback[operation].success)
      window.dispatchEvent(new Event('gathered-type:moderation-changed'))
      startRefresh(() => router.refresh())
    } catch {
      setError(`${feedback[operation].failure} Check your connection and try again.`)
    } finally {
      setAction(null)
    }
  }

  const approvalAction = approved ? 'unapprove' : 'approve'
  const setApproved = () =>
    run(approvalAction, () =>
      fetch(`/api/comments/${commentId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved: !approved }),
      }),
    )

  const deleteComment = () =>
    run('delete', () =>
      fetch(`/api/comments/${commentId}`, { method: 'DELETE', credentials: 'include' }),
    )

  function submitReply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = reply.trim()
    if (!content || !postId) return
    void run('reply', () =>
      fetch('/api/comments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          post: Number(postId),
          parent: Number(commentId),
          approved: true,
          byStaff: true,
          authorName: staffName,
          authorEmail: staffEmail,
        }),
      }),
    )
  }

  return (
    <div
      className="editorial-queue__actions"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && panel && !busy) {
          event.stopPropagation()
          closePanel()
        }
      }}
    >
      <div className="editorial-queue__action-row">
        <button
          type="button"
          className={
            approved
              ? 'editorial-queue__button'
              : 'editorial-queue__button editorial-queue__button--primary'
          }
          data-moderation-primary
          aria-disabled={busy}
          onClick={() => void setApproved()}
        >
          {approved ? 'Unapprove' : 'Approve'}
        </button>
        <button
          ref={replyButton}
          type="button"
          className="editorial-queue__button"
          disabled={!postId}
          aria-disabled={busy || !postId}
          aria-expanded={panel === 'reply'}
          aria-controls={panel === 'reply' ? panelId : undefined}
          onClick={() => {
            if (busy) return
            if (panel === 'reply') closePanel()
            else {
              setPanel('reply')
              setError('')
            }
          }}
        >
          Reply
        </button>
        <button
          ref={deleteButton}
          type="button"
          className="editorial-queue__button editorial-queue__button--danger editorial-queue__delete"
          aria-disabled={busy}
          aria-expanded={panel === 'delete'}
          aria-controls={panel === 'delete' ? panelId : undefined}
          onClick={() => {
            if (busy) return
            if (panel === 'delete') closePanel()
            else {
              setPanel('delete')
              setError('')
            }
          }}
        >
          Delete
        </button>
      </div>

      {panel === 'reply' ? (
        <form className="editorial-queue__panel" id={panelId} onSubmit={submitReply}>
          <label htmlFor={`${panelId}-reply`}>Reply as {staffName}</label>
          <textarea
            className="editorial-queue__reply"
            id={`${panelId}-reply`}
            ref={replyInput}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            rows={4}
            maxLength={4000}
            readOnly={busy}
            required
          />
          <div className="editorial-queue__action-row">
            <button
              type="submit"
              className="editorial-queue__button editorial-queue__button--primary"
              aria-disabled={busy || !reply.trim()}
            >
              Post reply
            </button>
            <button
              type="button"
              className="editorial-queue__button"
              aria-disabled={busy}
              onClick={() => !busy && closePanel()}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {panel === 'delete' ? (
        <div
          className="editorial-queue__panel"
          id={panelId}
          role="group"
          aria-labelledby={`${panelId}-label`}
        >
          <p id={`${panelId}-label`}>Permanently delete this comment?</p>
          <div className="editorial-queue__action-row">
            <button
              type="button"
              className="editorial-queue__button"
              ref={cancelDeleteButton}
              aria-disabled={busy}
              onClick={() => !busy && closePanel()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="editorial-queue__button editorial-queue__button--danger"
              aria-disabled={busy}
              onClick={() => void deleteComment()}
            >
              Delete comment
            </button>
          </div>
        </div>
      ) : null}

      <div className="editorial-queue__feedback" role="status">
        {action ? feedback[action].pending : ''}
      </div>
      {error ? (
        <p className="editorial-queue__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
