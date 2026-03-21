#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" == "ledger_write" ]]; then
  echo "❌ vector_migration_ledger is READ-ONLY."
  echo "Writes require explicit human migration tooling."
  exit 1
fi

exit 0
