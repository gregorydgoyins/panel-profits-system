#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: BOUNDARY GUARD INSTALLER ==="

ROOT="$(pwd)"
AUTH_DIR="authority"
MANIFEST_DIR="$AUTH_DIR/supabase/manifests"
GUARD_DIR="_system_guards"

# --- Preconditions ---
echo "→ Verifying manifests exist…"

for f in \
  "$MANIFEST_DIR/content_tables.json" \
  "$MANIFEST_DIR/intelligence_tables.txt" \
  "$MANIFEST_DIR/market_tables.txt"; do
  [[ -f "$f" ]] || { echo "❌ Missing manifest: $f"; exit 1; }
done

echo "✓ Manifests verified"

# --- Create guard directory ---
mkdir -p "$GUARD_DIR"

# --- Guard 1: Supabase Authority Guard ---
cat > "$GUARD_DIR/assert_supabase_authority.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

[[ -n "${SUPABASE_DB_URL:-}" ]] || {
  echo "❌ SUPABASE_DB_URL not set. Supabase is required.";
  exit 1;
}

[[ -z "${NEON_DB_URL:-}" ]] || {
  echo "❌ NEON_DB_URL detected. Neon is forbidden.";
  exit 1;
}

echo "✓ Supabase authority confirmed"
EOF

# --- Guard 2: Content Write Guard ---
cat > "$GUARD_DIR/guard_content_writes.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" != "content_write" ]]; then
  exit 0
fi

echo "❌ Illegal write attempt: CONTENT tables are immutable"
echo "Only ingestion pipelines may write content."
exit 1
EOF

# --- Guard 3: Intelligence Write Guard ---
cat > "$GUARD_DIR/guard_intelligence_writes.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" != "intelligence_write" ]]; then
  exit 0
fi

echo "❌ Intelligence layer may not write canon."
echo "Intelligence is observational only."
exit 1
EOF

# --- Guard 4: Market Write Guard ---
cat > "$GUARD_DIR/guard_market_writes.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" != "market_write" ]]; then
  exit 0
fi

echo "❌ Market layer attempted illegal write."
echo "Market data must be derived, not authoritative."
exit 1
EOF

# --- Guard 5: Pinecone Hard Lock ---
cat > "$GUARD_DIR/guard_pinecone_dimensions.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

DIM="${1:-}"

if [[ "$DIM" == "1024" ]]; then
  echo "❌ 1024-dim index is READ-ONLY (legacy)."
  exit 1
fi

if [[ "$DIM" != "1536" ]]; then
  echo "❌ Unknown embedding dimension: $DIM"
  exit 1
fi

echo "✓ Pinecone PRIMARY write allowed (1536)"
EOF

# --- Guard 6: Ledger Protection ---
cat > "$GUARD_DIR/guard_migration_ledger.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" == "ledger_write" ]]; then
  echo "❌ vector_migration_ledger is READ-ONLY."
  echo "Writes require explicit human migration tooling."
  exit 1
fi

exit 0
EOF

# --- Permissions ---
chmod +x "$GUARD_DIR"/*.sh

echo "=== DONE ==="
echo "Installed guards in: $GUARD_DIR"
echo "No data modified."
