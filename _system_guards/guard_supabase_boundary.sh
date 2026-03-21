#!/usr/bin/env bash
set -e

VIOLATIONS=$(grep -R "client/src/lib/supabaseClient" server || true)

if [ -n "$VIOLATIONS" ]; then
  echo "❌ SUPABASE BOUNDARY VIOLATION DETECTED"
  echo "Server code must NOT import client Supabase client."
  echo "$VIOLATIONS"
  exit 1
fi
