#!/usr/bin/env bash
set -e

VIOLATIONS=$(grep -R "upsert.*1024" . || true)

if [ -n "$VIOLATIONS" ]; then
  echo "❌ PINECONE LEGACY WRITE VIOLATION"
  echo "1024-dimension index is READ-ONLY."
  echo "$VIOLATIONS"
  exit 1
fi
