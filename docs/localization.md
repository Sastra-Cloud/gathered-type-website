# Localizing the website

Each installation has a primary reader language. The same routes, articles, pages and bookmarks work in every installation. The default is English. Khmer, Spanish, and Arabic reader catalogs are included.

## Choose the languages before building

For a Spanish-speaking ministry, set these values in the environment you use to run `pnpm dev` or build the production image.

```dotenv
NEXT_PUBLIC_SITE_LOCALE=es-MX
PAYLOAD_ADMIN_LANGUAGE=es
```

`NEXT_PUBLIC_SITE_LOCALE` takes a BCP 47 language tag, such as `en-GB`, `es-MX` or `ar-EG`. The tag supplies HTML language and direction, localized date and number formatting and Open Graph locale. Regional tags use their base language's reader catalog unless a matching regional catalog is registered. For an Arabic installation, use `ar-EG` or the region of your readers.

`NEXT_PUBLIC_CONTENT_LOCALE` defaults to the reader locale. Set it when the main body of articles and pages uses a different language, such as an English interface for Portuguese content. It controls the language and reading direction of article titles, excerpts and bodies, alongside the language in article structured data and the content locale used in editorial helpers. It describes the installation's editorial content. The website stores one text value for each field, so selecting a locale does not create translations or alternate-language URLs.

Pass the two `NEXT_PUBLIC_` values as Docker build arguments when building with the included Dockerfile. Rebuild after changing them so Next.js bundles the same language into the server and interactive reader components. Set `PAYLOAD_ADMIN_LANGUAGE` at runtime and at build time if you want the same editor fallback in both environments.

Payload's built-in admin interface ships with Arabic, English, French, Portuguese, Spanish, Thai and Vietnamese enabled here. Editors can choose a supported language in their account settings. Payload defaults to the primary reader language when it has been enabled, and to English otherwise. Khmer has no built-in translation in the installed Payload release. Project-specific dashboards, admin components, help text and some editorial field labels are still in English, with Khmer-specific copy on some legacy features.

## Publish in your language

1. Open **Settings → Site Settings** in Payload and set your ministry's name, logo and tagline. Review the editable homepage, navigation and footer settings. Text saved in those settings is written by editors and takes precedence over default interface labels.
2. Create categories, tags, articles and pages using the editor. Write titles, summaries, captions and image alt text in the language your audience reads. In non-Khmer content installations, the slug field generates a URL from the title or name, including accented or non-Latin letters. Use **Edit** to supply a custom slug. Keep the existing slug of a published item when editing its text.
3. Review the search preview and add a meta description if needed. Non-Khmer content uses a manual SEO description and optional answer summary. When an article's excerpt is empty, the editor derives one from its written content. The Khmer installation retains the optional AI helpers for English slugs and Khmer descriptions.
4. For books, configure a Strapi catalog with content in your language. For newsletters, configure a Ghost publication with the desired email content and language. The website translates its forms. The external systems own their records, confirmation emails and other messages. The book-download service accepts Khmer or English for confirmations, so it receives English on other sites. Supply your own privacy link and consent text through the existing `NEXT_PUBLIC_DOWNLOAD_*` settings when using a custom download campaign.

Article search uses the published title and excerpt. It preserves the Khmer-specific normalization and indexes, and uses ICU segmentation for the configured content language in its final search pass. It matches literal text and does not translate, transliterate or stem queries. Book search belongs to the connected catalog and does not share the article index.

## Add a reader language

1. Copy [the English catalog](../src/i18n/en.ts) into `src/i18n/<language>.ts`. Translate the values while keeping the existing keys. Import `MessageCatalog` from `./types` and finish the catalog with `satisfies MessageCatalog`, as in [the Spanish catalog](../src/i18n/es.ts). Keep placeholders such as `{0}`, `{1}` and `{site}`. You can move them within a sentence.
2. Import the catalog in [src/i18n/index.ts](../src/i18n/index.ts) and add it to the catalog registry. Use a base language key for all its regions, or a canonical language and region tag for regional overrides. If a key is missing from the regional catalog, the site looks in the base catalog, then English.
3. For a matching editor language, check [Payload's bundled translations](https://payloadcms.com/docs/configuration/i18n). If it is offered by the installed package, import and register it in [src/i18n/admin.ts](../src/i18n/admin.ts).
4. Set your locale and run `pnpm test:localization` and `pnpm typecheck`. Run the site on a local database. Verify the homepage, site search, an authored article, a page and any enabled widgets on desktop and mobile. For right-to-left languages check text direction and navigation placement. Review the actual rendered site alongside a fluent reader before publishing.

This design keeps reader interface language, editor language and authored content separate. A single installation serves one catalog and one set of published fields. A future multilingual site with independently translated versions of the same post would need [Payload field localization](https://payloadcms.com/docs/configuration/localization), URL strategy, database migration and publishing rules for each language.

The reader catalogs follow the dictionary approach in the [Next.js internationalization guide](https://nextjs.org/docs/app/guides/internationalization). Language tags, regional formats and word segmentation use ECMAScript [Intl](https://tc39.es/ecma402/).
