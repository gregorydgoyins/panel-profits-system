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
