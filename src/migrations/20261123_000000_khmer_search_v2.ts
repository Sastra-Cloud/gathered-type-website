import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Search compares text with its invisible characters removed. Besides U+200B, Khmer text also
 * carries U+200C, U+200D, U+2060, U+FEFF and soft hyphens, and subscript ដ (U+17D2 U+178A) and
 * subscript ត (U+17D2 U+178F) look the same and are typed either way, so both become subscript ត.
 * The query gets the same treatment in `searchKeyKhmer`. Expression indexes on the function are
 * rebuilt so they hold the new form.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE OR REPLACE FUNCTION normalize_khmer_search(input_text TEXT)
    RETURNS TEXT AS $$
      SELECT CASE
        WHEN input_text IS NULL THEN NULL
        ELSE replace(
          translate(input_text, U&'\\200B\\200C\\200D\\2060\\FEFF\\00AD', ''),
          U&'\\17D2\\178A', U&'\\17D2\\178F'
        )
      END;
    $$ LANGUAGE SQL IMMUTABLE;

    DO $$
    BEGIN
      IF to_regclass('posts_title_khmer_trgm_idx') IS NOT NULL THEN
        REINDEX INDEX posts_title_khmer_trgm_idx;
      END IF;
      IF to_regclass('posts_excerpt_khmer_trgm_idx') IS NOT NULL THEN
        REINDEX INDEX posts_excerpt_khmer_trgm_idx;
      END IF;
    END $$;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    CREATE OR REPLACE FUNCTION normalize_khmer_search(input_text TEXT)
    RETURNS TEXT AS $$
      SELECT CASE
        WHEN input_text IS NULL THEN NULL
        ELSE replace(input_text, U&'\\200B', '')
      END;
    $$ LANGUAGE SQL IMMUTABLE;

    DO $$
    BEGIN
      IF to_regclass('posts_title_khmer_trgm_idx') IS NOT NULL THEN
        REINDEX INDEX posts_title_khmer_trgm_idx;
      END IF;
      IF to_regclass('posts_excerpt_khmer_trgm_idx') IS NOT NULL THEN
        REINDEX INDEX posts_excerpt_khmer_trgm_idx;
      END IF;
    END $$;
  `)
}
