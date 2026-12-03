import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_main_navigation_primary_items_link_type" AS ENUM('custom', 'page', 'category', 'tag', 'post');
  CREATE TYPE "public"."enum_main_navigation_utility_items_link_type" AS ENUM('custom', 'page', 'category', 'tag', 'post');
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"site_name" varchar DEFAULT 'Gathered Type' NOT NULL,
  	"tagline" varchar,
  	"logo_id" integer,
  	"accent_color" varchar DEFAULT '#3c624c',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "main_navigation_primary_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"link_type" "enum_main_navigation_primary_items_link_type" DEFAULT 'custom' NOT NULL,
  	"url" varchar,
  	"page_id" integer,
  	"category_id" integer,
  	"tag_id" integer,
  	"post_id" integer,
  	"open_in_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "main_navigation_utility_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"link_type" "enum_main_navigation_utility_items_link_type" DEFAULT 'custom' NOT NULL,
  	"url" varchar,
  	"page_id" integer,
  	"category_id" integer,
  	"tag_id" integer,
  	"post_id" integer,
  	"open_in_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "main_navigation" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_primary_items" ADD CONSTRAINT "main_navigation_primary_items_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_primary_items" ADD CONSTRAINT "main_navigation_primary_items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_primary_items" ADD CONSTRAINT "main_navigation_primary_items_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_primary_items" ADD CONSTRAINT "main_navigation_primary_items_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_primary_items" ADD CONSTRAINT "main_navigation_primary_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."main_navigation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "main_navigation_utility_items" ADD CONSTRAINT "main_navigation_utility_items_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_utility_items" ADD CONSTRAINT "main_navigation_utility_items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_utility_items" ADD CONSTRAINT "main_navigation_utility_items_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_utility_items" ADD CONSTRAINT "main_navigation_utility_items_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "main_navigation_utility_items" ADD CONSTRAINT "main_navigation_utility_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."main_navigation"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "site_settings_logo_idx" ON "site_settings" USING btree ("logo_id");
  CREATE INDEX "main_navigation_primary_items_order_idx" ON "main_navigation_primary_items" USING btree ("_order");
  CREATE INDEX "main_navigation_primary_items_parent_id_idx" ON "main_navigation_primary_items" USING btree ("_parent_id");
  CREATE INDEX "main_navigation_primary_items_page_idx" ON "main_navigation_primary_items" USING btree ("page_id");
  CREATE INDEX "main_navigation_primary_items_category_idx" ON "main_navigation_primary_items" USING btree ("category_id");
  CREATE INDEX "main_navigation_primary_items_tag_idx" ON "main_navigation_primary_items" USING btree ("tag_id");
  CREATE INDEX "main_navigation_primary_items_post_idx" ON "main_navigation_primary_items" USING btree ("post_id");
  CREATE INDEX "main_navigation_utility_items_order_idx" ON "main_navigation_utility_items" USING btree ("_order");
  CREATE INDEX "main_navigation_utility_items_parent_id_idx" ON "main_navigation_utility_items" USING btree ("_parent_id");
  CREATE INDEX "main_navigation_utility_items_page_idx" ON "main_navigation_utility_items" USING btree ("page_id");
  CREATE INDEX "main_navigation_utility_items_category_idx" ON "main_navigation_utility_items" USING btree ("category_id");
  CREATE INDEX "main_navigation_utility_items_tag_idx" ON "main_navigation_utility_items" USING btree ("tag_id");
  CREATE INDEX "main_navigation_utility_items_post_idx" ON "main_navigation_utility_items" USING btree ("post_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "site_settings" CASCADE;
  DROP TABLE "main_navigation_primary_items" CASCADE;
  DROP TABLE "main_navigation_utility_items" CASCADE;
  DROP TABLE "main_navigation" CASCADE;
  DROP TYPE "public"."enum_main_navigation_primary_items_link_type";
  DROP TYPE "public"."enum_main_navigation_utility_items_link_type";`)
}
