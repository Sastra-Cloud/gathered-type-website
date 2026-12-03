import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" ADD COLUMN "slug" varchar;
  ALTER TABLE "users" ADD COLUMN "bio" varchar;
  ALTER TABLE "users" ADD COLUMN "website" varchar;
  UPDATE "users"
  SET "slug" = CASE
    WHEN trim(both '-' from regexp_replace(lower(coalesce(nullif("name", ''), split_part("email", '@', 1))), '[^a-z0-9]+', '-', 'g')) = ''
      THEN 'author-' || "id"
    ELSE trim(both '-' from regexp_replace(lower(coalesce(nullif("name", ''), split_part("email", '@', 1))), '[^a-z0-9]+', '-', 'g')) || '-' || "id"
  END
  WHERE "slug" IS NULL;
  CREATE UNIQUE INDEX "users_slug_idx" ON "users" USING btree ("slug");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "users_slug_idx";
  ALTER TABLE "users" DROP COLUMN "slug";
  ALTER TABLE "users" DROP COLUMN "bio";
  ALTER TABLE "users" DROP COLUMN "website";`)
}
