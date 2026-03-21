import { Client } from 'pg';
import fetch from 'node-fetch';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('DATABASE_URL not set');
  process.exit(1);
}

const db = new Client({ connectionString: DATABASE_URL });

async function run() {
  await db.connect();

  console.log('--- PIPELINE START ---');

  /* -------------------------------------------------------
     1) FIND ISSUES MISSING COVERS
  ------------------------------------------------------- */

  const missingIssues = await db.query(`
    SELECT id, normalized_issue_key
    FROM canonical_issues ci
    WHERE NOT EXISTS (
      SELECT 1 FROM canonical_covers c
      WHERE c.issue_id = ci.id
    )
  `);

  console.log(`Missing covers: ${missingIssues.rowCount}`);

  /* -------------------------------------------------------
     2) INGEST COVERS (REAL FETCH HOOK)
     Replace fetchCoverUrl() with your real implementation
  ------------------------------------------------------- */

  for (const row of missingIssues.rows) {
    const issueId = row.id;
    const key = row.normalized_issue_key;

    const imageUrl = await fetchCoverUrl(key);
    if (!imageUrl) continue;

    await db.query(
      `
      INSERT INTO canonical_covers (
        issue_id,
        image_url,
        source,
        scraped_at
      )
      VALUES ($1, $2, 'pricecharting', now())
      ON CONFLICT DO NOTHING
      `,
      [issueId, imageUrl]
    );

    console.log(`Cover ingested → ${key}`);
  }

  /* -------------------------------------------------------
     3) SHIELD — VALIDATION PASS
  ------------------------------------------------------- */

  await db.query(`
    INSERT INTO issue_validation (issue_id, has_price, has_cover)
    SELECT
      ci.id,
      EXISTS (
        SELECT 1 FROM canonical_prices p
        WHERE p.issue_id = ci.id
      ),
      EXISTS (
        SELECT 1 FROM canonical_covers c
        WHERE c.issue_id = ci.id
      )
    FROM canonical_issues ci
    ON CONFLICT (issue_id)
    DO UPDATE SET
      has_price = EXCLUDED.has_price,
      has_cover = EXCLUDED.has_cover,
      checked_at = now()
  `);

  console.log('Shield validation complete');

  /* -------------------------------------------------------
     4) SELECT LATEST COVER INTO SPINE
  ------------------------------------------------------- */

  await db.query(`
    UPDATE canonical_issues ci
    SET cover_image_url = c.image_url
    FROM (
      SELECT DISTINCT ON (issue_id)
        issue_id,
        image_url
      FROM canonical_covers
      ORDER BY issue_id, scraped_at DESC
    ) c
    WHERE ci.id = c.issue_id
  `);

  console.log('Active covers materialized');

  /* -------------------------------------------------------
     5) SNAPSHOT — SINGLE UI TABLE
  ------------------------------------------------------- */

  await db.query(`
    INSERT INTO issue_public_snapshot (
      issue_id,
      series_title,
      issue_number,
      publisher,
      price,
      cover_image_url,
      confidence_score
    )
    SELECT
      ci.id,
      ci.series_title,
      ci.issue_number,
      ci.publisher,
      (
        SELECT p.price
        FROM canonical_prices p
        WHERE p.issue_id = ci.id
        ORDER BY scraped_at DESC
        LIMIT 1
      ),
      ci.cover_image_url,
      ci.confidence_score
    FROM canonical_issues ci
    JOIN issue_validation v
      ON v.issue_id = ci.id
     AND v.valid = true
    ON CONFLICT (issue_id)
    DO UPDATE SET
      price = EXCLUDED.price,
      cover_image_url = EXCLUDED.cover_image_url,
      updated_at = now()
  `);

  console.log('Public snapshot refreshed');

  console.log('--- PIPELINE COMPLETE ---');
  await db.end();
}

/* -------------------------------------------------------
   COVER FETCHER (DROP-IN REAL IMPLEMENTATION)
------------------------------------------------------- */

async function fetchCoverUrl(normalizedKey: string): Promise<string | null> {
  // 🔥 Replace this with your real PriceCharting / Marvel logic
  // This is intentionally isolated so nothing else changes.

  const url = `https://example.com/covers/${normalizedKey}.jpg`;

  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.ok ? url : null;
  } catch {
    return null;
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
