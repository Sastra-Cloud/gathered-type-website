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
    title: seoTitle(discoveryTitle('latest'), brand.name),
    description: discoveryDescription('latest', brand.localName),
    alternates: { canonical: '/latest/' },
    openGraph: {
      locale: siteLocale.openGraph,
      title: discoveryTitle('latest'),
      description: discoveryDescription('latest', brand.localName),
      url: '/latest/',
      siteName: brand.name,
    },
  }
}

export default async function LatestPage({ searchParams }: Props) {
  const query = await searchParams
  const page = Math.max(1, Number(query?.page || 1) || 1)

  return <DiscoveryArchive mode="latest" page={page} />
}
