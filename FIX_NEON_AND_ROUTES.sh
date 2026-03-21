#!/usr/bin/env bash
set -e

echo "== 1. Replace Neon SERVERLESS with pg Pool =="

cat > server/lib/neonClient.ts <<'TS'
import pg from "pg";

export const neonPool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
TS

echo "== 2. Force neonComicService to use pg Pool =="

sed -i.bak \
  's/@neondatabase\/serverless/pg/g' \
  server/services/neonComicService.ts

sed -i.bak \
  's/neon(/neonPool.query(/g' \
  server/services/neonComicService.ts

sed -i.bak \
  's/sql`/`/g' \
  server/services/neonComicService.ts

echo "== 3. Kill Supabase comic fetches (Neon ONLY) =="

sed -i.bak \
  's/supabaseComicService/neonComicService/g' \
  server/index.ts

echo "== 4. Fix Vite proxy to backend port 5000 =="

sed -i.bak \
  's/3001/5000/g' \
  vite.config.ts

echo "== DONE =="
echo "Now restart with: node pp_backend.mjs"
