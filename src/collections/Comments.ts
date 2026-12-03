import type { CollectionConfig, PayloadRequest } from 'payload'

import { anyone } from '../access/anyone'
import { editorAdminFieldAccess, editorsAndAdmins, hasRole } from '../access/roles'
import { legacyField } from '../fields/legacy'
import { getPostIDFromRelationship, incrementCounters } from '../lib/counters'
import { revalidatePostBySlug } from '../lib/revalidate'

// Post pages are ISR-cached, so a moderated comment won't appear until the post
// is revalidated. Resolve the comment's post slug and revalidate that page.
// Best-effort: if there's no Next request context (e.g. a CLI import) the
// revalidate helper no-ops and the hourly ISR window catches up.
async function revalidatePostComments(req: PayloadRequest, postId: number | string | null) {
  if (!postId) return
  try {
    const post = await req.payload.findByID({
      collection: 'posts',
      id: postId,
      depth: 0,
      select: { slug: true },
      req,
    })
    if (post && typeof post.slug === 'string') {
      revalidatePostBySlug(post.slug)
    }
  } catch {
    // swallow — revalidation is best-effort
  }
}

export const Comments: CollectionConfig = {
  slug: 'comments',
  admin: {
    useAsTitle: 'authorName',
    defaultColumns: ['approved', 'post', 'authorName', 'authorEmail', 'content', 'createdAt'],
    description:
      'Moderate public comments. Anonymous submissions are always held for review until approved.',
    groupBy: true,
    listSearchableFields: ['authorName', 'authorEmail', 'content'],
  },
  defaultSort: '-createdAt',
  enableQueryPresets: true,
  access: {
    // Public sees only approved comments; editors and admins see everything
    // so they can moderate the queue.
    read: ({ req: { user } }) => {
      if (hasRole(user, ['admin', 'editor'])) return true
      return { approved: { equals: true } }
    },
    // Anonymous submissions must use /api/comment-submissions, where Turnstile,
    // input normalization, and rate limiting run before this collection write.
    create: editorsAndAdmins,
    update: editorsAndAdmins,
    delete: editorsAndAdmins,
  },
  fields: [
    { name: 'authorName', type: 'text', required: true, maxLength: 120 },
    {
      name: 'authorEmail',
      type: 'email',
      required: true,
      access: {
        // Never include reader email addresses in the public REST or GraphQL API.
        read: editorAdminFieldAccess,
      },
    },
    { name: 'authorUrl', type: 'text' },
    { name: 'content', type: 'textarea', required: true, maxLength: 4000 },
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      required: true,
      index: true,
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'comments',
      admin: { description: 'Optional — set when this comment replies to another.' },
    },
    {
      name: 'approved',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'byStaff',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Set automatically on staff/site replies (shows a badge on the public site).',
      },
    },
    legacyField,
  ],
  hooks: {
    beforeChange: [
      ({ context, data, req, operation }) => {
        // Anonymous public submissions can never self-approve. The WP
        // migration runs without a session but is trusted, so honor the
        // imported approved flag when fromMigration is set.
        if (operation === 'create' && !req.user && !context?.fromMigration) {
          data.approved = false
        }
        return data
      },
    ],
    afterChange: [
      async ({ context, doc, previousDoc, req, operation }) => {
        if (context.skipHooks || context.fromMigration) return doc

        const approved = doc?.approved === true
        const wasApproved = previousDoc?.approved === true
        const postId = getPostIDFromRelationship(doc?.post)
        const previousPostId = getPostIDFromRelationship(previousDoc?.post)

        if (operation === 'create') {
          if (approved && postId) {
            await incrementCounters(req, postId, { comments: 1 })
            await revalidatePostComments(req, postId)
          }
          return doc
        }

        if (wasApproved && previousPostId && previousPostId !== postId) {
          await incrementCounters(req, previousPostId, { comments: -1 })
        }

        if (approved && postId && (!wasApproved || previousPostId !== postId)) {
          await incrementCounters(req, postId, { comments: 1 })
        }

        if (!approved && wasApproved && previousPostId) {
          await incrementCounters(req, previousPostId, { comments: -1 })
        }

        // Refresh the cached post page(s) whenever an approved comment is
        // added, removed, edited, or moved between posts.
        if (approved || wasApproved) {
          await revalidatePostComments(req, postId)
          if (previousPostId && previousPostId !== postId) {
            await revalidatePostComments(req, previousPostId)
          }
        }

        return doc
      },
    ],
    afterDelete: [
      async ({ context, doc, req }) => {
        if (context.skipHooks || context.fromMigration) return

        if (doc?.approved === true) {
          const postId = getPostIDFromRelationship(doc.post)
          if (postId) {
            await incrementCounters(req, postId, { comments: -1 })
            await revalidatePostComments(req, postId)
          }
        }
      },
    ],
  },
}
