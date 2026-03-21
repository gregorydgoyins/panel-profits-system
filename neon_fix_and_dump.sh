#!/usr/bin/env bash
set -e

echo "=== CLEAN ENV ==="
unset DATABASE_URL PGUSER PGPASSWORD PGHOST PGDATABASE PGPORT

echo "=== SET NEON TCP (POOLER ONLY) ==="
export PGUSER=neondb_owner
export PGPASSWORD='rdeswaQ!629gdg'
export PGDATABASE=neondb
export PGHOST=ep-floral-voice-a4tazzqj-pooler.us-east-1.aws.neon.tech
export PGPORT=5432

export DATABASE_URL="postgresql://neondb_owner:rdeswaQ!629gdg@ep-floral-voice-a4tazzqj-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"

echo "DATABASE_URL=$DATABASE_URL"

echo "=== INSTALL pg CLIENT ==="
npm install pg >/dev/null 2>&1 || true

echo "=== WRITE DUMP SCRIPT ==="
cat > neon_dump.mjs <<'JS'
import pkg from "pg";
const { Client } = pkg;

const client = new Client({ connectionString: process.env.DATABASE_URL });

await client.connect();
console.log("=== CONNECTED ===");

const tables = await client.query(`
  SELECT schemaname, tablename
  FROM pg_tables
  WHERE schemaname NOT IN ('pg_catalog','information_schema')
`);

console.log("TABLE COUNT:", tables.rows.length);

for (const t of tables.rows) {
  const q = `SELECT count(*) FROM "${t.schemaname}"."${t.tablename}"`;
  const r = await client.query(q);
  console.log(`${t.schemaname}.${t.tablename}: ${r.rows[0].count}`);
}

await client.end();
console.log("=== DONE ===");
JS

echo "=== RUN DUMP ==="
node neon_dump.mjs
