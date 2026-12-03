import { verifyNewsletterToken } from './newsletter-verification'
import { request as httpsRequest, type RequestOptions } from 'node:https'
import { isIP } from 'node:net'
import { publicOrigin } from './deployment'
import { createRateLimiter } from './rate-limit'

const rateLimit = createRateLimiter()
const allowedOrigins = new Set([publicOrigin])
const host = process.env.GHOST_MEMBERS_HOST || ''
const label = process.env.GHOST_MEMBERS_LABEL || new URL(publicOrigin).hostname
const noStore = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }

export function ghostOriginOptions(ip: string): RequestOptions {
  if (!host || !isIP(ip)) throw new Error('Ghost origin IP is not configured')
  // Connect directly to the configured origin and verify the configured hostname.
  return { hostname: ip, servername: host, port: 443, rejectUnauthorized: true }
}

export async function forwardGhostSignup(
  path: string,
  method: 'GET' | 'POST',
  ip: string,
  payload?: string,
) {
  if (!['integrity-token', 'send-magic-link'].includes(path))
    throw new Error('Unsupported Ghost endpoint')
  const clientIP = isIP(ip) ? ip : '127.0.0.1'
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const request = httpsRequest(
      {
        ...ghostOriginOptions(process.env.GHOST_MEMBERS_ORIGIN_IP || ''),
        path: `/members/api/${path}/`,
        method,
        headers: {
          Host: host,
          'X-Forwarded-Proto': 'https',
          'X-Forwarded-For': clientIP,
          'app-pragma': 'no-cache',
          'x-ghost-version': '5.90',
          ...(payload
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
            : {}),
        },
      },
      (response) => {
        const chunks: Buffer[] = []
        let size = 0
        response.on('data', (chunk) => {
          size += chunk.length
          if (size > 16384) {
            response.destroy()
            reject(new Error('Upstream response too large'))
          } else chunks.push(Buffer.from(chunk))
        })
        response.on('error', reject)
        response.on('aborted', () => reject(new Error('Ghost response interrupted')))
        response.on('end', () =>
          resolve({
            status: response.statusCode || 503,
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        )
      },
    )
    request.setTimeout(8000, () => request.destroy(new Error('Ghost timeout')))
    request.on('error', reject)
    request.end(payload)
  })
}

async function limitedJSON(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    throw new Error('Invalid request')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Missing body')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > 4096) {
      await reader.cancel()
      throw new Error('Request too large')
    }
    chunks.push(value)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
}

export function createGhostSignupHandler(forward = forwardGhostSignup, verify = verifyNewsletterToken) {
  return async (request: Request, endpoint: string) => {
    const method = request.method
    if (
      !(
        (method === 'GET' && endpoint === 'integrity-token') ||
        (method === 'POST' && endpoint === 'send-magic-link')
      )
    )
      return Response.json({ error: 'not_found' }, { status: 404, headers: noStore })
    const ip =
      request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || '127.0.0.1'
    if (rateLimit(request, { scope: `newsletter:${endpoint}`, max: method === 'POST' ? 5 : 20 }))
      return Response.json(
        { error: 'rate_limited' },
        { status: 429, headers: { ...noStore, 'Retry-After': '60' } },
      )
    let payload: string | undefined
    if (method === 'POST') {
      const origin = request.headers.get('origin')
      const localOrigin = process.env.NODE_ENV !== 'production' ? new URL(request.url).origin : null
      if (!origin || (!allowedOrigins.has(origin) && origin !== localOrigin))
        return Response.json({ error: 'origin_not_allowed' }, { status: 403, headers: noStore })
      try {
        const data = await limitedJSON(request)
        if (
          typeof data.email !== 'string' ||
          data.email.length > 191 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
          typeof data.integrityToken !== 'string' ||
          !data.integrityToken ||
          data.integrityToken.length > 2048
        )
          throw new Error('Invalid signup')
        payload = JSON.stringify({
          email: data.email.trim(),
          emailType: 'signup',
          labels: [label],
          integrityToken: data.integrityToken,
        })
      } catch {
        return Response.json({ error: 'invalid_signup' }, { status: 400, headers: noStore })
      }
    }
    try {
      if (method === 'POST') {
        const token = request.headers.get('x-newsletter-verification')
        if (!token || token.length > 2048 || !(await verify(token, new URL(request.headers.get('origin')!).hostname))) {
          return Response.json({ error: 'verification_failed' }, { status: 403, headers: noStore })
        }
      }
      const response = await forward(endpoint, method as 'GET' | 'POST', ip, payload)
      if (response.status < 200 || response.status >= 300)
        return Response.json(
          { error: 'newsletter_unavailable' },
          { status: response.status === 429 ? 429 : 503, headers: noStore },
        )
      return new Response(method === 'GET' ? response.body : '', {
        status: 200,
        headers: { ...noStore, 'Content-Type': 'text/plain; charset=utf-8' },
      })
    } catch {
      return Response.json({ error: 'newsletter_unavailable' }, { status: 503, headers: noStore })
    }
  }
}
