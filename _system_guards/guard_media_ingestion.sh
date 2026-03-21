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
