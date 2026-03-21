import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const q = async (sql) => {
  const { rows } = await pool.query(sql);
  return rows;
};

(async () => {
  console.log("=== TABLES ===");
  const tables = await q(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `);
  tables.forEach(t => console.log(" -", t.table_name));

  console.log("\n=== ROW COUNTS (BIG TABLES ONLY) ===");
  const counts = await q(`
    SELECT
      relname AS table,
      n_live_tup AS approx_rows
    FROM pg_stat_user_tables
    ORDER BY n_live_tup DESC
    LIMIT 20
  `);
  console.table(counts);

  console.log("\n=== ERA TABLE COUNTS ===");
  const eras = [
    "golden_age_comics",
    "silver_age_comics",
    "bronze_age_comics",
    "copper_age_comics",
    "modern_age_comics",
    "independent_era_comics",
    "post_modern_comics"
  ];

  for (const t of eras) {
    try {
      const r = await q(`SELECT COUNT(*)::bigint AS c FROM ${t}`);
      console.log(`${t}:`, r[0].c);
    } catch {
      console.log(`${t}: MISSING`);
    }
  }

  await pool.end();
})();
