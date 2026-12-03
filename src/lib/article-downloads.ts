import config from '@payload-config'
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

export type ArticleDownloadSummary = {
  id: number
  label: string
  total: number
}

type ArticleDownload = ArticleDownloadSummary & { mediaId: number; filename: string }

async function downloadPool() {
  const { db } = await getPayload({ config })
  return (db as unknown as PostgresAdapter).pool
}

async function findDownloads(postId: number, downloadId: number | null = null) {
  const pool = await downloadPool()
  const result = await pool.query<ArticleDownload>(
    `SELECT d.id, d.label, d.file_id AS "mediaId", m.filename,
            (COALESCE(d.downloads_imported, 0) + COALESCE(d.downloads_live, 0))::float8 AS total
       FROM post_downloads d
       JOIN posts p ON p.id = d.post_id
       JOIN media m ON m.id = d.file_id
      WHERE p.id = $1 AND p._status = 'published' AND p.published_at <= now()
        AND m.filename IS NOT NULL
        AND ($2::integer IS NULL OR d.id = $2)
      ORDER BY d.id`,
    [postId, downloadId],
  )
  return result.rows
}

export async function listArticleDownloads(postId: number): Promise<ArticleDownloadSummary[]> {
  return (await findDownloads(postId)).map(({ id, label, total }) => ({ id, label, total }))
}

export async function startArticleDownload(
  postId: number,
  downloadId: number,
  signal: AbortSignal,
) {
  const [download] = await findDownloads(postId, downloadId)
  if (!download) return null

  const filename = encodeURIComponent(download.filename)
  const publicMedia = process.env.R2_PUBLIC_URL?.replace(/\/+$/, '')
  const url = publicMedia
    ? `${publicMedia}/media/${filename}`
    : `http://127.0.0.1:${process.env.PORT || 3051}/api/media/file/${filename}`
  const file = await fetch(url, { cache: 'no-store', redirect: 'error', signal })
  if (file.status !== 200 || !file.body) {
    await file.body?.cancel()
    return null
  }

  try {
    const pool = await downloadPool()
    // The update locks the counter row, so concurrent downloads cannot overwrite each other.
    const updated = await pool.query(
      `UPDATE post_downloads d SET downloads_live = COALESCE(d.downloads_live, 0) + 1
        FROM posts p
       WHERE d.id = $1 AND d.post_id = p.id AND p.id = $2 AND d.file_id = $3
         AND p._status = 'published' AND p.published_at <= now()`,
      [downloadId, postId, download.mediaId],
    )
    if (updated.rowCount) return { body: file.body, filename: download.filename }
  } catch (error) {
    await file.body.cancel()
    throw error
  }

  await file.body.cancel()
  return null
}
