import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { archiveHref, normalizeArchiveSort } from '@/components/archive-sort-controls'
import { decodeRouteSlug, archivePagePath, categoryPath } from '@/lib/urls'

import { CategoryArchiveView, generateMetadata as generateCategoryMetadata } from '../../page'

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
  const metadata = await generateCategoryMetadata({
    params: Promise.resolve({ slug }),
    searchParams: props.searchParams,
  })

  const basePath = categoryPath(slug)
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

export default async function CategoryArchivePage({ params, searchParams }: Props) {
  const { page, slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const query = await searchParams
  const sort = normalizeArchiveSort(query?.sort)
  const pageNumber = parsePage(page)
  const basePath = categoryPath(slug)

  if (pageNumber === 1) {
    permanentRedirect(archiveHref({ basePath, sort }))
  }

  return CategoryArchiveView({ page: pageNumber, slug, sort })
}
