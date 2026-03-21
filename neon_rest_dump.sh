#!/usr/bin/env bash
set -e

# === CONFIG (ONLY THESE TWO MATTER) ===
export NEON_REST_URL="https://ep-floral-voice-a4tazzqj.apirest.us-east-1.aws.neon.tech"
export NEON_API_KEY="napi_gpelors4u4ggm4w491q327s9tuh6ex19gdafvgiofczqyh7709y5s7jaqnho1ptu"

echo "=== NEON REST CONNECT ==="

HDRS=(
  -H "Authorization: Bearer $NEON_API_KEY"
  -H "Accept: application/json"
)

echo "=== LIST TABLES ==="
curl -s "${HDRS[@]}" \
  "$NEON_REST_URL/sql" \
  -d '{"query":"select schemaname, tablename from pg_tables where schemaname not in (''pg_catalog'',''information_schema'') order by schemaname, tablename"}' \
  | jq .

echo "=== COUNT ALL TABLES ==="
curl -s "${HDRS[@]}" \
  "$NEON_REST_URL/sql" \
  -d '{"query":"select table_schema, table_name, (xpath(''/row/c/text()'', query_to_xml(format(''select count(*) as c from %I.%I'', table_schema, table_name), false, true, '''')))[1]::text::bigint as count from information_schema.tables where table_schema not in (''pg_catalog'',''information_schema'')"}' \
  | jq .

echo "=== DONE ==="
