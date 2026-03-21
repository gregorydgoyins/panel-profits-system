import pg from "pg";

const { Client } = pg;

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  await client.connect();

  console.log("🔎 locating cover candidates…");

  const { rows } = await client.query(`
    SELECT
      m.pp_id,
      r.cover_url
    FROM clz_issue_match m
    JOIN clz_raw_comics r
      ON r.id = m.clz_id
    WHERE r.cover_url IS NOT NULL
  `);

  console.log("📦 candidates:", rows.length);

  let inserted = 0;

  for (const row of rows) {
    const res = await client.query(
      `
      INSERT INTO covers_master (pp_id, original_url, source_name)
      SELECT $1, $2, 'clz'
      WHERE NOT EXISTS (
        SELECT 1 FROM covers_master WHERE pp_id = $1
      )
      `,
      [row.pp_id, row.cover_url]
    );

    if (res.rowCount === 1) inserted++;
  }

  console.log("✅ inserted covers:", inserted);

  await client.end();
}

main().catch(err => {
  console.error("❌ failed:", err);
  process.exit(1);
});
