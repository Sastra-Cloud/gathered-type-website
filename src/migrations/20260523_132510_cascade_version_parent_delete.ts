import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Flip the version tables' parent_id FK from ON DELETE SET NULL to ON DELETE
// CASCADE so deleting a posts/pages row removes its version chain too.
//
// Why this exists:
// During the WP migration we deleted and re-created posts a few times. The
// default SET NULL action left ~2,500 orphan rows in _posts_v with
// parent_id IS NULL. Those rows surface in the admin as "draft" entries with
// no real document behind them (URL paths like /admin/collections/posts/null)
// and made it hard to tell genuine drafts from leftover debug noise.
//
// CASCADE matches how the Payload admin's "delete document" button is
// conventionally expected to behave anyway: removing a doc removes its
// history. We do not preserve orphans because they're not addressable —
// nothing in the admin can ever reopen them once the parent post is gone.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "_posts_v"
      DROP CONSTRAINT IF EXISTS "_posts_v_parent_id_posts_id_fk";
    ALTER TABLE "_posts_v"
      ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "posts"("id") ON DELETE CASCADE;

    ALTER TABLE "_pages_v"
      DROP CONSTRAINT IF EXISTS "_pages_v_parent_id_pages_id_fk";
    ALTER TABLE "_pages_v"
      ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "pages"("id") ON DELETE CASCADE;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "_posts_v"
      DROP CONSTRAINT IF EXISTS "_posts_v_parent_id_posts_id_fk";
    ALTER TABLE "_posts_v"
      ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "posts"("id") ON DELETE SET NULL;

    ALTER TABLE "_pages_v"
      DROP CONSTRAINT IF EXISTS "_pages_v_parent_id_pages_id_fk";
    ALTER TABLE "_pages_v"
      ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "pages"("id") ON DELETE SET NULL;
  `)
}
