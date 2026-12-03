import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "footer_settings_columns_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"open_in_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "footer_settings_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL
  );
  
  CREATE TABLE "footer_settings_social_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "footer_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"description" varchar,
  	"copyright_text" varchar DEFAULT '© {year} {siteName}',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "footer_settings_columns_links" ADD CONSTRAINT "footer_settings_columns_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_settings_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_settings_columns" ADD CONSTRAINT "footer_settings_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_settings_social_links" ADD CONSTRAINT "footer_settings_social_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "footer_settings_columns_links_order_idx" ON "footer_settings_columns_links" USING btree ("_order");
  CREATE INDEX "footer_settings_columns_links_parent_id_idx" ON "footer_settings_columns_links" USING btree ("_parent_id");
  CREATE INDEX "footer_settings_columns_order_idx" ON "footer_settings_columns" USING btree ("_order");
  CREATE INDEX "footer_settings_columns_parent_id_idx" ON "footer_settings_columns" USING btree ("_parent_id");
  CREATE INDEX "footer_settings_social_links_order_idx" ON "footer_settings_social_links" USING btree ("_order");
  CREATE INDEX "footer_settings_social_links_parent_id_idx" ON "footer_settings_social_links" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "footer_settings_columns_links" CASCADE;
  DROP TABLE "footer_settings_columns" CASCADE;
  DROP TABLE "footer_settings_social_links" CASCADE;
  DROP TABLE "footer_settings" CASCADE;`)
}
