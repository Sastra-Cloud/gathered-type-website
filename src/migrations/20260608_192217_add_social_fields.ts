import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'generateShareImage';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'socialPublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'generateShareImage';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'socialPublish';
  ALTER TABLE "posts" ADD COLUMN "social_share_image_id" integer;
  ALTER TABLE "posts" ADD COLUMN "social_share_image_hash" varchar;
  ALTER TABLE "posts" ADD COLUMN "social_facebook_enabled" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "social_twitter_enabled" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "social_instagram_enabled" boolean DEFAULT true;
  ALTER TABLE "posts" ADD COLUMN "social_caption" varchar;
  ALTER TABLE "posts" ADD COLUMN "social_results" jsonb;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_share_image_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_share_image_hash" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_facebook_enabled" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_twitter_enabled" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_instagram_enabled" boolean DEFAULT true;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_caption" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_social_results" jsonb;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_social_share_image_id_media_id_fk" FOREIGN KEY ("social_share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_social_share_image_id_media_id_fk" FOREIGN KEY ("version_social_share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "posts_social_social_share_image_idx" ON "posts" USING btree ("social_share_image_id");
  CREATE INDEX "_posts_v_version_social_version_social_share_image_idx" ON "_posts_v" USING btree ("version_social_share_image_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" DROP CONSTRAINT "posts_social_share_image_id_media_id_fk";
  
  ALTER TABLE "_posts_v" DROP CONSTRAINT "_posts_v_version_social_share_image_id_media_id_fk";
  
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'publishScheduledPost');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'publishScheduledPost');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "posts_social_social_share_image_idx";
  DROP INDEX "_posts_v_version_social_version_social_share_image_idx";
  ALTER TABLE "posts" DROP COLUMN "social_share_image_id";
  ALTER TABLE "posts" DROP COLUMN "social_share_image_hash";
  ALTER TABLE "posts" DROP COLUMN "social_facebook_enabled";
  ALTER TABLE "posts" DROP COLUMN "social_twitter_enabled";
  ALTER TABLE "posts" DROP COLUMN "social_instagram_enabled";
  ALTER TABLE "posts" DROP COLUMN "social_caption";
  ALTER TABLE "posts" DROP COLUMN "social_results";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_share_image_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_share_image_hash";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_facebook_enabled";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_twitter_enabled";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_instagram_enabled";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_caption";
  ALTER TABLE "_posts_v" DROP COLUMN "version_social_results";`)
}
