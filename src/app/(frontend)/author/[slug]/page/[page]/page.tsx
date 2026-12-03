import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { archiveHref, normalizeArchiveSort } from '@/components/archive-sort-controls'
import { decodeRouteSlug, archivePagePath, authorPath } from '@/lib/urls'

import { AuthorArchiveView, generateMetadata as generateAuthorMetadata } from '../../page'

type Props = {
  params: Promise<{ page: string; slug: string }>
  searchParams?: Promise<{ sort?: string }>
}

function parsePage(value: string) {
  const page = Number(value)
  if (!Number.isInteger(page) || page < 1) notFound()
  return page
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page, slug: segment } = await props.params
  const slug = decodeRouteSlug(segment)
  const pageNumber = parsePage(page)
  const metadata = await generateAuthorMetadata({
    params: Promise.resolve({ slug }),
    searchParams: props.searchParams,
  })

  const basePath = authorPath(slug)
  const canonical = archivePagePath(basePath, pageNumber)

  return {
    ...metadata,
    alternates: { canonical },
    openGraph: {
      ...metadata.openGraph,
      url: canonical,
    },
  }
}

export default async function AuthorArchivePage({ params, searchParams }: Props) {
  const { page, slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const query = await searchParams
  const sort = normalizeArchiveSort(query?.sort)
  const pageNumber = parsePage(page)
  const basePath = authorPath(slug)

  if (pageNumber === 1) {
    permanentRedirect(archiveHref({ basePath, sort }))
  }

  return AuthorArchiveView({ page: pageNumber, slug, sort })
}
