import NextImage, { type ImageProps } from 'next/image'

// Drop-in replacement for `next/image` that bypasses Next.js's image
// optimizer when the src URL contains URL-encoded characters in its path.
// Required because some R2 object keys carry literal `%` characters (the
// DigitalOcean origin URL-encoded Khmer filenames before Spaces uploaded
// them, and we kept those keys verbatim during the migration). Next.js's
// `_next/image` handler decodes one layer of the `?url=` parameter, which
// then resolves to a 404 path on R2; serving the URL directly avoids the
// double-decoding entirely. Cloudflare's CDN handles caching for us, so we
// don't lose much by skipping the optimizer for these assets.
export function CdnImage(props: ImageProps) {
  const src = typeof props.src === 'string' ? props.src : ''
  const needsBypass = /%[0-9A-Fa-f]{2}/.test(src)
  return <NextImage {...props} unoptimized={needsBypass || props.unoptimized} />
}
