#!/usr/bin/env bash
set -e

echo "=== NEON CONNECTION CHECK ==="
psql "$DATABASE_URL" -c "SELECT current_database(), current_user;"

echo
echo "=== LIST ALL SCHEMAS ==="
psql "$DATABASE_URL" -c "
SELECT nspname
FROM pg_namespace
ORDER BY nspname;
"

echo
echo "=== LIST ALL TABLES (ALL SCHEMAS) ==="
psql "$DATABASE_URL" -c "
SELECT
  n.nspname AS schema,
  c.relname AS table,
  c.reltuples::bigint AS approx_rows
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'r'
ORDER BY approx_rows DESC;
"

echo
echo "=== HARD COUNT PER SCHEMA ==="
psql "$DATABASE_URL" -c "
SELECT
  n.nspname AS schema,
  COUNT(*) AS tables
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'r'
GROUP BY n.nspname
ORDER BY tables DESC;
"

echo
echo "=== DONE ==="
