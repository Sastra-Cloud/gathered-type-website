import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import { cache } from 'react'
import { GhostNewsletter } from '@/components/ghost-newsletter'

import {
  FacebookIcon,
  InstagramIcon,
  TelegramIcon,
  XIcon,
  YouTubeIcon,
} from '@/components/editorial-icons'

type FooterLink = {
  label?: null | string
  openInNewTab?: boolean | null
  url?: null | string
}

type FooterColumn = {
  links?: FooterLink[] | null
  title?: null | string
}

type FooterSettings = {
  backToTopEnabled?: boolean | null
  columns?: FooterColumn[] | null
  copyrightText?: null | string
  description?: null | string
  patreonUrl?: null | string
  prefooterDescription?: null | string
  prefooterEnabled?: boolean | null
  prefooterLinkLabel?: null | string
  prefooterLinkUrl?: null | string
  prefooterTitle?: null | string
  socialLinks?: FooterLink[] | null
}

function cleanLinks(links: FooterLink[] | null | undefined) {
  if (!Array.isArray(links)) return []

  return links.filter((link) => link.label && link.url)
}

// Platform detection from URL — keeps the CMS schema as { label, url } pairs
// while still letting the footer render brand-coloured tiles with the right
// glyph. Matching is hostname-based (parsed via URL) so short hosts like
// "x.com" and "t.me" — which sit directly after the protocol slashes — still
// resolve correctly. Tested against the canonical hosts plus a few legacy
// aliases (twitter.com, fb.com, telegram.me).
type SocialPlatform = 'facebook' | 'instagram' | 'telegram' | 'x' | 'youtube'

const SOCIAL_HOSTS: Array<{ hosts: string[]; platform: SocialPlatform }> = [
  { hosts: ['facebook.com', 'fb.com'], platform: 'facebook' },
  { hosts: ['x.com', 'twitter.com'], platform: 'x' },
  { hosts: ['instagram.com'], platform: 'instagram' },
  { hosts: ['youtube.com', 'youtu.be'], platform: 'youtube' },
  { hosts: ['t.me', 'telegram.org', 'telegram.me'], platform: 'telegram' },
]

function detectSocialPlatform(url: string | null | undefined): SocialPlatform | null {
  if (!url) return null
  let hostname: string
  try {
    hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
  for (const { hosts, platform } of SOCIAL_HOSTS) {
    if (hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))) {
      return platform
    }
  }
  return null
}

// Brand colours for the tile background. The Instagram gradient mirrors
// Meta's brand kit (warm-yellow → magenta → indigo) so the IG tile reads as
// IG at a glance instead of "purple square". Everything else uses the
// canonical single-colour fill so the row stays visually disciplined.
// Hover state is handled with a brightness filter on the Link itself
// (see SocialTile className) so a single rule darkens both solid fills and
// the Instagram gradient identically.
const SOCIAL_TILE_STYLE: Record<SocialPlatform, { background: string; label: string }> = {
  facebook: { background: '#1877F2', label: 'Facebook' },
  x: { background: '#000000', label: 'X (Twitter)' },
  instagram: {
    background: 'linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)',
    label: 'Instagram',
  },
  youtube: { background: '#FF0000', label: 'YouTube' },
  telegram: { background: '#229ED9', label: 'Telegram' },
}

const SOCIAL_TILE_ICON: Record<SocialPlatform, typeof FacebookIcon> = {
  facebook: FacebookIcon,
  x: XIcon,
  instagram: InstagramIcon,
  youtube: YouTubeIcon,
  telegram: TelegramIcon,
}

function SocialTile({ link }: { link: FooterLink }) {
  const platform = detectSocialPlatform(link.url)
  if (!platform) return null

  const style = SOCIAL_TILE_STYLE[platform]
  const Icon = SOCIAL_TILE_ICON[platform]
  const external = link.openInNewTab || /^https?:\/\//i.test(link.url || '')

  return (
    <Link
      href={link.url || '#'}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      aria-label={link.label || style.label}
      className="inline-flex size-11 items-center justify-center rounded-sm text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-[transform,box-shadow,filter] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_-8px_rgba(0,0,0,0.35)] hover:brightness-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--editorial-accent)]"
      style={{ background: style.background }}
    >
      <Icon className="size-[18px]" />
    </Link>
  )
}

function renderLink(link: FooterLink, className: string) {
  const external = link.openInNewTab || /^https?:\/\//i.test(link.url || '')

  return (
    <Link
      key={`${link.url}:${link.label}`}
      href={link.url || '#'}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className={className}
    >
      {link.label}
    </Link>
  )
}

const getFooterData = cache(async function getFooterData() {
  const payload = await getPayload({ config })

  return payload.findGlobal({ slug: 'footerSettings', depth: 0 })
    .then((settings) => settings as FooterSettings)
    .catch((): FooterSettings => ({}))
})

export async function SiteFooter() {
  const [footerSettings, brand] = await Promise.all([getFooterData(), getSiteIdentity()])
  const year = String(new Date().getFullYear())
  const description = footerSettings.description || brand.description
  const copyrightTemplate = footerSettings.copyrightText
  const copyright = (copyrightTemplate || '© {year} {siteName}')
    .replace('{year}', year).replace('{siteName}', () => brand.name)
  const columns =
    Array.isArray(footerSettings.columns) && footerSettings.columns.length > 0
      ? footerSettings.columns
      : [
          {
            title: message('browse'),
            links: [
              { label: message('home'), url: '/' },
              { label: message('search'), url: '/search/' },
              { label: message('latest'), url: '/latest/' },
            ],
          },
          {
            title: message('trending'),
            links: [
              { label: message('popular'), url: '/popular/' },
              { label: message('hot'), url: '/hot/' },
              { label: message('trending'), url: '/trending/' },
            ],
          },
        ]
  const socialTiles = cleanLinks(footerSettings.socialLinks)
  const showPrefooter =
    footerSettings.prefooterEnabled === true &&
    Boolean(
      footerSettings.prefooterTitle ||
        footerSettings.prefooterDescription ||
        (footerSettings.prefooterLinkLabel && footerSettings.prefooterLinkUrl) ||
        footerSettings.patreonUrl,
    )
  const backToTopEnabled = footerSettings.backToTopEnabled !== false

  return (
    <footer className="mt-24 border-t border-border/60 bg-[var(--editorial-footer)] font-sans">
      {brand.showNewsletter && <GhostNewsletter siteName={brand.localName} />}
      {showPrefooter && (
        <div className="border-b border-border/70 bg-background">
          <div className="editorial-shell mx-auto flex flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {footerSettings.prefooterTitle && (
                <h2 className="font-display text-2xl font-normal leading-tight text-foreground">
                  {footerSettings.prefooterTitle}
                </h2>
              )}
              {footerSettings.prefooterDescription && (
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  {footerSettings.prefooterDescription}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              {footerSettings.prefooterLinkLabel && footerSettings.prefooterLinkUrl
                ? renderLink(
                    {
                      label: footerSettings.prefooterLinkLabel,
                      url: footerSettings.prefooterLinkUrl,
                    },
                    'inline-flex h-10 items-center rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90',
                  )
                : null}
              {footerSettings.patreonUrl
                ? renderLink(
                    {
                      label: message('support', brand.localName),
                      openInNewTab: true,
                      url: footerSettings.patreonUrl,
                    },
                    'inline-flex h-10 items-center rounded-[var(--radius)] border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary',
                  )
                : null}
            </div>
          </div>
        </div>
      )}

      <div className="editorial-shell mx-auto grid gap-8 px-6 py-10 md:grid-cols-[1.2fr_2fr] xl:gap-12 xl:py-14 2xl:py-16">
        <div>
          {/* Section heading mirrors the editorial pattern used in the
              article sidebar ("កុំខកខាន" eyebrow) — solid Khmer display
              face, no decorative underline. */}
          <h2 className="font-display text-[1.55rem] font-normal leading-[1.4] text-foreground">
            {message('aboutUs')}
          </h2>
          {description && (
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
          {socialTiles.length > 0 && (
            <div className="mt-7">
              <h2 className="font-display text-[1.4rem] font-normal leading-[1.4] text-foreground">
                {message('followUs')}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {socialTiles.map((link) => (
                  <SocialTile key={`${link.url}:${link.label}`} link={link} />
                ))}
              </div>
            </div>
          )}
        </div>

        {columns.length > 0 && (
          <div
            className={
              columns.length === 1
                ? 'grid gap-6'
                : columns.length === 2
                  ? 'grid gap-6 sm:grid-cols-2'
                  : columns.length === 3
                    ? 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3'
                    : 'grid gap-6 sm:grid-cols-2 lg:grid-cols-4'
            }
          >
            {columns.map((column) => {
              const links = cleanLinks(column.links)

              return (
                <section key={column.title || links.map((link) => link.label).join(':')}>
                  {column.title && (
                    <h2 className="font-label text-sm font-semibold tracking-normal text-foreground">
                      {column.title}
                    </h2>
                  )}
                  {links.length > 0 && (
                    <ul className="mt-3 space-y-2 text-sm">
                      {links.map((link) => (
                        <li key={`${link.url}:${link.label}`}>
                          {renderLink(
                            link,
                            'text-muted-foreground transition-colors hover:text-primary',
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </div>

      <div className="border-t border-border/70">
        <div className="editorial-shell mx-auto flex flex-col gap-2 px-6 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>{copyright}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/search/" className="transition-colors hover:text-foreground">
              {message('search')}
            </Link>
            {backToTopEnabled && (
              <Link href="#top" className="transition-colors hover:text-foreground">
                {message('backToTop')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
