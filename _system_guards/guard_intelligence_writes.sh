#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" != "intelligence_write" ]]; then
  exit 0
fi

echo "❌ Intelligence layer may not write canon."
echo "Intelligence is observational only."
exit 1
