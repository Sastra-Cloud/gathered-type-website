import { withPayload } from '@payloadcms/next/withPayload'

const publicDiscoveryCacheHeaders = [
  {
    key: 'Cache-Control',
    value: 'public, max-age=0, must-revalidate',
  },
  {
    key: 'Cloudflare-CDN-Cache-Control',
    value: 'public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400',
  },
]

const discoveryDocumentCacheHeaders = [
  {
    key: 'Cache-Control',
    value: 'public, max-age=300',
  },
  {
    key: 'Cloudflare-CDN-Cache-Control',
    value: 'public, max-age=3600, stale-while-revalidate=3600, stale-if-error=86400',
  },
]

const relay = process.env.NEXT_PUBLIC_DOWNLOAD_FORMS_ORIGIN

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com https://cdn.jsdelivr.net/ghost/signup-form@0.4.0/umd/signup-form.min.js",
  `connect-src 'self' https://challenges.cloudflare.com https://*.google-analytics.com https://www.google-analytics.com${relay ? ' ' + new URL(relay).origin : ''}`,
  "frame-src 'self' https://challenges.cloudflare.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
  "worker-src 'self' blob:",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicy },
  { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(), payment=()' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
    : []),
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  typescript: {
    // Only the checked build wrapper can skip Next's duplicate compiler pass.
    ignoreBuildErrors: process.env.GATHERED_TYPE_TSRS_CHECKED === '1',
  },
  reactStrictMode: true,
  poweredByHeader: false,
  // We want trailing-slash canonical URLs for the frontend, and every public
  // URL is generated *explicitly* with a trailing slash in src/lib/urls.ts
  // (withTrailingSlash) — so we keep `trailingSlash: true` for link/sitemap
  // generation. But its automatic 308 redirect (no-slash → slash) BREAKS the
  // Payload admin: the admin fetches its REST API without trailing slashes
  // (e.g. `POST /api/media?depth=0`), so every write got 308-redirected, and a
  // browser multipart *upload* can't survive that redirect — the connection
  // resets mid-upload and Cloudflare returns a 502 (no media row is ever
  // created). `skipTrailingSlashRedirect` disables only the redirect, not the
  // URL generation, so `/api/*` is served directly and uploads work. The
  // frontend is unaffected because it never emits no-slash URLs, and canonical
  // tags still point at the trailing-slash form.
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  // @napi-rs/canvas (Skia, used by the share-image generator) ships a native
  // .node binding that Turbopack/webpack can't bundle — keep it external so it's
  // require()'d at runtime, the same way Next treats sharp.
  serverExternalPackages: ['@napi-rs/canvas'],
  // Disable Next's streaming-metadata default. Async `generateMetadata` is
  // otherwise streamed into the <body> for JS-capable crawlers (Googlebot),
  // relying on React to hoist <title>/<meta>/<link rel=canonical> into <head>
  // at render time. For a freshly migrated catalogue we want title,
  // description, canonical, OG and JSON-LD in the <head> of the raw HTML for
  // every crawler (first-wave indexing, Bing, social scrapers), so we force
  // blocking (in-head) metadata for all user agents.
  htmlLimitedBots: /.*/,
  experimental: {
    cpus: 2,
    staticGenerationMaxConcurrency: 2,
    // Include metric attribution in useReportWebVitals() payloads so LCP can be
    // split into TTFB, resource delay/download, and render delay in GA4.
    webVitalsAttribution: ['LCP'],
    // Keep large editor/icon packages tree-shaken when imported by public components.
    optimizePackageImports: ['@payloadcms/richtext-lexical', 'lucide-react'],
    // Inline route CSS into <head> as <style> instead of render-blocking <link>
    // tags. Removes the ~470ms render-blocking CSS on the frontend (recommended
    // for atomic CSS like Tailwind). Production-only — has no effect in dev.
    // NOTE: this is global, so it also inlines the large @payloadcms/next/css
    // admin bundle into every /admin response. That's editors-only (not public)
    // and reversible; remove this flag if admin HTML size becomes a problem.
    inlineCss: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/category/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/tag/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/author/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/latest/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/popular/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/hot/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/trending/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/resources/:path*',
        headers: publicDiscoveryCacheHeaders,
      },
      {
        source: '/robots.txt',
        headers: discoveryDocumentCacheHeaders,
      },
      {
        source: '/sitemap.xml',
        headers: discoveryDocumentCacheHeaders,
      },
      {
        // Self-hosted Source Serif 4 woff2s in public/fonts/. Cloudflare's
        // default Browser Cache TTL otherwise pins these to 4h; emit a 1-year
        // immutable header so repeat visits skip the refetch. The filenames are
        // unhashed, so if a font is ever replaced, rename it (e.g.
        // regular.v2.woff2) and update the url() in styles.css to bust this.
        // NOTE: Cloudflare must be set to "Respect Existing Headers" (or a
        // /fonts/* cache rule) for this to reach the browser.
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
  images: {
    // Optimized /_next/image responses are cached for at least 31 days (emitted
    // max-age = max(minimumCacheTTL, upstream Cache-Control)). Lengthens browser
    // caching and Next's on-disk image cache (fewer R2 refetch + re-encode).
    // Edge caching at Cloudflare still requires a /_next/image* cache rule.
    minimumCacheTTL: 2678400, // 31 days
    // Allow q=65 (used by the post hero to shave ~10-12% off the LCP image vs
    // the default 75) alongside the default 75 that every other next/image call
    // uses. (Gain is modest because Payload already encodes uploads as webp q85,
    // so this is a second lossy pass.) Next 16 rejects any `quality` not listed.
    qualities: [65, 75],
    localPatterns: [
      {
        pathname: '/gathered-type-logo-horizontal.svg',
        search: '',
      },
      {
        pathname: '/api/media/file/**',
        search: '?prefix=media',
      },
      {
        pathname: '/api/media/file/**',
        search: '',
      },
    ],
    remotePatterns: [
      ...(process.env.STRAPI_BASE_URL ? [new URL('/**', process.env.STRAPI_BASE_URL)] : []),
      // Allow images served from R2 via the public bucket URL or a custom CDN domain.
      // Set R2_PUBLIC_URL to e.g. https://media.example.org or https://pub-xxx.r2.dev
      ...(process.env.R2_PUBLIC_URL
        ? [
            {
              protocol: 'https',
              hostname: new URL(process.env.R2_PUBLIC_URL).hostname,
            },
          ]
        : []),
    ],
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
