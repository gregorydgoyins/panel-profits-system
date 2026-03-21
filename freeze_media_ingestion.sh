#!/usr/bin/env bash
set -euo pipefail

echo "=== PANEL PROFITS :: FREEZE MEDIA INGESTION ==="

AUTH_DIR="authority"
MANIFEST_DIR="$AUTH_DIR/media"
GUARD_DIR="_system_guards"

mkdir -p "$MANIFEST_DIR"

# --- Media ingestion manifest (authoritative) ---
cat > "$MANIFEST_DIR/MEDIA_INGESTION_CANON.json" <<'EOF'
{
  "status": "FROZEN",
  "reason": "No canonical media ingestion engine defined yet.",
  "allowed_now": [
    "read_existing_media",
    "reference_existing_storage_objects"
  ],
  "explicitly_disallowed": [
    "uploads",
    "scrapes",
    "bulk imports",
    "background ingestion",
    "auto-linking external media",
    "silent storage writes"
  ],
  "unfreeze_requires": [
    "named ingestion engine",
    "idempotency rules",
    "source provenance model",
    "deduplication strategy",
    "storage bucket policy",
    "human approval"
  ],
  "authority": "SYSTEM_CANON.md"
}
EOF

# --- Guard: block all media writes ---
cat > "$GUARD_DIR/guard_media_ingestion.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" == "media_write" ]]; then
  echo "❌ Media ingestion is FROZEN."
  echo "No uploads, imports, or scrapes allowed."
  echo "Define a canonical ingestion engine to unfreeze."
  exit 1
fi

exit 0
EOF

chmod +x "$GUARD_DIR/guard_media_ingestion.sh"

echo "=== DONE ==="
echo "Media ingestion frozen."
echo "No engine exists. No ingestion allowed."
