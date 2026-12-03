import { permanentRedirect } from 'next/navigation'

import { decodeRouteSlug, pagePath } from '@/lib/urls'

type Props = {
  params: Promise<{ slug: string }>
}

export default async function LegacyPageRoute({ params }: Props) {
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  permanentRedirect(pagePath(slug))
}
