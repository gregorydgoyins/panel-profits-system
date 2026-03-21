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
