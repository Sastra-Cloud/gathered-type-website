import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3'
import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'

const sizeFields = [
  'thumbnail',
  'card',
  'hero_lg',
  'feature',
  'wide_card',
  'body_sm',
  'body_md',
  'body_lg',
] as const

type SizeField = (typeof sizeFields)[number]

type MediaRow = {
  id: number
  prefix: null | string
} & Record<`sizes_${SizeField}_filename`, null | string>

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is required to verify R2 media objects during migration`)
  }
  return value
}

function webpFilename(filename: string): string {
  return filename.replace(/[.][^.]+$/, '.webp')
}

async function listMediaKeys(): Promise<Set<string>> {
  const client = new S3Client({
    credentials: {
      accessKeyId: requiredEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: requiredEnv('R2_SECRET_ACCESS_KEY'),
    },
    endpoint: requiredEnv('R2_ENDPOINT'),
    forcePathStyle: true,
    region: 'auto',
  })
  const bucket = requiredEnv('R2_BUCKET')
  const keys = new Set<string>()
  let continuationToken: string | undefined

  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        ContinuationToken: continuationToken,
        Prefix: 'media/',
      }),
    )

    for (const object of page.Contents ?? []) {
      if (object.Key) keys.add(object.Key)
    }

    continuationToken = page.NextContinuationToken
  } while (continuationToken)

  return keys
}

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  // Generated WebP variants exist in the shared R2 bucket while PostgreSQL
  // retained the original .jpg/.png filenames and MIME types. Verify every
  // replacement against R2 before changing metadata: some legacy variants
  // still genuinely exist only under their old extension and must remain
  // untouched.
  const selectedColumns = sizeFields.map((size) => `"sizes_${size}_filename"`).join(', ')
  const result = await db.execute(
    sql.raw(
      `SELECT "id", "prefix", ${selectedColumns}
       FROM "media"
       WHERE "mime_type" = 'image/webp'
         AND lower("filename") LIKE '%.webp'`,
    ),
  )
  const rows = (result.rows as unknown as MediaRow[]).filter((row) =>
    sizeFields.some((size) => {
      const filename = row[`sizes_${size}_filename`]
      return filename && !filename.toLowerCase().endsWith('.webp')
    }),
  )

  // Fresh databases have no legacy media metadata to reconcile. Avoid making
  // an unnecessary external storage request so clean installs and isolated
  // preview environments can apply the historical migration deterministically.
  if (rows.length === 0) {
    payload.logger.info('No legacy media-size metadata requires R2 verification')
    return
  }

  const r2Keys = await listMediaKeys()
  const idsBySize = new Map<SizeField, number[]>(sizeFields.map((size) => [size, []]))
  let verifiedRepairs = 0
  let retainedExisting = 0
  let missingBoth = 0

  for (const row of rows) {
    const prefix = row.prefix ? `${row.prefix}/` : ''

    for (const size of sizeFields) {
      const filename = row[`sizes_${size}_filename`]
      if (!filename || filename.toLowerCase().endsWith('.webp')) continue

      const currentKey = `${prefix}${filename}`
      const replacementKey = `${prefix}${webpFilename(filename)}`

      if (r2Keys.has(replacementKey)) {
        idsBySize.get(size)?.push(row.id)
        verifiedRepairs += 1
      } else if (r2Keys.has(currentKey)) {
        retainedExisting += 1
      } else {
        missingBoth += 1
      }
    }
  }

  for (const size of sizeFields) {
    const ids = idsBySize.get(size) ?? []
    if (ids.length === 0) continue

    // IDs come directly from PostgreSQL and are checked before interpolation.
    // Keeping one UPDATE per configured size makes the migration fast while
    // still allowing R2 verification to happen per individual media record.
    if (!ids.every(Number.isSafeInteger)) {
      throw new Error(`Unsafe media ID encountered while repairing ${size} metadata`)
    }
    const idList = ids.join(', ')
    const filenameColumn = `"sizes_${size}_filename"`
    const urlColumn = `"sizes_${size}_url"`
    const mimeColumn = `"sizes_${size}_mime_type"`
    const thumbnailUpdate =
      size === 'thumbnail'
        ? `, "thumbnail_u_r_l" = regexp_replace("thumbnail_u_r_l", '[.][^./?]+$', '.webp', 'i')`
        : ''

    await db.execute(
      sql.raw(
        `UPDATE "media"
         SET ${filenameColumn} = regexp_replace(${filenameColumn}, '[.][^.]+$', '.webp', 'i'),
             ${urlColumn} = regexp_replace(${urlColumn}, '[.][^./?]+$', '.webp', 'i'),
             ${mimeColumn} = 'image/webp'
             ${thumbnailUpdate}
         WHERE "id" IN (${idList})`,
      ),
    )
  }

  payload.logger.info(
    `Repaired ${verifiedRepairs} media-size metadata entries after verifying their WebP objects in R2; retained ${retainedExisting} existing legacy-extension objects; ${missingBoth} entries had neither object and were left unchanged`,
  )
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  // Deliberately irreversible: restoring the stale extensions would point
  // Payload back at objects that do not exist. R2 is the source of truth for
  // this one-time metadata reconciliation.
  payload.logger.warn(
    'The media-size WebP metadata repair is intentionally not reverted because doing so would restore broken URLs',
  )
}
