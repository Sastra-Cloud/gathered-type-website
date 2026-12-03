import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import { resolveSiteIdentity } from './site-identity'

export const getSiteIdentity = cache(async () => {
  const payload = await getPayload({ config })
  const brand = resolveSiteIdentity(await payload.findGlobal({ slug: 'siteSettings', depth: 1 }))
  return {
    ...brand,
    showNewsletter: Boolean(process.env.GHOST_MEMBERS_HOST && process.env.GHOST_MEMBERS_ORIGIN_IP && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY),
  }
})
