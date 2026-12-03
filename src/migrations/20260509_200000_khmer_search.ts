import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE EXTENSION IF NOT EXISTS pg_trgm;

    -- Strip U+200B (zero-width space) so search ignores invisible word
    -- boundaries that Khmer editors and IMEs sprinkle into stored text.
    -- IMMUTABLE is required for the expression to be index-able.
    CREATE OR REPLACE FUNCTION normalize_khmer_search(input_text TEXT)
    RETURNS TEXT AS $$
      SELECT CASE
        WHEN input_text IS NULL THEN NULL
        ELSE replace(input_text, U&'\\200B', '')
      END;
    $$ LANGUAGE SQL IMMUTABLE;

    CREATE INDEX IF NOT EXISTS posts_title_khmer_trgm_idx
      ON posts USING GIN (normalize_khmer_search(title) gin_trgm_ops);

    CREATE INDEX IF NOT EXISTS posts_excerpt_khmer_trgm_idx
      ON posts USING GIN (normalize_khmer_search(excerpt) gin_trgm_ops);
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS posts_excerpt_khmer_trgm_idx;
    DROP INDEX IF EXISTS posts_title_khmer_trgm_idx;
    DROP FUNCTION IF EXISTS normalize_khmer_search(TEXT);
  `)
}
