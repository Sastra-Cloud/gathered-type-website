import { Pool } from 'pg'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const headers = {
  'Cache-Control': 'no-store, max-age=0',
}

const readinessPool = process.env.DATABASE_URI
  ? new Pool({
      allowExitOnIdle: true,
      connectionString: process.env.DATABASE_URI,
      connectionTimeoutMillis: 3_000,
      idleTimeoutMillis: 10_000,
      max: 1,
      query_timeout: 3_000,
      statement_timeout: 3_000,
    })
  : null

export async function GET() {
  const startedAt = performance.now()

  try {
    if (!readinessPool) {
      throw new Error('DATABASE_URI is not configured')
    }

    await readinessPool.query('SELECT 1')

    return Response.json(
      {
        ok: true,
        database: 'ready',
        durationMs: Math.round(performance.now() - startedAt),
        ts: new Date().toISOString(),
      },
      { headers },
    )
  } catch (error) {
    console.error('[readyz] PostgreSQL readiness check failed', error)

    return Response.json(
      {
        ok: false,
        database: 'unavailable',
        durationMs: Math.round(performance.now() - startedAt),
        ts: new Date().toISOString(),
      },
      { status: 503, headers },
    )
  }
}
