# Gathered Type Website

For a fresh local install follow [docs/website-setup.md](docs/website-setup.md). Keep PostgreSQL, uploads, and the site on local addresses. Use an empty database, filesystem media, a fresh Payload secret, and blank optional integration settings. Let the operator create their administrator account directly in the browser.

The application uses Next.js and Payload. Collection and global config live in `src/collections/` and `src/globals/`. Reader strings live in `src/i18n/`. Run `pnpm generate:types` and `pnpm generate:importmap` after changing the CMS config. `pnpm typecheck` runs both commands. Persist schema changes as reviewed migrations in `src/migrations/`. Verify migrations against a local database before running a production build.

Keep actual credentials, database volumes, local uploads, and generated build output out of version control. Keep license notices with bundled assets.
