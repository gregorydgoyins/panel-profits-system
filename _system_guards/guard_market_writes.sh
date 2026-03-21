#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"

if [[ "$ACTION" != "market_write" ]]; then
  exit 0
fi

echo "❌ Market layer attempted illegal write."
echo "Market data must be derived, not authoritative."
exit 1
