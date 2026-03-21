#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: CREATE INTELLIGENCE + MARKET MANIFESTS ==="

ROOT="$(pwd)"
MANIFEST_DIR="authority/supabase/manifests"

mkdir -p "$MANIFEST_DIR"

############################################
# INTELLIGENCE TABLES
############################################

cat > "$MANIFEST_DIR/intelligence_tables.txt" <<'EOF'
arc_issues
character_baselines
character_powers
character_relationships
character_scarcity

comic_narrative_profile
issue_narrative_links

oracle_signals
oracle_interpretations
oracle_narratives

key_issue_signals
publisher_calibration_reviews

publisher_tier_decision_history
publisher_tier_decisions
publisher_tier_evidence_snapshots

publisher_valuation_ai_outputs
publisher_valuation_runs
publisher_valuation_sections
publisher_valuation_snapshots
publisher_valuation_sources

media_highlights
media_items_raw

v_character_issue_map

vector_migration_ledger
EOF

echo "✓ Wrote intelligence_tables.txt"

############################################
# MARKET / PRICING TABLES
############################################

cat > "$MANIFEST_DIR/market_tables.txt" <<'EOF'
comic_bond_events
comic_bond_prices
comic_bonds

comic_price_history
comic_pricing_cache
comic_valuations

financial_issue_metrics
financial_issue_share_pricing
hammer_issue_pricing

pricecharting_comics

publisher_valuation_runs
publisher_valuation_snapshots
EOF

echo "✓ Wrote market_tables.txt"

############################################
# DONE
############################################

echo "=== DONE ==="
echo "Manifests created:"
echo " - authority/supabase/manifests/intelligence_tables.txt"
echo " - authority/supabase/manifests/market_tables.txt"
echo "No data touched."
