import pg from "pg";

const { Pool } = pg;

const connectionString =
  process.env.SUPABASE_DIRECT_URL ||
  process.env.SUPABASE_POOLER_URL;

if (!connectionString) {
  throw new Error(
    "No Supabase connection string found. Set SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL."
  );
}

export const dbPool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});
