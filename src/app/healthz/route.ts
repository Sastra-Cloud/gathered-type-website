export const dynamic = 'force-dynamic'

export const GET = () =>
  Response.json(
    { ok: true, ts: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  )
