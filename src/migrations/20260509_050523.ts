import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_payload_query_presets_access_read_constraint" AS ENUM('everyone', 'onlyMe', 'specificUsers');
  CREATE TYPE "public"."enum_payload_query_presets_access_update_constraint" AS ENUM('everyone', 'onlyMe', 'specificUsers');
  CREATE TYPE "public"."enum_payload_query_presets_access_delete_constraint" AS ENUM('everyone', 'onlyMe', 'specificUsers');
  CREATE TYPE "public"."enum_payload_query_presets_related_collection" AS ENUM('comments');
  CREATE TYPE "public"."enum_archive_settings_sidebar_modules" AS ENUM('recent', 'popular', 'trending', 'comments');
  CREATE TYPE "public"."enum_archive_settings_default_layout" AS ENUM('grid', 'list');
  CREATE TYPE "public"."enum_archive_settings_pagination_mode" AS ENUM('pagination', 'loadMore');
  CREATE TYPE "public"."enum__archive_settings_v_version_sidebar_modules" AS ENUM('recent', 'popular', 'trending', 'comments');
  CREATE TYPE "public"."enum__archive_settings_v_version_default_layout" AS ENUM('grid', 'list');
  CREATE TYPE "public"."enum__archive_settings_v_version_pagination_mode" AS ENUM('pagination', 'loadMore');
  CREATE TYPE "public"."enum_post_settings_share_placement" AS ENUM('top', 'bottom', 'both');
  CREATE TYPE "public"."enum__post_settings_v_version_share_placement" AS ENUM('top', 'bottom', 'both');
  CREATE TABLE "payload_query_presets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"is_shared" boolean DEFAULT false,
  	"access_read_constraint" "enum_payload_query_presets_access_read_constraint" DEFAULT 'onlyMe',
  	"access_update_constraint" "enum_payload_query_presets_access_update_constraint" DEFAULT 'onlyMe',
  	"access_delete_constraint" "enum_payload_query_presets_access_delete_constraint" DEFAULT 'onlyMe',
  	"where" jsonb,
  	"columns" jsonb,
  	"group_by" varchar,
  	"related_collection" "enum_payload_query_presets_related_collection" NOT NULL,
  	"is_temp" boolean,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_query_presets_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "archive_settings_sidebar_modules" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_archive_settings_sidebar_modules",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "archive_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"default_layout" "enum_archive_settings_default_layout" DEFAULT 'grid' NOT NULL,
  	"posts_per_page" numeric DEFAULT 12 NOT NULL,
  	"pagination_mode" "enum_archive_settings_pagination_mode" DEFAULT 'pagination' NOT NULL,
  	"show_featured_strip" boolean DEFAULT true,
  	"show_sort_filters" boolean DEFAULT true,
  	"show_sidebar" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_archive_settings_v_version_sidebar_modules" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__archive_settings_v_version_sidebar_modules",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_archive_settings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_default_layout" "enum__archive_settings_v_version_default_layout" DEFAULT 'grid' NOT NULL,
  	"version_posts_per_page" numeric DEFAULT 12 NOT NULL,
  	"version_pagination_mode" "enum__archive_settings_v_version_pagination_mode" DEFAULT 'pagination' NOT NULL,
  	"version_show_featured_strip" boolean DEFAULT true,
  	"version_show_sort_filters" boolean DEFAULT true,
  	"version_show_sidebar" boolean DEFAULT true,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "post_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"show_share_buttons" boolean DEFAULT true,
  	"show_reactions" boolean DEFAULT true,
  	"show_previous_next" boolean DEFAULT true,
  	"show_related_posts" boolean DEFAULT true,
  	"show_more_from_category" boolean DEFAULT true,
  	"show_dont_miss" boolean DEFAULT true,
  	"comments_enabled" boolean DEFAULT true,
  	"share_placement" "enum_post_settings_share_placement" DEFAULT 'top' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_post_settings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_show_share_buttons" boolean DEFAULT true,
  	"version_show_reactions" boolean DEFAULT true,
  	"version_show_previous_next" boolean DEFAULT true,
  	"version_show_related_posts" boolean DEFAULT true,
  	"version_show_more_from_category" boolean DEFAULT true,
  	"version_show_dont_miss" boolean DEFAULT true,
  	"version_comments_enabled" boolean DEFAULT true,
  	"version_share_placement" "enum__post_settings_v_version_share_placement" DEFAULT 'top' NOT NULL,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_query_presets_rels" ADD CONSTRAINT "payload_query_presets_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_query_presets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_query_presets_rels" ADD CONSTRAINT "payload_query_presets_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "archive_settings_sidebar_modules" ADD CONSTRAINT "archive_settings_sidebar_modules_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."archive_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_archive_settings_v_version_sidebar_modules" ADD CONSTRAINT "_archive_settings_v_version_sidebar_modules_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_archive_settings_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_query_presets_updated_at_idx" ON "payload_query_presets" USING btree ("updated_at");
  CREATE INDEX "payload_query_presets_created_at_idx" ON "payload_query_presets" USING btree ("created_at");
  CREATE INDEX "payload_query_presets_rels_order_idx" ON "payload_query_presets_rels" USING btree ("order");
  CREATE INDEX "payload_query_presets_rels_parent_idx" ON "payload_query_presets_rels" USING btree ("parent_id");
  CREATE INDEX "payload_query_presets_rels_path_idx" ON "payload_query_presets_rels" USING btree ("path");
  CREATE INDEX "payload_query_presets_rels_users_id_idx" ON "payload_query_presets_rels" USING btree ("users_id");
  CREATE INDEX "archive_settings_sidebar_modules_order_idx" ON "archive_settings_sidebar_modules" USING btree ("order");
  CREATE INDEX "archive_settings_sidebar_modules_parent_idx" ON "archive_settings_sidebar_modules" USING btree ("parent_id");
  CREATE INDEX "_archive_settings_v_version_sidebar_modules_order_idx" ON "_archive_settings_v_version_sidebar_modules" USING btree ("order");
  CREATE INDEX "_archive_settings_v_version_sidebar_modules_parent_idx" ON "_archive_settings_v_version_sidebar_modules" USING btree ("parent_id");
  CREATE INDEX "_archive_settings_v_created_at_idx" ON "_archive_settings_v" USING btree ("created_at");
  CREATE INDEX "_archive_settings_v_updated_at_idx" ON "_archive_settings_v" USING btree ("updated_at");
  CREATE INDEX "_post_settings_v_created_at_idx" ON "_post_settings_v" USING btree ("created_at");
  CREATE INDEX "_post_settings_v_updated_at_idx" ON "_post_settings_v" USING btree ("updated_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload_query_presets" CASCADE;
  DROP TABLE "payload_query_presets_rels" CASCADE;
  DROP TABLE "archive_settings_sidebar_modules" CASCADE;
  DROP TABLE "archive_settings" CASCADE;
  DROP TABLE "_archive_settings_v_version_sidebar_modules" CASCADE;
  DROP TABLE "_archive_settings_v" CASCADE;
  DROP TABLE "post_settings" CASCADE;
  DROP TABLE "_post_settings_v" CASCADE;
  DROP TYPE "public"."enum_payload_query_presets_access_read_constraint";
  DROP TYPE "public"."enum_payload_query_presets_access_update_constraint";
  DROP TYPE "public"."enum_payload_query_presets_access_delete_constraint";
  DROP TYPE "public"."enum_payload_query_presets_related_collection";
  DROP TYPE "public"."enum_archive_settings_sidebar_modules";
  DROP TYPE "public"."enum_archive_settings_default_layout";
  DROP TYPE "public"."enum_archive_settings_pagination_mode";
  DROP TYPE "public"."enum__archive_settings_v_version_sidebar_modules";
  DROP TYPE "public"."enum__archive_settings_v_version_default_layout";
  DROP TYPE "public"."enum__archive_settings_v_version_pagination_mode";
  DROP TYPE "public"."enum_post_settings_share_placement";
  DROP TYPE "public"."enum__post_settings_v_version_share_placement";`)
}
