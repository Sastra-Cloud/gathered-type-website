import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "prefooter_enabled" boolean DEFAULT false;
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "prefooter_title" varchar;
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "prefooter_description" varchar;
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "prefooter_link_label" varchar;
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "prefooter_link_url" varchar;
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "patreon_url" varchar;
    ALTER TABLE "footer_settings" ADD COLUMN IF NOT EXISTS "back_to_top_enabled" boolean DEFAULT true;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "prefooter_enabled";
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "prefooter_title";
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "prefooter_description";
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "prefooter_link_label";
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "prefooter_link_url";
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "patreon_url";
    ALTER TABLE "footer_settings" DROP COLUMN IF EXISTS "back_to_top_enabled";
  `)
}
