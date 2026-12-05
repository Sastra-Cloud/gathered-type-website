# Gathered Type Website

Publish articles and pages from a Payload CMS editor. Gathered Type Website runs with Next.js, PostgreSQL, and filesystem media. A fresh installation has an empty library. Editors can set their own name, artwork, colors, navigation, and reader language.

## Set up with a coding agent

Clone the repository and open it in your coding agent.

```sh
git clone https://github.com/Gathered-Type/gathered-type-website.git
cd gathered-type-website
```

> Follow docs/website-setup.md to start a fresh local Gathered Type Website. Ask me for our reader and editor languages. Use an empty local database, filesystem media, and a new local secret. Keep integrations disconnected. Verify the homepage, the first-admin screen, and both health endpoints. Let me enter my own administrator credentials in the browser.

The [setup guide](docs/website-setup.md) includes commands for running the website yourself, setting your branding, and choosing any companion apps. The [localization guide](docs/localization.md) covers English, Khmer, Spanish, Arabic, and additional translations.

## Development

Install dependencies with `pnpm install --frozen-lockfile`. Run `pnpm lint`, `pnpm typecheck`, and the relevant `test:*` scripts in `package.json`. Before running the production build, start PostgreSQL and run `pnpm migrate` and `pnpm check:schema` against an empty or dedicated build database.

The source is MIT licensed. UI primitives adapt shadcn components under the [shadcn MIT license](licenses/shadcn.txt). Fonts have their own notices in [public/fonts](public/fonts/NOTICE.md).
