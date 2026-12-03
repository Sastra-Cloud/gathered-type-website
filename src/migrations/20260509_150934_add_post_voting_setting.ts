import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "post_counters" ADD COLUMN "votes_up_imported" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_up_live" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_up_total" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_down_imported" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_down_live" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_down_total" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_score_imported" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_score_live" numeric DEFAULT 0;
  ALTER TABLE "post_counters" ADD COLUMN "votes_score_total" numeric DEFAULT 0;
  ALTER TABLE "post_settings" ADD COLUMN "show_voting" boolean DEFAULT true;
  ALTER TABLE "_post_settings_v" ADD COLUMN "version_show_voting" boolean DEFAULT true;
  CREATE INDEX "post_counters_votes_up_total_idx" ON "post_counters" USING btree ("votes_up_total");
  CREATE INDEX "post_counters_votes_down_total_idx" ON "post_counters" USING btree ("votes_down_total");
  CREATE INDEX "post_counters_votes_score_total_idx" ON "post_counters" USING btree ("votes_score_total");
  CREATE INDEX "votesScoreTotal_idx" ON "post_counters" USING btree ("votes_score_total");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "post_counters_votes_up_total_idx";
  DROP INDEX "post_counters_votes_down_total_idx";
  DROP INDEX "post_counters_votes_score_total_idx";
  DROP INDEX "votesScoreTotal_idx";
  ALTER TABLE "post_counters" DROP COLUMN "votes_up_imported";
  ALTER TABLE "post_counters" DROP COLUMN "votes_up_live";
  ALTER TABLE "post_counters" DROP COLUMN "votes_up_total";
  ALTER TABLE "post_counters" DROP COLUMN "votes_down_imported";
  ALTER TABLE "post_counters" DROP COLUMN "votes_down_live";
  ALTER TABLE "post_counters" DROP COLUMN "votes_down_total";
  ALTER TABLE "post_counters" DROP COLUMN "votes_score_imported";
  ALTER TABLE "post_counters" DROP COLUMN "votes_score_live";
  ALTER TABLE "post_counters" DROP COLUMN "votes_score_total";
  ALTER TABLE "post_settings" DROP COLUMN "show_voting";
  ALTER TABLE "_post_settings_v" DROP COLUMN "version_show_voting";`)
}
