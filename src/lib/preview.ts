import { pagePath, postPath } from './urls'

type PreviewDoc = {
  slug?: null | string
}

export function previewSecret() {
  return process.env.PREVIEW_SECRET || process.env.PAYLOAD_SECRET || ''
}

export function previewPath(doc: PreviewDoc, collection: 'pages' | 'posts') {
  if (!doc.slug) return null

  const path = collection === 'posts' ? postPath(doc.slug) : pagePath(doc.slug)
  const params = new URLSearchParams({
    collection,
    path,
    previewSecret: previewSecret(),
    slug: doc.slug,
  })

  return `/preview/?${params.toString()}`
}
