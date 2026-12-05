# Set up your Gathered Type Blog

Start with a fresh clone, your publication name, and the language your readers use. Blog works on its own with PostgreSQL and filesystem media.

| App | Fresh checkout | Setup guide |
| --- | --- | --- |
| Blog | [Gathered-Type/gathered-type-blog](https://github.com/Gathered-Type/gathered-type-blog) | This guide |
| Daily Devotional | [Gathered-Type/gathered-type-daily-devotional](https://github.com/Gathered-Type/gathered-type-daily-devotional) | `docs/daily-devotional-setup.md` in Daily Devotional |
| Shop | [Gathered-Type/gathered-type-shop](https://github.com/Gathered-Type/gathered-type-shop) | README in Shop |
| Marketing | [Gathered-Type/gathered-type-marketing](https://github.com/Gathered-Type/gathered-type-marketing) | README in Marketing |
| Insights | [Gathered-Type/gathered-type-insights](https://github.com/Gathered-Type/gathered-type-insights) | README in Insights |
| Video Studio | [Gathered-Type/gathered-type-video-studio](https://github.com/Gathered-Type/gathered-type-video-studio) | README in Video Studio |

Use the [suite language guide](suite-languages.md) when setting up more than one app.

## Give your coding agent this prompt

> Follow this guide to install Gathered Type Blog in this checkout. Set up a fresh local database, select free loopback ports, generate a local Payload secret, and start with filesystem media and no integrations. Ask me for our site name and the reader, editorial content, and admin languages. Verify the homepage, admin and health endpoints. Open the first-admin screen so I can enter my credentials in the browser. Show me where to add our own logo, articles and pages. Tell me which services are running and how to stop and restart them.

## Start locally

Use the Node.js version range in [package.json](../package.json), pnpm 10.32.1, Docker Compose v2, and OpenSSL. The initial install downloads the dependencies and PostgreSQL image. Web fonts are served from the checkout.

Run these commands at the repository root. If you already have an environment file, confirm it points to your local database and disable any external integrations you do not want.

```sh
if [ ! -e .env ]; then
  (
    umask 077
    local_payload_secret="$(openssl rand -hex 32)" &&
      sed "s/^PAYLOAD_SECRET=.*/PAYLOAD_SECRET=${local_payload_secret}/" .env.example > .env
  )
fi
docker compose up -d --wait postgres
pnpm install --frozen-lockfile
pnpm generate:types
pnpm generate:importmap
pnpm dev --hostname 127.0.0.1
```

Open http://localhost:3051/admin and create your first administrator. In development, Payload creates the schema when it connects. Compose stores data in `.postgres-data/`, and Payload keeps uploads in `.local/media/`.

If PostgreSQL port 5432 is in use, change the loopback port in `docker-compose.yml` and match it in `DATABASE_URI`. If app port 3051 is in use, update `PORT` and `NEXT_PUBLIC_SERVER_URL` and start with an explicit port, for example `PORT=3052 pnpm dev --hostname 127.0.0.1`. Stop development with Ctrl+C in the app terminal and `docker compose stop postgres`.

## Add your identity and content

1. In **Settings → Site Settings**, save your site name and tagline. Set a six-digit hex accent color and upload your logo. After setting a custom name, leaving the logo blank gives you a text masthead.
2. In **Settings → Homepage Settings**, add your headline and description. Assign featured articles after publishing them.
3. In **Settings → Main Navigation** and **Settings → Footer Settings**, add links, a description, and your social accounts.
4. In **Posts** or **Pages**, create your content. Upload your images through **Media** and supply alt text.

See [localization](localization.md) for reader, authored content, and editor languages. Rebuild after changing public environment settings.

## Verify the install

```sh
curl -fsS http://localhost:3051/healthz/
curl -fsS http://localhost:3051/readyz/
curl -fsSL -o /dev/null http://localhost:3051/
curl -fsSL -o /dev/null http://localhost:3051/admin
```

Both health endpoints should return HTTP 200. The readiness endpoint checks PostgreSQL. The homepage begins with an empty article list. If you see an existing account or content, verify which database the app is using.

For a production-mode check, use a separate fresh PostgreSQL database. Run `pnpm migrate`, `pnpm check:schema`, `pnpm build`, and then `pnpm start` with the same environment. For hosting, use a unique secret, persistent media, and your own HTTPS origin at build time and runtime. Keep database and media files private. The production build reads from its configured database during prerendering.

## Optional integrations

- **Books** use `STRAPI_BASE_URL` and `STRAPI_BOOKS_TOKEN` for your Strapi catalog. When the catalog is disconnected the resource pages have no records. For signup-gated downloads, configure the `NEXT_PUBLIC_DOWNLOAD_*` variables and use the same campaign and consent version in Gathered Type Marketing. The blog calls the marketing relay at `/_gathered-type/public/campaigns/<campaign>`.
- **Newsletter** uses your Ghost publication and Turnstile. See [Ghost newsletter setup](ghost-newsletter.md). **Comments** accept reader submissions only when you configure Turnstile.
- **Scheduled posts** require a job runner. Generate `PAYLOAD_JOBS_RUN_TOKEN` with `openssl rand -hex 32` and schedule `pnpm jobs:run` against the running app.
- **S3, analytics, cache purge, AI, and social posting** are optional. Use [the environment template](../.env.example) to identify the settings for each service.
