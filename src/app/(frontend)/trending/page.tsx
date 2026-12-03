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
    title: seoTitle(discoveryTitle('trending'), brand.name),
    description: discoveryDescription('trending', brand.localName),
    alternates: { canonical: '/trending/' },
    openGraph: {
      locale: siteLocale.openGraph,
      title: discoveryTitle('trending'),
      description: discoveryDescription('trending', brand.localName),
      url: '/trending/',
      siteName: brand.name,
    },
  }
}

export default async function TrendingPage({ searchParams }: Props) {
  const query = await searchParams
  const page = Math.max(1, Number(query?.page || 1) || 1)

  return <DiscoveryArchive mode="trending" page={page} />
}
