import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    INSERT INTO "payload_query_presets" (
      "title",
      "is_shared",
      "access_read_constraint",
      "access_update_constraint",
      "access_delete_constraint",
      "where",
      "columns",
      "group_by",
      "related_collection",
      "is_temp",
      "updated_at",
      "created_at"
    )
    SELECT
      'Pending review',
      true,
      'everyone',
      'everyone',
      'everyone',
      '{"approved":{"equals":false}}'::jsonb,
      '[{"accessor":"approved","active":true},{"accessor":"post","active":true},{"accessor":"authorName","active":true},{"accessor":"authorEmail","active":true},{"accessor":"content","active":true},{"accessor":"createdAt","active":true}]'::jsonb,
      NULL,
      'comments',
      false,
      now(),
      now()
    WHERE NOT EXISTS (
      SELECT 1 FROM "payload_query_presets"
      WHERE "title" = 'Pending review' AND "related_collection" = 'comments'
    );

    INSERT INTO "payload_query_presets" (
      "title",
      "is_shared",
      "access_read_constraint",
      "access_update_constraint",
      "access_delete_constraint",
      "where",
      "columns",
      "group_by",
      "related_collection",
      "is_temp",
      "updated_at",
      "created_at"
    )
    SELECT
      'Recent approved',
      true,
      'everyone',
      'everyone',
      'everyone',
      '{"approved":{"equals":true}}'::jsonb,
      '[{"accessor":"approved","active":true},{"accessor":"post","active":true},{"accessor":"authorName","active":true},{"accessor":"content","active":true},{"accessor":"createdAt","active":true}]'::jsonb,
      NULL,
      'comments',
      false,
      now(),
      now()
    WHERE NOT EXISTS (
      SELECT 1 FROM "payload_query_presets"
      WHERE "title" = 'Recent approved' AND "related_collection" = 'comments'
    );

    INSERT INTO "payload_query_presets" (
      "title",
      "is_shared",
      "access_read_constraint",
      "access_update_constraint",
      "access_delete_constraint",
      "where",
      "columns",
      "group_by",
      "related_collection",
      "is_temp",
      "updated_at",
      "created_at"
    )
    SELECT
      'By post',
      true,
      'everyone',
      'everyone',
      'everyone',
      NULL,
      '[{"accessor":"approved","active":true},{"accessor":"post","active":true},{"accessor":"authorName","active":true},{"accessor":"content","active":true},{"accessor":"createdAt","active":true}]'::jsonb,
      'post',
      'comments',
      false,
      now(),
      now()
    WHERE NOT EXISTS (
      SELECT 1 FROM "payload_query_presets"
      WHERE "title" = 'By post' AND "related_collection" = 'comments'
    );
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DELETE FROM "payload_query_presets"
    WHERE "related_collection" = 'comments'
      AND "title" IN ('Pending review', 'Recent approved', 'By post');
  `)
}
