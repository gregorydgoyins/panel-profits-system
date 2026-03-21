#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: SCHEMA ALIGNMENT + SYSTEM CANON FREEZE ==="

# ------------------------------------------------------------
# Resolve authoritative Supabase DB URL (READ-ONLY)
# ------------------------------------------------------------
if [[ -n "${DATABASE_URL:-}" ]]; then
  DB_URL="$DATABASE_URL"
elif [[ -n "${SUPABASE_DATABASE_URL:-}" ]]; then
  DB_URL="$SUPABASE_DATABASE_URL"
else
  echo "❌ No Supabase database URL found."
  echo "Expected DATABASE_URL or SUPABASE_DATABASE_URL."
  exit 1
fi

# ------------------------------------------------------------
# Step 1: Schema inventory (READ-ONLY)
# ------------------------------------------------------------
echo "→ Step 1: Supabase schema inventory (READ-ONLY)…"

mkdir -p authority/supabase/schema

psql "$DB_URL" <<'SQL'
SELECT
  table_schema,
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;
SQL

psql "$DB_URL" <<'SQL'
SELECT
  tc.table_name,
  tc.constraint_type,
  kcu.column_name,
  ccu.table_name AS foreign_table,
  ccu.column_name AS foreign_column
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
LEFT JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.table_schema = 'public';
SQL

echo "✓ Schema inventory complete (no writes)"

# ------------------------------------------------------------
# Step 2: Freeze SYSTEM_CANON.md
# ------------------------------------------------------------
echo "→ Step 2: Freezing SYSTEM_CANON.md…"

chmod 444 SYSTEM_CANON.md

echo "✓ SYSTEM_CANON.md frozen (read-only)"

# ------------------------------------------------------------
# Done
# ------------------------------------------------------------
echo "=== DONE ==="
echo "Schema observed. Canon frozen. No data touched."
