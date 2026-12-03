import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media" ADD COLUMN "sizes_hero_md_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_md_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_md_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_md_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_md_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_md_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_lg_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_lg_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_lg_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_lg_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_lg_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_lg_filename" varchar;
  CREATE INDEX "media_sizes_hero_md_sizes_hero_md_filename_idx" ON "media" USING btree ("sizes_hero_md_filename");
  CREATE INDEX "media_sizes_hero_lg_sizes_hero_lg_filename_idx" ON "media" USING btree ("sizes_hero_lg_filename");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "media_sizes_hero_md_sizes_hero_md_filename_idx";
  DROP INDEX "media_sizes_hero_lg_sizes_hero_lg_filename_idx";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_md_url";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_md_width";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_md_height";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_md_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_md_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_md_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_lg_url";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_lg_width";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_lg_height";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_lg_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_lg_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_lg_filename";`)
}
