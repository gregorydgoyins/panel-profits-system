#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" != "content_write" ]]; then
  exit 0
fi

echo "❌ Illegal write attempt: CONTENT tables are immutable"
echo "Only ingestion pipelines may write content."
exit 1
