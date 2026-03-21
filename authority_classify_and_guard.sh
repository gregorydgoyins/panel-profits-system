#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: AUTHORITY CLASSIFICATION + GUARD SETUP ==="

ROOT_DIR="$(pwd)"
AUTH_DIR="$ROOT_DIR/authority"
MANIFEST_DIR="$AUTH_DIR/supabase/manifests"
GUARD_DIR="$AUTH_DIR/guards"

mkdir -p "$MANIFEST_DIR"
mkdir -p "$GUARD_DIR"

############################################
# STEP 1 — LOAD TABLE LIST
############################################

TABLE_LIST=$(psql "$SUPABASE_DB_URL" -Atc "
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
")

############################################
# STEP 2 — CLASSIFY INTELLIGENCE TABLES
############################################

echo "→ Classifying INTELLIGENCE tables…"

INTELLIGENCE_TABLES=()

for table in $TABLE_LIST; do
  case "$table" in
    oracle_*|*_oracle_*|ppib_*|*_signals|*_signal_*|*_narrative_*|*_interpretation_*|truth_*|*_truth_* )
      echo "  + INTELLIGENCE: $table"
      INTELLIGENCE_TABLES+=("$table")
      ;;
  esac
done

cat > "$MANIFEST_DIR/intelligence_tables.json" <<EOF
{
  "authority": "INTELLIGENCE",
  "description": "Read-only behavioral and interpretive data. No pricing authority.",
  "tables": [
$(printf '    "%s",\n' "${INTELLIGENCE_TABLES[@]}" | sed '$ s/,$//')
  ]
}
EOF

############################################
# STEP 3 — CLASSIFY MARKET / PRICING TABLES
############################################

echo "→ Classifying MARKET / PRICING tables…"

MARKET_TABLES=()

for table in $TABLE_LIST; do
  case "$table" in
    *_price*|*_pricing*|*_valuation*|*_bond*|*_metric*|*_financial*|*_share*|*_trade*|*_portfolio* )
      echo "  + MARKET: $table"
      MARKET_TABLES+=("$table")
      ;;
  esac
done

cat > "$MANIFEST_DIR/market_tables.json" <<EOF
{
  "authority": "MARKET",
  "description": "Pricing, valuation, and financial math. No narrative authority.",
  "tables": [
$(printf '    "%s",\n' "${MARKET_TABLES[@]}" | sed '$ s/,$//')
  ]
}
EOF

############################################
# STEP 4 — BOUNDARY GUARD SCRIPTS
############################################

echo "→ Installing boundary guards…"

cat > "$GUARD_DIR/guard_intelligence.sh" <<'EOF'
#!/usr/bin/env bash
# INTELLIGENCE may NEVER write to MARKET or CONTENT tables

if grep -R "INSERT\|UPDATE\|DELETE" server/src/intelligence 2>/dev/null | grep -E "price|valuation|bond|trade"; then
  echo "❌ INTELLIGENCE CODE VIOLATION: writes to MARKET detected"
  exit 1
fi
EOF

cat > "$GUARD_DIR/guard_market.sh" <<'EOF'
#!/usr/bin/env bash
# MARKET may NEVER read from ORACLE / PPIB / NARRATIVE tables

if grep -R "oracle_\|ppib_\|narrative_\|interpretation_" server/src/market 2>/dev/null; then
  echo "❌ MARKET CODE VIOLATION: intelligence dependency detected"
  exit 1
fi
EOF

cat > "$GUARD_DIR/guard_content.sh" <<'EOF'
#!/usr/bin/env bash
# CONTENT must remain pricing-agnostic

if grep -R "price\|valuation\|trade" server/src/content 2>/dev/null; then
  echo "❌ CONTENT CODE VIOLATION: pricing logic detected"
  exit 1
fi
EOF

chmod +x "$GUARD_DIR"/*.sh

############################################
# STEP 5 — FINAL REPORT
############################################

echo "=== DONE ==="
echo "Wrote:"
echo " - $MANIFEST_DIR/intelligence_tables.json"
echo " - $MANIFEST_DIR/market_tables.json"
echo "Installed guards in:"
echo " - $GUARD_DIR"
echo "Supabase untouched."
