import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_posts_post_format" AS ENUM('standard', 'link', 'video', 'gallery', 'quote', 'audio', 'image', 'aside', 'status', 'chat');
  CREATE TYPE "public"."enum_posts_featured_video_provider" AS ENUM('youtube', 'vimeo', 'facebook', 'other');
  CREATE TYPE "public"."enum_posts_layout_layout_variant" AS ENUM('default', 'classic', 'wide', 'no-sidebar');
  CREATE TYPE "public"."enum_posts_layout_featured_media_style" AS ENUM('standard', 'wide', 'hidden');
  CREATE TYPE "public"."enum__posts_v_version_post_format" AS ENUM('standard', 'link', 'video', 'gallery', 'quote', 'audio', 'image', 'aside', 'status', 'chat');
  CREATE TYPE "public"."enum__posts_v_version_featured_video_provider" AS ENUM('youtube', 'vimeo', 'facebook', 'other');
  CREATE TYPE "public"."enum__posts_v_version_layout_layout_variant" AS ENUM('default', 'classic', 'wide', 'no-sidebar');
  CREATE TYPE "public"."enum__posts_v_version_layout_featured_media_style" AS ENUM('standard', 'wide', 'hidden');
  CREATE TYPE "public"."enum_categories_layout" AS ENUM('default', 'grid', 'list', 'sidebar');
  CREATE TYPE "public"."enum_tags_layout" AS ENUM('default', 'grid', 'list', 'sidebar');
  CREATE TYPE "public"."enum_reactions_reaction_type" AS ENUM('win', 'omg', 'cry', 'wtf', 'lol', 'cute', 'geeky', 'love', 'angry');
  CREATE TYPE "public"."enum_payload_folders_folder_type" AS ENUM('media');
  CREATE TABLE "categories_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer
  );
  
  CREATE TABLE "tags_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer
  );
  
  CREATE TABLE "post_counters" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"post_id" integer NOT NULL,
  	"views_imported" numeric DEFAULT 0,
  	"views_live" numeric DEFAULT 0,
  	"views_total" numeric DEFAULT 0,
  	"shares_imported" numeric DEFAULT 0,
  	"shares_live" numeric DEFAULT 0,
  	"shares_total" numeric DEFAULT 0,
  	"comments_imported" numeric DEFAULT 0,
  	"comments_live" numeric DEFAULT 0,
  	"comments_total" numeric DEFAULT 0,
  	"reactions_imported_win" numeric DEFAULT 0,
  	"reactions_imported_omg" numeric DEFAULT 0,
  	"reactions_imported_cry" numeric DEFAULT 0,
  	"reactions_imported_wtf" numeric DEFAULT 0,
  	"reactions_imported_lol" numeric DEFAULT 0,
  	"reactions_imported_cute" numeric DEFAULT 0,
  	"reactions_imported_geeky" numeric DEFAULT 0,
  	"reactions_imported_love" numeric DEFAULT 0,
  	"reactions_imported_angry" numeric DEFAULT 0,
  	"reactions_live_win" numeric DEFAULT 0,
  	"reactions_live_omg" numeric DEFAULT 0,
  	"reactions_live_cry" numeric DEFAULT 0,
  	"reactions_live_wtf" numeric DEFAULT 0,
  	"reactions_live_lol" numeric DEFAULT 0,
  	"reactions_live_cute" numeric DEFAULT 0,
  	"reactions_live_geeky" numeric DEFAULT 0,
  	"reactions_live_love" numeric DEFAULT 0,
  	"reactions_live_angry" numeric DEFAULT 0,
  	"reactions_total_win" numeric DEFAULT 0,
  	"reactions_total_omg" numeric DEFAULT 0,
  	"reactions_total_cry" numeric DEFAULT 0,
  	"reactions_total_wtf" numeric DEFAULT 0,
  	"reactions_total_lol" numeric DEFAULT 0,
  	"reactions_total_cute" numeric DEFAULT 0,
  	"reactions_total_geeky" numeric DEFAULT 0,
  	"reactions_total_love" numeric DEFAULT 0,
  	"reactions_total_angry" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "post_counter_days" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"post_id" integer NOT NULL,
  	"date_key" varchar NOT NULL,
  	"views" numeric DEFAULT 0,
  	"shares" numeric DEFAULT 0,
  	"comments" numeric DEFAULT 0,
  	"reactions_win" numeric DEFAULT 0,
  	"reactions_omg" numeric DEFAULT 0,
  	"reactions_cry" numeric DEFAULT 0,
  	"reactions_wtf" numeric DEFAULT 0,
  	"reactions_lol" numeric DEFAULT 0,
  	"reactions_cute" numeric DEFAULT 0,
  	"reactions_geeky" numeric DEFAULT 0,
  	"reactions_love" numeric DEFAULT 0,
  	"reactions_angry" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"post_id" integer NOT NULL,
  	"reaction_type" "enum_reactions_reaction_type" NOT NULL,
  	"visitor_hash" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_folders_folder_type" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_payload_folders_folder_type",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload_folders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"folder_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "media" ADD COLUMN "folder_id" integer;
  ALTER TABLE "media" ADD COLUMN "sizes_wide_card_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_wide_card_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_wide_card_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_wide_card_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_wide_card_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_wide_card_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_article_hero_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_article_hero_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_article_hero_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_article_hero_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_article_hero_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_article_hero_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_social_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_social_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_social_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_social_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_social_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_social_filename" varchar;
  ALTER TABLE "posts" ADD COLUMN "subtitle" varchar;
  ALTER TABLE "posts" ADD COLUMN "post_format" "enum_posts_post_format" DEFAULT 'standard';
  ALTER TABLE "posts" ADD COLUMN "image_credit" varchar;
  ALTER TABLE "posts" ADD COLUMN "featured_video_provider" "enum_posts_featured_video_provider";
  ALTER TABLE "posts" ADD COLUMN "featured_video_url" varchar;
  ALTER TABLE "posts" ADD COLUMN "featured_video_embed_code" varchar;
  ALTER TABLE "posts" ADD COLUMN "featured_video_poster_image_id" integer;
  ALTER TABLE "posts" ADD COLUMN "featured_video_transcript" varchar;
  ALTER TABLE "posts" ADD COLUMN "external_url_url" varchar;
  ALTER TABLE "posts" ADD COLUMN "external_url_display_domain" varchar;
  ALTER TABLE "posts" ADD COLUMN "external_url_cta_label" varchar;
  ALTER TABLE "posts" ADD COLUMN "external_url_open_in_new_tab" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "external_url_nofollow" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "layout_layout_variant" "enum_posts_layout_layout_variant" DEFAULT 'default';
  ALTER TABLE "posts" ADD COLUMN "layout_featured_media_style" "enum_posts_layout_featured_media_style" DEFAULT 'standard';
  ALTER TABLE "posts" ADD COLUMN "layout_show_sidebar" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "layout_show_engagement" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "flags_is_featured" boolean DEFAULT false;
  ALTER TABLE "posts" ADD COLUMN "flags_is_hot" boolean DEFAULT false;
  ALTER TABLE "posts" ADD COLUMN "flags_is_popular" boolean DEFAULT false;
  ALTER TABLE "posts" ADD COLUMN "flags_is_trending" boolean DEFAULT false;
  ALTER TABLE "posts" ADD COLUMN "reading_time" numeric;
  ALTER TABLE "posts" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "posts_rels" ADD COLUMN "media_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_subtitle" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_post_format" "enum__posts_v_version_post_format" DEFAULT 'standard';
  ALTER TABLE "_posts_v" ADD COLUMN "version_image_credit" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_featured_video_provider" "enum__posts_v_version_featured_video_provider";
  ALTER TABLE "_posts_v" ADD COLUMN "version_featured_video_url" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_featured_video_embed_code" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_featured_video_poster_image_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_featured_video_transcript" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_external_url_url" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_external_url_display_domain" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_external_url_cta_label" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_external_url_open_in_new_tab" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_external_url_nofollow" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_layout_layout_variant" "enum__posts_v_version_layout_layout_variant" DEFAULT 'default';
  ALTER TABLE "_posts_v" ADD COLUMN "version_layout_featured_media_style" "enum__posts_v_version_layout_featured_media_style" DEFAULT 'standard';
  ALTER TABLE "_posts_v" ADD COLUMN "version_layout_show_sidebar" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_layout_show_engagement" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_flags_is_featured" boolean DEFAULT false;
  ALTER TABLE "_posts_v" ADD COLUMN "version_flags_is_hot" boolean DEFAULT false;
  ALTER TABLE "_posts_v" ADD COLUMN "version_flags_is_popular" boolean DEFAULT false;
  ALTER TABLE "_posts_v" ADD COLUMN "version_flags_is_trending" boolean DEFAULT false;
  ALTER TABLE "_posts_v" ADD COLUMN "version_reading_time" numeric;
  ALTER TABLE "_posts_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_posts_v_rels" ADD COLUMN "media_id" integer;
  ALTER TABLE "pages" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_pages_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "categories" ADD COLUMN "image_id" integer;
  ALTER TABLE "categories" ADD COLUMN "layout" "enum_categories_layout";
  ALTER TABLE "categories" ADD COLUMN "show_in_primary_nav" boolean DEFAULT false;
  ALTER TABLE "categories" ADD COLUMN "nav_order" numeric;
  ALTER TABLE "tags" ADD COLUMN "description" varchar;
  ALTER TABLE "tags" ADD COLUMN "image_id" integer;
  ALTER TABLE "tags" ADD COLUMN "layout" "enum_tags_layout";
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_counters_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_counter_days_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reactions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "payload_folders_id" integer;
  ALTER TABLE "categories_rels" ADD CONSTRAINT "categories_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories_rels" ADD CONSTRAINT "categories_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tags_rels" ADD CONSTRAINT "tags_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tags_rels" ADD CONSTRAINT "tags_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "post_counters" ADD CONSTRAINT "post_counters_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "post_counter_days" ADD CONSTRAINT "post_counter_days_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reactions" ADD CONSTRAINT "reactions_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_folders_folder_type" ADD CONSTRAINT "payload_folders_folder_type_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_folders" ADD CONSTRAINT "payload_folders_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "categories_rels_order_idx" ON "categories_rels" USING btree ("order");
  CREATE INDEX "categories_rels_parent_idx" ON "categories_rels" USING btree ("parent_id");
  CREATE INDEX "categories_rels_path_idx" ON "categories_rels" USING btree ("path");
  CREATE INDEX "categories_rels_posts_id_idx" ON "categories_rels" USING btree ("posts_id");
  CREATE INDEX "tags_rels_order_idx" ON "tags_rels" USING btree ("order");
  CREATE INDEX "tags_rels_parent_idx" ON "tags_rels" USING btree ("parent_id");
  CREATE INDEX "tags_rels_path_idx" ON "tags_rels" USING btree ("path");
  CREATE INDEX "tags_rels_posts_id_idx" ON "tags_rels" USING btree ("posts_id");
  CREATE UNIQUE INDEX "post_counters_post_idx" ON "post_counters" USING btree ("post_id");
  CREATE INDEX "post_counters_views_total_idx" ON "post_counters" USING btree ("views_total");
  CREATE INDEX "post_counters_shares_total_idx" ON "post_counters" USING btree ("shares_total");
  CREATE INDEX "post_counters_comments_total_idx" ON "post_counters" USING btree ("comments_total");
  CREATE INDEX "post_counters_updated_at_idx" ON "post_counters" USING btree ("updated_at");
  CREATE INDEX "post_counters_created_at_idx" ON "post_counters" USING btree ("created_at");
  CREATE UNIQUE INDEX "post_idx" ON "post_counters" USING btree ("post_id");
  CREATE INDEX "viewsTotal_idx" ON "post_counters" USING btree ("views_total");
  CREATE INDEX "commentsTotal_idx" ON "post_counters" USING btree ("comments_total");
  CREATE INDEX "sharesTotal_idx" ON "post_counters" USING btree ("shares_total");
  CREATE INDEX "post_counter_days_post_idx" ON "post_counter_days" USING btree ("post_id");
  CREATE INDEX "post_counter_days_date_key_idx" ON "post_counter_days" USING btree ("date_key");
  CREATE INDEX "post_counter_days_views_idx" ON "post_counter_days" USING btree ("views");
  CREATE INDEX "post_counter_days_shares_idx" ON "post_counter_days" USING btree ("shares");
  CREATE INDEX "post_counter_days_comments_idx" ON "post_counter_days" USING btree ("comments");
  CREATE INDEX "post_counter_days_updated_at_idx" ON "post_counter_days" USING btree ("updated_at");
  CREATE INDEX "post_counter_days_created_at_idx" ON "post_counter_days" USING btree ("created_at");
  CREATE UNIQUE INDEX "post_dateKey_idx" ON "post_counter_days" USING btree ("post_id","date_key");
  CREATE INDEX "dateKey_views_idx" ON "post_counter_days" USING btree ("date_key","views");
  CREATE INDEX "dateKey_comments_idx" ON "post_counter_days" USING btree ("date_key","comments");
  CREATE INDEX "dateKey_shares_idx" ON "post_counter_days" USING btree ("date_key","shares");
  CREATE INDEX "reactions_post_idx" ON "reactions" USING btree ("post_id");
  CREATE INDEX "reactions_reaction_type_idx" ON "reactions" USING btree ("reaction_type");
  CREATE INDEX "reactions_visitor_hash_idx" ON "reactions" USING btree ("visitor_hash");
  CREATE INDEX "reactions_expires_at_idx" ON "reactions" USING btree ("expires_at");
  CREATE INDEX "reactions_updated_at_idx" ON "reactions" USING btree ("updated_at");
  CREATE INDEX "reactions_created_at_idx" ON "reactions" USING btree ("created_at");
  CREATE UNIQUE INDEX "post_reactionType_visitorHash_idx" ON "reactions" USING btree ("post_id","reaction_type","visitor_hash");
  CREATE INDEX "expiresAt_idx" ON "reactions" USING btree ("expires_at");
  CREATE INDEX "payload_folders_folder_type_order_idx" ON "payload_folders_folder_type" USING btree ("order");
  CREATE INDEX "payload_folders_folder_type_parent_idx" ON "payload_folders_folder_type" USING btree ("parent_id");
  CREATE INDEX "payload_folders_name_idx" ON "payload_folders" USING btree ("name");
  CREATE INDEX "payload_folders_folder_idx" ON "payload_folders" USING btree ("folder_id");
  CREATE INDEX "payload_folders_updated_at_idx" ON "payload_folders" USING btree ("updated_at");
  CREATE INDEX "payload_folders_created_at_idx" ON "payload_folders" USING btree ("created_at");
  ALTER TABLE "media" ADD CONSTRAINT "media_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_featured_video_poster_image_id_media_id_fk" FOREIGN KEY ("featured_video_poster_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_featured_video_poster_image_id_media_id_fk" FOREIGN KEY ("version_featured_video_poster_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tags" ADD CONSTRAINT "tags_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_counters_fk" FOREIGN KEY ("post_counters_id") REFERENCES "public"."post_counters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_counter_days_fk" FOREIGN KEY ("post_counter_days_id") REFERENCES "public"."post_counter_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reactions_fk" FOREIGN KEY ("reactions_id") REFERENCES "public"."reactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payload_folders_fk" FOREIGN KEY ("payload_folders_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "media_folder_idx" ON "media" USING btree ("folder_id");
  CREATE INDEX "media_sizes_wide_card_sizes_wide_card_filename_idx" ON "media" USING btree ("sizes_wide_card_filename");
  CREATE INDEX "media_sizes_article_hero_sizes_article_hero_filename_idx" ON "media" USING btree ("sizes_article_hero_filename");
  CREATE INDEX "media_sizes_social_sizes_social_filename_idx" ON "media" USING btree ("sizes_social_filename");
  CREATE INDEX "posts_post_format_idx" ON "posts" USING btree ("post_format");
  CREATE INDEX "posts_featured_video_featured_video_poster_image_idx" ON "posts" USING btree ("featured_video_poster_image_id");
  CREATE INDEX "posts_flags_flags_is_featured_idx" ON "posts" USING btree ("flags_is_featured");
  CREATE INDEX "posts_flags_flags_is_hot_idx" ON "posts" USING btree ("flags_is_hot");
  CREATE INDEX "posts_flags_flags_is_popular_idx" ON "posts" USING btree ("flags_is_popular");
  CREATE INDEX "posts_flags_flags_is_trending_idx" ON "posts" USING btree ("flags_is_trending");
  CREATE INDEX "posts_deleted_at_idx" ON "posts" USING btree ("deleted_at");
  CREATE INDEX "_status_publishedAt_idx" ON "posts" USING btree ("_status","published_at");
  CREATE INDEX "_status_slug_idx" ON "posts" USING btree ("_status","slug");
  CREATE INDEX "posts_rels_media_id_idx" ON "posts_rels" USING btree ("media_id");
  CREATE INDEX "_posts_v_version_version_post_format_idx" ON "_posts_v" USING btree ("version_post_format");
  CREATE INDEX "_posts_v_version_featured_video_version_featured_video_p_idx" ON "_posts_v" USING btree ("version_featured_video_poster_image_id");
  CREATE INDEX "_posts_v_version_flags_version_flags_is_featured_idx" ON "_posts_v" USING btree ("version_flags_is_featured");
  CREATE INDEX "_posts_v_version_flags_version_flags_is_hot_idx" ON "_posts_v" USING btree ("version_flags_is_hot");
  CREATE INDEX "_posts_v_version_flags_version_flags_is_popular_idx" ON "_posts_v" USING btree ("version_flags_is_popular");
  CREATE INDEX "_posts_v_version_flags_version_flags_is_trending_idx" ON "_posts_v" USING btree ("version_flags_is_trending");
  CREATE INDEX "_posts_v_version_version_deleted_at_idx" ON "_posts_v" USING btree ("version_deleted_at");
  CREATE INDEX "version__status_version_publishedAt_idx" ON "_posts_v" USING btree ("version__status","version_published_at");
  CREATE INDEX "version__status_version_slug_idx" ON "_posts_v" USING btree ("version__status","version_slug");
  CREATE INDEX "_posts_v_rels_media_id_idx" ON "_posts_v_rels" USING btree ("media_id");
  CREATE INDEX "pages_deleted_at_idx" ON "pages" USING btree ("deleted_at");
  CREATE INDEX "_pages_v_version_version_deleted_at_idx" ON "_pages_v" USING btree ("version_deleted_at");
  CREATE INDEX "categories_image_idx" ON "categories" USING btree ("image_id");
  CREATE INDEX "categories_show_in_primary_nav_idx" ON "categories" USING btree ("show_in_primary_nav");
  CREATE INDEX "categories_nav_order_idx" ON "categories" USING btree ("nav_order");
  CREATE INDEX "tags_image_idx" ON "tags" USING btree ("image_id");
  CREATE INDEX "payload_locked_documents_rels_post_counters_id_idx" ON "payload_locked_documents_rels" USING btree ("post_counters_id");
  CREATE INDEX "payload_locked_documents_rels_post_counter_days_id_idx" ON "payload_locked_documents_rels" USING btree ("post_counter_days_id");
  CREATE INDEX "payload_locked_documents_rels_reactions_id_idx" ON "payload_locked_documents_rels" USING btree ("reactions_id");
  CREATE INDEX "payload_locked_documents_rels_payload_folders_id_idx" ON "payload_locked_documents_rels" USING btree ("payload_folders_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "categories_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tags_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "post_counters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "post_counter_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_folders_folder_type" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_folders" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "categories_rels" CASCADE;
  DROP TABLE "tags_rels" CASCADE;
  DROP TABLE "post_counters" CASCADE;
  DROP TABLE "post_counter_days" CASCADE;
  DROP TABLE "reactions" CASCADE;
  DROP TABLE "payload_folders_folder_type" CASCADE;
  DROP TABLE "payload_folders" CASCADE;
  ALTER TABLE "media" DROP CONSTRAINT "media_folder_id_payload_folders_id_fk";
  
  ALTER TABLE "posts" DROP CONSTRAINT "posts_featured_video_poster_image_id_media_id_fk";
  
  ALTER TABLE "posts_rels" DROP CONSTRAINT "posts_rels_media_fk";
  
  ALTER TABLE "_posts_v" DROP CONSTRAINT "_posts_v_version_featured_video_poster_image_id_media_id_fk";
  
  ALTER TABLE "_posts_v_rels" DROP CONSTRAINT "_posts_v_rels_media_fk";
  
  ALTER TABLE "categories" DROP CONSTRAINT "categories_image_id_media_id_fk";
  
  ALTER TABLE "tags" DROP CONSTRAINT "tags_image_id_media_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_post_counters_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_post_counter_days_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_reactions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_payload_folders_fk";
  
  DROP INDEX "media_folder_idx";
  DROP INDEX "media_sizes_wide_card_sizes_wide_card_filename_idx";
  DROP INDEX "media_sizes_article_hero_sizes_article_hero_filename_idx";
  DROP INDEX "media_sizes_social_sizes_social_filename_idx";
  DROP INDEX "posts_post_format_idx";
  DROP INDEX "posts_featured_video_featured_video_poster_image_idx";
  DROP INDEX "posts_flags_flags_is_featured_idx";
  DROP INDEX "posts_flags_flags_is_hot_idx";
  DROP INDEX "posts_flags_flags_is_popular_idx";
  DROP INDEX "posts_flags_flags_is_trending_idx";
  DROP INDEX "posts_deleted_at_idx";
  DROP INDEX "_status_publishedAt_idx";
  DROP INDEX "_status_slug_idx";
  DROP INDEX "posts_rels_media_id_idx";
  DROP INDEX "_posts_v_version_version_post_format_idx";
  DROP INDEX "_posts_v_version_featured_video_version_featured_video_p_idx";
  DROP INDEX "_posts_v_version_flags_version_flags_is_featured_idx";
  DROP INDEX "_posts_v_version_flags_version_flags_is_hot_idx";
  DROP INDEX "_posts_v_version_flags_version_flags_is_popular_idx";
  DROP INDEX "_posts_v_version_flags_version_flags_is_trending_idx";
  DROP INDEX "_posts_v_version_version_deleted_at_idx";
  DROP INDEX "version__status_version_publishedAt_idx";
  DROP INDEX "version__status_version_slug_idx";
  DROP INDEX "_posts_v_rels_media_id_idx";
  DROP INDEX "pages_deleted_at_idx";
  DROP INDEX "_pages_v_version_version_deleted_at_idx";
  DROP INDEX "categories_image_idx";
  DROP INDEX "categories_show_in_primary_nav_idx";
  DROP INDEX "categories_nav_order_idx";
  DROP INDEX "tags_image_idx";
  DROP INDEX "payload_locked_documents_rels_post_counters_id_idx";
  DROP INDEX "payload_locked_documents_rels_post_counter_days_id_idx";
  DROP INDEX "payload_locked_documents_rels_reactions_id_idx";
  DROP INDEX "payload_locked_documents_rels_payload_folders_id_idx";
  ALTER TABLE "media" DROP COLUMN "folder_id";
  ALTER TABLE "media" DROP COLUMN "sizes_wide_card_url";
  ALTER TABLE "media" DROP COLUMN "sizes_wide_card_width";
  ALTER TABLE "media" DROP COLUMN "sizes_wide_card_height";
  ALTER TABLE "media" DROP COLUMN "sizes_wide_card_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_wide_card_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_wide_card_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_article_hero_url";
  ALTER TABLE "media" DROP COLUMN "sizes_article_hero_width";
  ALTER TABLE "media" DROP COLUMN "sizes_article_hero_height";
  ALTER TABLE "media" DROP COLUMN "sizes_article_hero_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_article_hero_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_article_hero_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_social_url";
  ALTER TABLE "media" DROP COLUMN "sizes_social_width";
  ALTER TABLE "media" DROP COLUMN "sizes_social_height";
  ALTER TABLE "media" DROP COLUMN "sizes_social_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_social_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_social_filename";
  ALTER TABLE "posts" DROP COLUMN "subtitle";
  ALTER TABLE "posts" DROP COLUMN "post_format";
  ALTER TABLE "posts" DROP COLUMN "image_credit";
  ALTER TABLE "posts" DROP COLUMN "featured_video_provider";
  ALTER TABLE "posts" DROP COLUMN "featured_video_url";
  ALTER TABLE "posts" DROP COLUMN "featured_video_embed_code";
  ALTER TABLE "posts" DROP COLUMN "featured_video_poster_image_id";
  ALTER TABLE "posts" DROP COLUMN "featured_video_transcript";
  ALTER TABLE "posts" DROP COLUMN "external_url_url";
  ALTER TABLE "posts" DROP COLUMN "external_url_display_domain";
  ALTER TABLE "posts" DROP COLUMN "external_url_cta_label";
  ALTER TABLE "posts" DROP COLUMN "external_url_open_in_new_tab";
  ALTER TABLE "posts" DROP COLUMN "external_url_nofollow";
  ALTER TABLE "posts" DROP COLUMN "layout_layout_variant";
  ALTER TABLE "posts" DROP COLUMN "layout_featured_media_style";
  ALTER TABLE "posts" DROP COLUMN "layout_show_sidebar";
  ALTER TABLE "posts" DROP COLUMN "layout_show_engagement";
  ALTER TABLE "posts" DROP COLUMN "flags_is_featured";
  ALTER TABLE "posts" DROP COLUMN "flags_is_hot";
  ALTER TABLE "posts" DROP COLUMN "flags_is_popular";
  ALTER TABLE "posts" DROP COLUMN "flags_is_trending";
  ALTER TABLE "posts" DROP COLUMN "reading_time";
  ALTER TABLE "posts" DROP COLUMN "deleted_at";
  ALTER TABLE "posts_rels" DROP COLUMN "media_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_subtitle";
  ALTER TABLE "_posts_v" DROP COLUMN "version_post_format";
  ALTER TABLE "_posts_v" DROP COLUMN "version_image_credit";
  ALTER TABLE "_posts_v" DROP COLUMN "version_featured_video_provider";
  ALTER TABLE "_posts_v" DROP COLUMN "version_featured_video_url";
  ALTER TABLE "_posts_v" DROP COLUMN "version_featured_video_embed_code";
  ALTER TABLE "_posts_v" DROP COLUMN "version_featured_video_poster_image_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_featured_video_transcript";
  ALTER TABLE "_posts_v" DROP COLUMN "version_external_url_url";
  ALTER TABLE "_posts_v" DROP COLUMN "version_external_url_display_domain";
  ALTER TABLE "_posts_v" DROP COLUMN "version_external_url_cta_label";
  ALTER TABLE "_posts_v" DROP COLUMN "version_external_url_open_in_new_tab";
  ALTER TABLE "_posts_v" DROP COLUMN "version_external_url_nofollow";
  ALTER TABLE "_posts_v" DROP COLUMN "version_layout_layout_variant";
  ALTER TABLE "_posts_v" DROP COLUMN "version_layout_featured_media_style";
  ALTER TABLE "_posts_v" DROP COLUMN "version_layout_show_sidebar";
  ALTER TABLE "_posts_v" DROP COLUMN "version_layout_show_engagement";
  ALTER TABLE "_posts_v" DROP COLUMN "version_flags_is_featured";
  ALTER TABLE "_posts_v" DROP COLUMN "version_flags_is_hot";
  ALTER TABLE "_posts_v" DROP COLUMN "version_flags_is_popular";
  ALTER TABLE "_posts_v" DROP COLUMN "version_flags_is_trending";
  ALTER TABLE "_posts_v" DROP COLUMN "version_reading_time";
  ALTER TABLE "_posts_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "_posts_v_rels" DROP COLUMN "media_id";
  ALTER TABLE "pages" DROP COLUMN "deleted_at";
  ALTER TABLE "_pages_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "categories" DROP COLUMN "image_id";
  ALTER TABLE "categories" DROP COLUMN "layout";
  ALTER TABLE "categories" DROP COLUMN "show_in_primary_nav";
  ALTER TABLE "categories" DROP COLUMN "nav_order";
  ALTER TABLE "tags" DROP COLUMN "description";
  ALTER TABLE "tags" DROP COLUMN "image_id";
  ALTER TABLE "tags" DROP COLUMN "layout";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_counters_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_counter_days_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reactions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "payload_folders_id";
  DROP TYPE "public"."enum_posts_post_format";
  DROP TYPE "public"."enum_posts_featured_video_provider";
  DROP TYPE "public"."enum_posts_layout_layout_variant";
  DROP TYPE "public"."enum_posts_layout_featured_media_style";
  DROP TYPE "public"."enum__posts_v_version_post_format";
  DROP TYPE "public"."enum__posts_v_version_featured_video_provider";
  DROP TYPE "public"."enum__posts_v_version_layout_layout_variant";
  DROP TYPE "public"."enum__posts_v_version_layout_featured_media_style";
  DROP TYPE "public"."enum_categories_layout";
  DROP TYPE "public"."enum_tags_layout";
  DROP TYPE "public"."enum_reactions_reaction_type";
  DROP TYPE "public"."enum_payload_folders_folder_type";`)
}
