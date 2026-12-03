export function resolveLocale(input: string | undefined) {
  const configured = input?.trim() || 'en'
  const [tag] = Intl.getCanonicalLocales(configured)
  const locale = new Intl.Locale(tag)
  const regional = locale.maximize()
  const script = regional.script ?? ''
  const direction =
    /^(Adlm|Arab|Hebr|Mand|Mani|Mend|Narb|Nbat|Nkoo|Palm|Phli|Phlp|Phnx|Prti|Rohg|Samr|Sarb|Sogd|Sogo|Syrc|Thaa|Yezi)$/.test(
      script,
    )
      ? 'rtl'
      : 'ltr'

  return {
    tag,
    language: locale.language,
    direction,
    openGraph: `${locale.language}_${regional.region ?? '001'}`,
  } as const
}

// Next inlines the same deployment locale into client widgets and server pages.
export const siteLocale = resolveLocale(process.env.NEXT_PUBLIC_SITE_LOCALE)

// Content normally uses the reader language. Set this for installations that publish
// in a language whose interface catalog is still being translated.
export const contentLocale = process.env.NEXT_PUBLIC_CONTENT_LOCALE
  ? resolveLocale(process.env.NEXT_PUBLIC_CONTENT_LOCALE)
  : siteLocale
