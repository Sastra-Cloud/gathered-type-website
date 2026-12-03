import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "categories_rels" ADD COLUMN IF NOT EXISTS "tags_id" integer;
    DO $$ BEGIN
      ALTER TABLE "categories_rels" ADD CONSTRAINT "categories_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    CREATE INDEX IF NOT EXISTS "categories_rels_tags_id_idx" ON "categories_rels" USING btree ("tags_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "categories_rels" DROP CONSTRAINT IF EXISTS "categories_rels_tags_fk";
    DROP INDEX IF EXISTS "categories_rels_tags_id_idx";
    ALTER TABLE "categories_rels" DROP COLUMN IF EXISTS "tags_id";
  `)
}
