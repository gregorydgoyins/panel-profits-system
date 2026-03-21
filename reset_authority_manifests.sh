#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: HARD RESET AUTHORITY MANIFESTS ==="

BASE="authority/supabase/manifests"

CONTENT_JSON="$BASE/content_tables.json"
INTEL_TXT="$BASE/intelligence_tables.txt"

echo "→ Removing existing manifests…"
rm -f "$CONTENT_JSON" "$INTEL_TXT"

mkdir -p "$BASE"

echo "→ Rewriting CONTENT manifest (authoritative facts)…"

cat > "$CONTENT_JSON" <<'EOF'
{
  "authority": "CONTENT",
  "description": "Canonical factual tables. No interpretation, no inference, no pricing logic.",
  "tables": [
    "arc_issues",
    "asset_variants",
    "bronze_age_comics",
    "character_appearances",
    "character_baselines",
    "character_powers",
    "character_relationships",
    "character_scarcity",
    "characters",
    "characters_source",
    "characters_stats",
    "clz_issue_match",
    "clz_raw_comics",
    "comic_bonds",
    "comic_characters",
    "comic_covers",
    "comic_creators",
    "comic_identity",
    "comic_identity_map",
    "comic_issues",
    "comic_issues2",
    "comic_issues_neon",
    "comic_series",
    "comic_valuations",
    "comics",
    "comics_with_era",
    "copper_age_comics",
    "creator_media",
    "creators",
    "curated_publishers",
    "dc_characters_extended",
    "dc_comics_creators",
    "derivative_creator_stocks",
    "financial_issue_metrics",
    "golden_age_comics",
    "independent_era_comics",
    "issue_active_cover",
    "issue_characters",
    "issue_creators",
    "issue_details",
    "issue_external_details",
    "issue_listings_queries",
    "issue_teams",
    "issues",
    "key_issue_registry",
    "key_issues",
    "manifest_publishers",
    "manifest_series",
    "marvel_characters",
    "marvel_comics_creators",
    "marvel_dc_imdb",
    "marvel_movie_reviews",
    "marvel_series",
    "media_highlights",
    "media_items_raw",
    "modern_age_comics",
    "movie_performance",
    "original_issues",
    "post_modern_comics",
    "pp_issues",
    "publisher_calibration_reviews",
    "publisher_tier_decision_history",
    "publisher_tier_decisions",
    "publisher_tier_evidence_snapshots",
    "publisher_valuation_ai_outputs",
    "publisher_valuation_normalized",
    "publisher_valuation_runs",
    "publisher_valuation_sections",
    "publisher_valuation_snapshots",
    "publisher_valuation_sources",
    "ref_comic_eras",
    "ref_publishers",
    "series",
    "series_art_master",
    "series_enriched",
    "silver_age_comics",
    "v_character_issue_map",
    "variant_issues"
  ]
}
EOF

echo "✓ CONTENT manifest written"

echo "→ Rewriting INTELLIGENCE manifest (interpretation only)…"

cat > "$INTEL_TXT" <<'EOF'
issue_narrative_links
publisher_calibration_reviews
publisher_tier_decision_history
publisher_tier_decisions
publisher_tier_evidence_snapshots
publisher_valuation_ai_outputs
publisher_valuation_runs
publisher_valuation_sections
publisher_valuation_snapshots
publisher_valuation_sources
EOF

echo "✓ INTELLIGENCE manifest written"

echo "→ Running boundary guards…"
./run_guards_and_prepare_next_steps.sh

echo "=== AUTHORITY RESET COMPLETE ==="
