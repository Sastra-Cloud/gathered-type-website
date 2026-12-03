import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Adds comments.by_staff — set on staff/site replies so the public site can show
// a badge. Comments has no drafts/versions table, so there's no `_comments_v`
// mirror column. Idempotent (dev push may have already added it).
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "by_staff" boolean DEFAULT false;
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "comments" DROP COLUMN IF EXISTS "by_staff";
  `)
}
