import assert from 'node:assert/strict'
import { test } from 'node:test'
// These fixtures exercise the existing production installation independently of the build URL.
process.env.NEXT_PUBLIC_SERVER_URL = 'https://editorial.example.invalid'
process.env.GHOST_MEMBERS_HOST = 'newsletter.example.invalid'
process.env.GHOST_MEMBERS_LABEL = 'Editorial newsletter'
const { createGhostSignupHandler, ghostOriginOptions } = await import('../src/lib/ghost-newsletter-proxy')

test('the proxy only forwards its two public endpoints and preserves token/signup responses', async () => {
  const calls: unknown[][] = []
  const handler = createGhostSignupHandler(async (...args) => {
    calls.push(args)
    return { status: 200, body: 'public-integrity-token' }
  }, async token => token === 'verified')
  assert.equal(
    (await handler(new Request('https://editorial.example.invalid/members/api/members/'), 'members')).status,
    404,
  )
  const token = await handler(
    new Request('https://editorial.example.invalid/members/api/integrity-token/'),
    'integrity-token',
  )
  assert.equal(await token.text(), 'public-integrity-token')
  assert.equal(token.headers.get('cache-control'), 'no-store')
  const signup = await handler(
    new Request('https://editorial.example.invalid/members/api/send-magic-link/', {
      method: 'POST',
      headers: {
        Origin: 'https://editorial.example.invalid',
        'X-Newsletter-Verification': 'verified',
        'Content-Type': 'application/json',
        'cf-connecting-ip': '203.0.113.10',
      },
      body: JSON.stringify({
        email: 'person@example.test',
        integrityToken: 'public-token',
        emailType: 'signin',
        labels: ['other'],
        password: 'ignored',
      }),
    }),
    'send-magic-link',
  )
  assert.equal(signup.status, 200)
  assert.deepEqual(JSON.parse(String(calls[1][3])), {
    email: 'person@example.test',
    emailType: 'signup',
    labels: ['Editorial newsletter'],
    integrityToken: 'public-token',
  })
  assert.equal(calls[1][2], '203.0.113.10')
})

test('cross-origin, invalid and oversized requests never reach Ghost', async () => {
  let calls = 0
  const handler = createGhostSignupHandler(async () => {
    calls++
    return { status: 200, body: '' }
  })
  const req = (origin: string, body: string) =>
    new Request('https://editorial.example.invalid/members/api/send-magic-link/', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'cf-connecting-ip': '203.0.113.11',
      },
      body,
    })
  assert.equal((await handler(req('https://evil.example', '{}'), 'send-magic-link')).status, 403)
  assert.equal(
    (await handler(req('https://editorial.example.invalid', '{"email":"invalid"}'), 'send-magic-link')).status,
    400,
  )
  assert.equal(
    (await handler(req('https://editorial.example.invalid', ' '.repeat(4097)), 'send-magic-link')).status,
    400,
  )
  assert.equal(calls, 0)
})

test('rate limits and upstream failures remain bounded and do not expose upstream data', async () => {
  const handler = createGhostSignupHandler(async () => ({
    status: 500,
    body: 'upstream internal details',
  }))
  const req = () =>
    new Request('https://editorial.example.invalid/members/api/integrity-token/', {
      headers: { 'cf-connecting-ip': '203.0.113.12' },
    })
  const result = await handler(req(), 'integrity-token')
  assert.equal(result.status, 503)
  assert.deepEqual(await result.json(), { error: 'newsletter_unavailable' })
  for (let i = 1; i < 20; i++) await handler(req(), 'integrity-token')
  assert.equal((await handler(req(), 'integrity-token')).status, 429)
  assert.throws(() => ghostOriginOptions('https://arbitrary.example'))
  assert.equal(ghostOriginOptions('192.0.2.10').servername, 'newsletter.example.invalid')
  assert.equal(ghostOriginOptions('192.0.2.10').rejectUnauthorized, true)
})

test('unverified signup attempts never reach Ghost', async () => {
  for (const [index, mode] of ['missing', 'oversized', 'rejected', 'offline'].entries()) {
    let forwards = 0
    let checks = 0
    const handler = createGhostSignupHandler(async () => {
      forwards++
      return { status: 200, body: '' }
    }, async () => {
      checks++
      if (mode === 'offline') throw Error('offline')
      return false
    })
    const origin = 'https://editorial.example.invalid'
    const req = new Request(origin + '/members/api/send-magic-link/', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json',
        'cf-connecting-ip': '192.0.2.' + (20 + index),
        ...(mode === 'missing' ? {} : { 'X-Newsletter-Verification': mode === 'oversized' ? 'x'.repeat(2049) : 'fixture' }),
      }, body: JSON.stringify({ email: 'reader@example.test', integrityToken: 'fixture' }),
    })
    const response = await handler(req, 'send-magic-link')
    assert.equal(response.status, mode === 'offline' ? 503 : 403)
    assert.equal(checks, mode === 'missing' || mode === 'oversized' ? 0 : 1)
    assert.equal(forwards, 0)
  }
})

test('Siteverify must confirm the exact newsletter action and origin hostname', async () => {
  const { verifyNewsletterToken } = await import('../src/lib/newsletter-verification')
  const previous = process.env.TURNSTILE_SECRET_KEY
  try {
    process.env.TURNSTILE_SECRET_KEY = 'local-fixture'
    const hostname = 'site.example.test'
    for (const [success, action, host, expected] of [
      [true, 'newsletter_signup', hostname, true],
      [false, 'newsletter_signup', hostname, false],
      [true, 'comment', hostname, false],
      [true, 'newsletter_signup', 'other.example.test', false],
    ] as const) {
      const result = await verifyNewsletterToken('token', hostname, async (url, init) => {
        assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify')
        assert.equal((init?.body as URLSearchParams).get('response'), 'token')
        return Response.json({ success, action, hostname: host })
      })
      assert.equal(result, expected)
    }
    delete process.env.TURNSTILE_SECRET_KEY
    await assert.rejects(verifyNewsletterToken('token', hostname))
  } finally {
    if (previous === undefined) delete process.env.TURNSTILE_SECRET_KEY
    else process.env.TURNSTILE_SECRET_KEY = previous
  }
})
