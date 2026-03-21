#!/usr/bin/env bash
set -e

echo "🚀 PANEL PROFITS — BOOTSTRAPPING PULSE (ONCE)"

# Find main entry file
ENTRY_FILE=""

if [ -f "src/main.tsx" ]; then
  ENTRY_FILE="src/main.tsx"
elif [ -f "client/src/main.tsx" ]; then
  ENTRY_FILE="client/src/main.tsx"
else
  echo "❌ Could not find main.tsx"
  exit 1
fi

echo "📍 Found entry: $ENTRY_FILE"

# Check if pulse already bootstrapped
if grep -q "pulse.start" "$ENTRY_FILE"; then
  echo "✅ Pulse already bootstrapped — skipping"
  exit 0
fi

# Inject import + start AFTER imports, BEFORE React render
sed -i '/^import .*react/i \
import { pulse } from "./system/pulse";\
pulse.start(1000);\
' "$ENTRY_FILE"

echo "✅ Pulse bootstrapped successfully"
