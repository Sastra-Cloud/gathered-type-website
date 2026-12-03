# Ghost newsletter setup

The website shows its native signup form when all four settings are present.

- `GHOST_MEMBERS_HOST` is your publication hostname without a scheme or path.
- `GHOST_MEMBERS_ORIGIN_IP` is the HTTPS origin IP for that Ghost hostname. The proxy validates the hostname's TLS certificate.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is the key for the website origin, supplied when building the site.
- `TURNSTILE_SECRET_KEY` is the paired server-side secret.

Set `GHOST_MEMBERS_LABEL` to choose the Ghost member label. It defaults to your website hostname. The browser sends signup and integrity token requests to the website. The server verifies Turnstile and sends the allowed member requests to your Ghost origin. Ghost sends the confirmation email. Verify with a test address and a Ghost environment set up for testing mail.

Run `pnpm test:newsletter` to test the proxy with synthetic requests and a mocked Ghost origin.
