import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE "post_downloads" (
      "id" serial PRIMARY KEY NOT NULL,
      "post_id" integer NOT NULL,
      "file_id" integer NOT NULL,
      "label" varchar NOT NULL,
      "downloads_imported" numeric DEFAULT 0,
      "downloads_live" numeric DEFAULT 0,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "post_downloads_post_id_posts_id_fk"
        FOREIGN KEY ("post_id") REFERENCES "posts" ("id") ON DELETE CASCADE,
      CONSTRAINT "post_downloads_file_id_media_id_fk"
        FOREIGN KEY ("file_id") REFERENCES "media" ("id") ON DELETE CASCADE
    );

    CREATE INDEX "post_downloads_post_idx" ON "post_downloads" ("post_id");
    CREATE INDEX "post_downloads_file_idx" ON "post_downloads" ("file_id");
    CREATE INDEX "post_downloads_updated_at_idx" ON "post_downloads" ("updated_at");
    CREATE INDEX "post_downloads_created_at_idx" ON "post_downloads" ("created_at");
    CREATE UNIQUE INDEX "post_file_idx" ON "post_downloads" ("post_id", "file_id");

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_downloads_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_downloads_fk"
      FOREIGN KEY ("post_downloads_id") REFERENCES "post_downloads" ("id") ON DELETE CASCADE;
    CREATE INDEX "payload_locked_documents_rels_post_downloads_id_idx"
      ON "payload_locked_documents_rels" ("post_downloads_id");
  `)

  // Historical totals come from archived article markup. The original images
  // are stored as WebP files in the current Media bucket.
  // Use zero when there is no verified historical total for a file. Create
  // metadata for verified storage objects that lack a Media entry.
  await db.execute(sql`
    WITH restored (slug, filename, label, downloads, filesize, mime_type) AS (
      VALUES
        ('visual-trinity', 'trinity-khmer-2020.pdf', 'ព្រះត្រៃឯក', 1994, 1890177, 'application/pdf'),
        ('differences-between-khmer-and-biblical-angels', 'Difference-Between-Khmer-and-Biblical-Angels-v1.1.pdf', 'ភាពខុសៗគ្នារវាងទេវតាប្រពៃណីខ្មែរ និងទេវតាក្នុងព្រះគម្ពីរ', 4104, 850791, 'application/pdf'),
        ('fruit-of-the-spirit', 'Fruit-of-the-Spirit-Tree-Khmer.1.3.pdf', 'ផលផ្លែរបស់ព្រះវិញ្ញាណ', 1427, 143917, 'application/pdf'),
        ('jesus-said', 'Jesus-was-said.pdf', 'ព្រះយេស៊ូវបានមានព្រះបន្ទូលថា', 436, 11110166, 'application/pdf'),
        ('order-of-salvation', 'Order-of-Salvation-Khmer.pdf', 'លំដាប់លំដោយនៃសេចក្ដីសង្គ្រោះ', 1847, 18026346, 'application/pdf'),
        ('source-of-the-bible', 'Books-of-the-Bible-Khmer-1.1.pdf', 'បញ្ជីកណ្ឌគម្ពីរ', 1613, 517049, 'application/pdf'),
        ('the-incarnation', 'incarnation.pdf', 'ការយាងមកយកកំណើតជាមនុស្ស', 395, 1085505, 'application/pdf'),
        ('think-about-these-things', 'Think-on-These-Things-Khmer-v1.1.pdf', 'ចូរពិចារណាពីសេចក្ដីទាំងនោះចុះ', 62880, 218020, 'application/pdf'),
        ('tabernacle-infographic', 'Message-of-the-Tabernacle-Khmer-1.0.webp', 'រោងឧបោសថ (WebP)', 4224, 1082424, 'image/webp'),
        ('gideon-for-the-glory-of-god', 'Gideon-Visual-Chart-Khmer-v2-1.webp', 'រូបភាពលោកគេឌាន (WebP)', 0, 5848654, 'image/webp'),
        ('post-607', 'What-Does-God-Look-Like-v1.pdf', 'តើព្រះជាម្ចាស់មានរូបរាងយ៉ាងដូចម្ដេច?', 1452, 482716, 'application/pdf'),
        ('bible-time-line', 'bible_timeline.webp', 'ខ្សែបន្ទាត់ពេលវេលាព្រះគម្ពីរ (WebP)', 0, 356610, 'image/webp'),
        ('did-jesus-rise-from-the-dead', 'Did-Jesus-Rise-from-the-Dead-v5.pdf', 'តើព្រះយេស៊ូវពិតជាបានរស់ឡើងវិញមែនឬ?', 2885, 183181, 'application/pdf'),
        ('post-460', 'Trinity-Foundations.webp', 'មូលដ្ឋានបីនៃព្រះត្រៃឯក (WebP)', 0, 112602, 'image/webp'),
        ('post-471', 'Trinity-Illustration-1.webp', 'ព្រះត្រៃឯក (WebP)', 0, 92692, 'image/webp')
    ), eligible AS (
      SELECT p.id AS post_id, r.*
      FROM restored r
      JOIN posts p ON p.slug = r.slug AND p._status = 'published'
      WHERE EXISTS (
        SELECT 1 FROM posts_rels pr
        JOIN categories c ON c.id = pr.categories_id
        WHERE pr.parent_id = p.id AND pr.path = 'categories' AND c.slug = 'visual-theology'
      )
    ), inserted_media AS (
      INSERT INTO media (alt, filename, mime_type, filesize, prefix, url)
      SELECT label, filename, mime_type, filesize, 'media', '/api/media/file/' || filename
      FROM eligible
      ON CONFLICT (filename) DO NOTHING
      RETURNING id, filename
    ), files AS (
      SELECT id, filename FROM inserted_media
      UNION ALL
      SELECT id, filename FROM media WHERE filename IN (SELECT filename FROM eligible)
    )
    INSERT INTO post_downloads (post_id, file_id, label, downloads_imported)
    SELECT e.post_id, f.id, e.label, e.downloads
    FROM eligible e JOIN files f ON f.filename = e.filename
    ON CONFLICT (post_id, file_id) DO NOTHING;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_downloads_id";
    DROP TABLE "post_downloads";
  `)
}
