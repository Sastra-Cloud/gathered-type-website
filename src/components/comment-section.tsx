import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import Link from 'next/link'

import { formatDate, formatNumber } from '@/lib/utils'

import { CommentForm } from './comment-form'
import { CommentReply } from './comment-reply'

export type PublicComment = {
  authorName: string
  authorUrl?: null | string
  byStaff?: boolean
  content: string
  createdAt?: string
  id: number | string
  parent?: null | number | string | { id?: number | string }
}

type CommentNode = PublicComment & {
  children: CommentNode[]
}

type CommentSectionProps = {
  comments: PublicComment[]
  postId: string
}

// Visual indentation stops here; deeper replies still thread logically but
// render flush under their depth-2 ancestor (keeps mobile readable).
const MAX_INDENT_DEPTH = 2

function relationshipID(value: PublicComment['parent']) {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && value.id) return String(value.id)
  return ''
}

function safeUrl(value: null | string | undefined) {
  if (!value) return ''

  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return url.href
  } catch {
    return ''
  }
}

// First grapheme of the name for the avatar — Khmer- and Latin-safe.
function authorInitial(name: string) {
  for (const ch of name.trim()) return ch
  return '·'
}

function buildCommentTree(comments: PublicComment[]) {
  const nodes: CommentNode[] = comments.map((comment) => ({ ...comment, children: [] }))
  const byId = new Map(nodes.map((comment) => [String(comment.id), comment]))
  const roots: CommentNode[] = []

  for (const node of nodes) {
    const parentId = relationshipID(node.parent)
    const parent = parentId ? byId.get(parentId) : null

    if (parent) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }

  return roots
}

function CommentItem({
  comment,
  depth = 0,
  staffName,
  postId,
}: {
  comment: CommentNode
  staffName: string
  depth?: number
  postId: string
}) {
  const url = safeUrl(comment.authorUrl)
  const staff = comment.byStaff === true
  const childDepth = Math.min(depth + 1, MAX_INDENT_DEPTH)

  return (
    <li className="comment-item">
      <article className="comment-card">
        <div className={`comment-avatar${staff ? ' comment-avatar--staff' : ''}`} aria-hidden>
          {authorInitial(comment.authorName)}
        </div>
        <div className="comment-body">
          <header className="comment-head">
            {url ? (
              <Link href={url} rel="nofollow ugc" className="comment-author">
                {comment.authorName}
              </Link>
            ) : (
              <span className="comment-author">{comment.authorName}</span>
            )}
            {staff && <span className="comment-staff-badge">{staffName}</span>}
            {comment.createdAt && (
              <time className="comment-time" dateTime={comment.createdAt}>
                {formatDate(comment.createdAt)}
              </time>
            )}
          </header>
          <p className="comment-content">{comment.content}</p>
          <CommentReply
            postId={postId}
            parentId={String(comment.id)}
            replyingToName={comment.authorName}
          />
        </div>
      </article>

      {comment.children.length > 0 && (
        <ol className={depth < MAX_INDENT_DEPTH ? 'comment-children' : 'comment-children comment-children--flush'}>
          {comment.children.map((child) => (
            <CommentItem key={child.id} staffName={staffName} comment={child} depth={childDepth} postId={postId} />
          ))}
        </ol>
      )}
    </li>
  )
}

export async function CommentSection({ comments, postId }: CommentSectionProps) {
  const brand = await getSiteIdentity()
  const tree = buildCommentTree(comments)

  return (
    <section className="mt-12 border-t border-border/60 pt-8" aria-labelledby="comments-heading">
      <div className="font-sans">
        <h2 id="comments-heading" className="text-2xl font-semibold">
          {message('comments')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {message('approvedComments')} {formatNumber(comments.length, { useGrouping: true })}
        </p>
      </div>

      {tree.length > 0 ? (
        <ol className="comment-thread">
          {tree.map((comment) => (
            <CommentItem key={comment.id} staffName={brand.adminName} comment={comment} postId={postId} />
          ))}
        </ol>
      ) : (
        <p className="mt-5 font-sans text-sm text-muted-foreground">
          {message('noComments')}
        </p>
      )}

      <div className="mt-8 border-t border-border/60 pt-8">
        <h3 className="font-sans text-xl font-semibold">{message('writeComment')}</h3>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          {message('commentModeration')}
        </p>
        <CommentForm postId={postId} />
      </div>
    </section>
  )
}
