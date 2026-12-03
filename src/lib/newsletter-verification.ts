// Only the server calls Siteverify. The hostname comes from the route's
// allowlisted Origin. Tokens issued for comments or another site cannot sign up.
import { NEWSLETTER_ACTION } from './ghost-newsletter'

export async function verifyNewsletterToken(token: string, hostname: string, send = fetch) {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret || (process.env.NODE_ENV === 'production' && /^[123]x0+AA$/.test(secret))) {
    throw new Error('Newsletter verification unavailable')
  }
  const response = await send('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(5000),
    cache: 'no-store',
    redirect: 'error',
  })
  if (!response.ok) throw new Error('Newsletter verification unavailable')
  const result = await response.json()
  return result?.success === true && result.hostname === hostname && result.action === NEWSLETTER_ACTION
}
