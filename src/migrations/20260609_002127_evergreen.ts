import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_evergreen_campaigns_platforms" AS ENUM('facebook', 'twitter', 'instagram');
  CREATE TYPE "public"."enum_evergreen_log_status" AS ENUM('pending', 'posted', 'partial', 'failed');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'evergreenPublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'collectEngagement';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'evergreenPublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'collectEngagement';
  CREATE TABLE "evergreen_campaigns_platforms" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_evergreen_campaigns_platforms",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "evergreen_campaigns" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"enabled" boolean DEFAULT false,
  	"caption_prefix" varchar,
  	"posts_per_day" numeric DEFAULT 2 NOT NULL,
  	"min_age_days" numeric DEFAULT 30,
  	"adaptive_timing" boolean DEFAULT true,
  	"window_start_hour" numeric DEFAULT 8,
  	"window_end_hour" numeric DEFAULT 20,
  	"current_cycle" numeric DEFAULT 1,
  	"posted_this_cycle" numeric DEFAULT 0,
  	"pool_size" numeric DEFAULT 0,
  	"last_posted_at" timestamp(3) with time zone,
  	"next_eligible_at" timestamp(3) with time zone,
  	"last_post_id_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "evergreen_campaigns_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" integer
  );
  
  CREATE TABLE "evergreen_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"campaign_id" integer NOT NULL,
  	"post_id" integer NOT NULL,
  	"cycle" numeric NOT NULL,
  	"posted_at" timestamp(3) with time zone NOT NULL,
  	"status" "enum_evergreen_log_status" DEFAULT 'pending',
  	"results" jsonb,
  	"caption_used" varchar,
  	"engagement_score" numeric DEFAULT 0,
  	"engagement" jsonb,
  	"engagement_collected_at" timestamp(3) with time zone,
  	"engagement_partial" boolean DEFAULT false,
  	"slot_hour" numeric,
  	"slot_weekday" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "posts" ADD COLUMN "social_exclude_from_evergreen" boolean DEFAULT false;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_exclude_from_evergreen" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "evergreen_campaigns_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "evergreen_log_id" integer;
  ALTER TABLE "evergreen_campaigns_platforms" ADD CONSTRAINT "evergreen_campaigns_platforms_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."evergreen_campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "evergreen_campaigns" ADD CONSTRAINT "evergreen_campaigns_last_post_id_id_posts_id_fk" FOREIGN KEY ("last_post_id_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evergreen_campaigns_rels" ADD CONSTRAINT "evergreen_campaigns_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."evergreen_campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "evergreen_campaigns_rels" ADD CONSTRAINT "evergreen_campaigns_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "evergreen_log" ADD CONSTRAINT "evergreen_log_campaign_id_evergreen_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."evergreen_campaigns"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "evergreen_log" ADD CONSTRAINT "evergreen_log_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "evergreen_campaigns_platforms_order_idx" ON "evergreen_campaigns_platforms" USING btree ("order");
  CREATE INDEX "evergreen_campaigns_platforms_parent_idx" ON "evergreen_campaigns_platforms" USING btree ("parent_id");
  CREATE INDEX "evergreen_campaigns_name_idx" ON "evergreen_campaigns" USING btree ("name");
  CREATE INDEX "evergreen_campaigns_enabled_idx" ON "evergreen_campaigns" USING btree ("enabled");
  CREATE INDEX "evergreen_campaigns_next_eligible_at_idx" ON "evergreen_campaigns" USING btree ("next_eligible_at");
  CREATE INDEX "evergreen_campaigns_last_post_id_idx" ON "evergreen_campaigns" USING btree ("last_post_id_id");
  CREATE INDEX "evergreen_campaigns_updated_at_idx" ON "evergreen_campaigns" USING btree ("updated_at");
  CREATE INDEX "evergreen_campaigns_created_at_idx" ON "evergreen_campaigns" USING btree ("created_at");
  CREATE INDEX "enabled_nextEligibleAt_idx" ON "evergreen_campaigns" USING btree ("enabled","next_eligible_at");
  CREATE INDEX "evergreen_campaigns_rels_order_idx" ON "evergreen_campaigns_rels" USING btree ("order");
  CREATE INDEX "evergreen_campaigns_rels_parent_idx" ON "evergreen_campaigns_rels" USING btree ("parent_id");
  CREATE INDEX "evergreen_campaigns_rels_path_idx" ON "evergreen_campaigns_rels" USING btree ("path");
  CREATE INDEX "evergreen_campaigns_rels_categories_id_idx" ON "evergreen_campaigns_rels" USING btree ("categories_id");
  CREATE INDEX "evergreen_log_campaign_idx" ON "evergreen_log" USING btree ("campaign_id");
  CREATE INDEX "evergreen_log_post_idx" ON "evergreen_log" USING btree ("post_id");
  CREATE INDEX "evergreen_log_cycle_idx" ON "evergreen_log" USING btree ("cycle");
  CREATE INDEX "evergreen_log_posted_at_idx" ON "evergreen_log" USING btree ("posted_at");
  CREATE INDEX "evergreen_log_status_idx" ON "evergreen_log" USING btree ("status");
  CREATE INDEX "evergreen_log_engagement_score_idx" ON "evergreen_log" USING btree ("engagement_score");
  CREATE INDEX "evergreen_log_engagement_collected_at_idx" ON "evergreen_log" USING btree ("engagement_collected_at");
  CREATE INDEX "evergreen_log_slot_hour_idx" ON "evergreen_log" USING btree ("slot_hour");
  CREATE INDEX "evergreen_log_updated_at_idx" ON "evergreen_log" USING btree ("updated_at");
  CREATE INDEX "evergreen_log_created_at_idx" ON "evergreen_log" USING btree ("created_at");
  CREATE UNIQUE INDEX "campaign_post_cycle_idx" ON "evergreen_log" USING btree ("campaign_id","post_id","cycle");
  CREATE INDEX "campaign_postedAt_idx" ON "evergreen_log" USING btree ("campaign_id","posted_at");
  CREATE INDEX "campaign_cycle_idx" ON "evergreen_log" USING btree ("campaign_id","cycle");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_evergreen_campaigns_fk" FOREIGN KEY ("evergreen_campaigns_id") REFERENCES "public"."evergreen_campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_evergreen_log_fk" FOREIGN KEY ("evergreen_log_id") REFERENCES "public"."evergreen_log"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "posts_social_social_exclude_from_evergreen_idx" ON "posts" USING btree ("social_exclude_from_evergreen");
  CREATE INDEX "_posts_v_version_social_version_social_exclude_from_ever_idx" ON "_posts_v" USING btree ("version_social_exclude_from_evergreen");
  CREATE INDEX "payload_locked_documents_rels_evergreen_campaigns_id_idx" ON "payload_locked_documents_rels" USING btree ("evergreen_campaigns_id");
  CREATE INDEX "payload_locked_documents_rels_evergreen_log_id_idx" ON "payload_locked_documents_rels" USING btree ("evergreen_log_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "evergreen_campaigns_platforms" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "evergreen_campaigns" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "evergreen_campaigns_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "evergreen_log" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "evergreen_campaigns_platforms" CASCADE;
  DROP TABLE "evergreen_campaigns" CASCADE;
  DROP TABLE "evergreen_campaigns_rels" CASCADE;
  DROP TABLE "evergreen_log" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_evergreen_campaigns_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_evergreen_log_fk";
  
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'publishScheduledPost', 'generateShareImage', 'socialPublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'publishScheduledPost', 'generateShareImage', 'socialPublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "posts_social_social_exclude_from_evergreen_idx";
  DROP INDEX "_posts_v_version_social_version_social_exclude_from_ever_idx";
  DROP INDEX "payload_locked_documents_rels_evergreen_campaigns_id_idx";
  DROP INDEX "payload_locked_documents_rels_evergreen_log_id_idx";
  ALTER TABLE "posts" DROP COLUMN "social_exclude_from_evergreen";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_exclude_from_evergreen";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "evergreen_campaigns_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "evergreen_log_id";
  DROP TYPE "public"."enum_evergreen_campaigns_platforms";
  DROP TYPE "public"."enum_evergreen_log_status";`)
}
