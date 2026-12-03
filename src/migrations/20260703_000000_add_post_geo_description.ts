import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "geo_description" varchar;
    ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_geo_description" varchar;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_geo_description";
    ALTER TABLE "posts" DROP COLUMN IF EXISTS "geo_description";
  `)
}
