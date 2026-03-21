#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: CONTENT TABLE CLASSIFIER (NO-JQ) ==="

OUT_DIR="authority/supabase/manifests"
OUT_FILE="$OUT_DIR/content_tables.json"

mkdir -p "$OUT_DIR"

echo "→ Discovering candidate tables…"

CANDIDATES=$(psql "$DATABASE_URL" -Atc "
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND (
  table_name ILIKE '%comic%'
  OR table_name ILIKE '%issue%'
  OR table_name ILIKE '%series%'
  OR table_name ILIKE '%character%'
  OR table_name ILIKE '%creator%'
  OR table_name ILIKE '%publisher%'
  OR table_name ILIKE '%variant%'
  OR table_name ILIKE '%imdb%'
  OR table_name ILIKE '%movie%'
  OR table_name ILIKE '%media%'
)
ORDER BY table_name;
")

is_excluded () {
  local t=\"$1\"
  [[ \"$t\" =~ price|pricing|trade|bid|ask|volume|signal|sentiment|oracle|ledger|audit|log|user|profile|account|portfolio|position|transaction|event ]]
}

CONTENT_TABLES=()

echo "→ Classifying tables…"

for table in $CANDIDATES; do
  if is_excluded "$table"; then
    echo "  - SKIP (non-content): $table"
    continue
  fi
  echo "  + CONTENT: $table"
  CONTENT_TABLES+=("\"$table\"")
done

echo "→ Writing canonical manifest…"

{
  echo "{"
  echo "  \"definition\": \"Canonical descriptive data about comics, characters, creators, media, IP, and reference metadata. No pricing, no intelligence, no user state.\","
  echo "  \"tables\": ["
  printf "    %s,\n" "${CONTENT_TABLES[@]}" | sed '$ s/,$//'
  echo "  ],"
  echo "  \"notes\": ["
  echo "    \"Classification is name-based and non-destructive.\","
  echo "    \"Ambiguous tables intentionally left unclassified.\""
  echo "  ]"
  echo "}"
} > "$OUT_FILE"

echo "=== DONE ==="
echo "Wrote: $OUT_FILE"
echo "Supabase untouched."
