import { siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'

import {
  DiscoveryArchive,
  discoveryDescription,
  discoveryTitle,
} from '@/components/discovery-archive'
import { seoTitle } from '@/lib/seo'

type Props = {
  searchParams?: Promise<{ page?: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  return {
    title: seoTitle(discoveryTitle('popular'), brand.name),
    description: discoveryDescription('popular', brand.localName),
    alternates: { canonical: '/popular/' },
    openGraph: {
      locale: siteLocale.openGraph,
      title: discoveryTitle('popular'),
      description: discoveryDescription('popular', brand.localName),
      url: '/popular/',
      siteName: brand.name,
    },
  }
}

export default async function PopularPage({ searchParams }: Props) {
  const query = await searchParams
  const page = Math.max(1, Number(query?.page || 1) || 1)

  return <DiscoveryArchive mode="popular" page={page} />
}
