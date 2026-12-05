# Set up Gathered Type in your language

Start with two questions. What language do people read? What language do editors, cashiers and analysts work in? The answers can differ, and each app can be installed independently.

| App | Where to choose a language | What to give your setup agent |
| --- | --- | --- |
| Blog | Set `NEXT_PUBLIC_SITE_LOCALE` for readers. Use `NEXT_PUBLIC_CONTENT_LOCALE` when articles are written in another language and `PAYLOAD_ADMIN_LANGUAGE` for the editor. | `docs/localization.md` in the Blog checkout |
| Daily Devotional | Set `NEXT_PUBLIC_SITE_LOCALE` for readers. Use `NEXT_PUBLIC_CONTENT_LOCALE` when devotionals are written in another language. Set the same `SITE_TIMEZONE` in the reader and the CMS so each devotional appears on the right day. | `docs/localization.md` in the Daily Devotional checkout |
| Shop | Enable additional buyer languages with `SHOP_STOREFRONT_LOCALES`. Use `SHOP_STOREFRONT_DEFAULT` for the first visit. Each pack points to the commerce channel that sells the relevant editions. | `docs/storefront-localization.md` in Shop, plus `docs/staff-languages.md` and `docs/pos-languages.md` for operators |
| Marketing | Select the Ghost publication language in General settings. Choose each campaign or signup form's language independently. Studio staff can use their own interface pack. | `LOCALIZATION.md` and `STUDIO-LANGUAGES.md` in Marketing |
| Insights | Set `INSIGHTS_UI_LOCALE` to select the dashboard pack for the whole installation, then rebuild. | `locales/README.md` in Insights |
| Video Studio | The studio is in English. Each video declares its own language, which selects the reading rates and fonts you allow for that language in **Settings**. Subtitles use the spoken language you choose, or **Auto-detect**. | `docs/reading-guidance.md` and `docs/CUSTOMIZING.md` in Video Studio |

For example, a Mexican publication can use `es-MX` for the Blog's formatting and Spanish catalog, enable the supplied `es` pack for buyers in Shop, choose `es` in Ghost, and select `es` in Insights. Each app's guide explains how its registry handles a regional tag and how to add a regional variant.

## Prompt for your setup agent

> Our readers use [language and region]. Our team works in [language]. The writing direction is [left to right/right to left]. Set up [apps] in fresh local instances using the language guides in each checkout. Show me the selections and which translations are already available. For a new pack, translate interface text, preserve placeholders, and flag wording a fluent reader should review. Use our own article and book titles. Test a narrow screen, accented or non-Latin search, missing translations and date formatting. Follow one reader from a published page to the action it offers, then verify what language they see when they return. Keep mail in the local sink and use the mock payment provider. Report any surface that uses a different language and where we can change it.

## What your team supplies

- **Editorial content.** Write or translate articles, book descriptions, campaign pages, consent notices and newsletters for the intended audience. A language setting never rewrites published content.
- **Names and formatting.** Decide how the ministry, imprint and each book should appear in each script. Select an appropriate region where dates, numbers or display conventions differ. Verify font coverage in the browser and in generated documents.
- **Business settings.** Choose the actual store channel, shipping or pickup policy, currency and campaign time zone. A ministry can sell the same edition and use the same inventory through multiple reader interfaces.
- **A review in context.** Ask a fluent reader to complete a purchase, sign up for an event and read a published article. Check the confirmation and printed documents, especially names, amounts and reading order. External providers may apply their own language settings.

The Blog and Ghost each choose a primary publication language. The Blog stores one authored value per article field. An installation needing parallel translations and separate URLs for every article needs an editorial and URL design of its own. Shop supports multiple reader locales on one store, while Insights selects one interface language for the team. Video Studio sets a language per video, so one studio can make videos in several languages.
