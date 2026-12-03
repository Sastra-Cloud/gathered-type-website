import * as facebook from './facebook'
import * as instagram from './instagram'
import * as twitter from './twitter'
import type { PlatformKey, PlatformOutcome, PublishInput, SocialLogger } from './types'

export type { PlatformKey, PlatformOutcome, PublishInput, SocialResults, StoredResult } from './types'
export { PLATFORM_KEYS } from './types'
export { buildCaption, linkUrl } from './caption'

type Platform = {
  label: string
  // The per-post toggle field name under the `social` group.
  toggleField: 'facebookEnabled' | 'twitterEnabled' | 'instagramEnabled'
  publish: (input: PublishInput, logger?: SocialLogger) => Promise<PlatformOutcome>
}

export const PLATFORMS: Record<PlatformKey, Platform> = {
  facebook: { label: 'Facebook', toggleField: 'facebookEnabled', publish: facebook.publish },
  twitter: { label: 'X (Twitter)', toggleField: 'twitterEnabled', publish: twitter.publish },
  instagram: { label: 'Instagram', toggleField: 'instagramEnabled', publish: instagram.publish },
}
