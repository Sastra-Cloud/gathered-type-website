import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { archiveHref, normalizeArchiveSort } from '@/components/archive-sort-controls'
import { decodeRouteSlug, archivePagePath, tagPath } from '@/lib/urls'

import { TagArchiveView, generateMetadata as generateTagMetadata } from '../../page'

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
  const metadata = await generateTagMetadata({
    params: Promise.resolve({ slug }),
    searchParams: props.searchParams,
  })

  const basePath = tagPath(slug)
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

export default async function TagArchivePage({ params, searchParams }: Props) {
  const { page, slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const query = await searchParams
  const sort = normalizeArchiveSort(query?.sort)
  const pageNumber = parsePage(page)
  const basePath = tagPath(slug)

  if (pageNumber === 1) {
    permanentRedirect(archiveHref({ basePath, sort }))
  }

  return TagArchiveView({ page: pageNumber, slug, sort })
}
