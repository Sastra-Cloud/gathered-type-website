import assert from 'node:assert/strict'
import { test } from 'node:test'

import { websiteJsonLd, blogPostingJsonLd } from '../src/lib/jsonld'
import { defaultOgImage, seoTitle } from '../src/lib/seo'
import { shareImageHash } from '../src/lib/share-image/ensure'
import { resolveSiteIdentity } from '../src/lib/site-identity'

test('the default installation uses the bundled masthead and share artwork', () => {
  const brand = resolveSiteIdentity({})
  assert.equal(brand.localName, 'Gathered Type')
  assert.equal(brand.accent, undefined)
  assert.match(defaultOgImage(brand)!.url, /\/default-social\.jpg$/)
  assert.equal(seoTitle('Stories', brand.name), 'Stories - Gathered Type')
})

test('a custom name without artwork has no inherited share image or default tagline', () => {
  const brand = resolveSiteIdentity({ siteName: '  Orchard  ', accentColor: 'invalid' })
  assert.equal(brand.description, 'Orchard')
  assert.equal(brand.localName, 'Orchard')
  assert.equal(brand.accent, undefined)
  assert.equal(defaultOgImage(brand), undefined)
  assert.equal(websiteJsonLd(brand).name, 'Orchard')
  assert.equal(seoTitle('Stories', brand.name), 'Stories - Orchard')
  assert.deepEqual(blogPostingJsonLd({}, brand).author, { '@type': 'Organization', name: 'Orchard' })
})

test('the configured upload supplies the share image and invalidates previously generated cards', () => {
  const empty = resolveSiteIdentity({ siteName: 'Orchard' })
  const site = resolveSiteIdentity({
    siteName: 'Orchard', tagline: 'Local stories', accentColor: '#246848',
    logo: { url: '/api/media/file/leaf.webp', alt: 'Orchard leaf' },
  })
  assert.equal(site.description, 'Local stories')
  assert.equal(site.accent, '#246848')
  assert.equal(defaultOgImage(site)?.alt, 'Orchard leaf')
  assert.match(defaultOgImage(site)!.url, /\/api\/media\/file\/leaf.webp$/)
  const post = { id: 1, title: 'A story' }
  assert.notEqual(shareImageHash(post, empty), shareImageHash(post, site))
})
