#!/usr/bin/env bash
set -e

echo "⚡ PANEL PROFITS — PHASE 1: SHARED PULSE SYNC"

FILES=(
  "client/src/components/dashboard/StockTicker.tsx"
  "client/src/components/dashboard/WorldClocks.tsx"
)

for FILE in "${FILES[@]}"; do
  echo "→ Processing $FILE"

  [ -f "$FILE" ] || { echo "❌ Missing $FILE"; exit 1; }

  cp "$FILE" "$FILE.bak"

  # Import pulse + hooks if missing
  grep -q "subscribePulse" "$FILE" || sed -i '1i\
import { subscribePulse } from "@/utils/timePulse";\
import { useEffect, useState } from "react";\
' "$FILE"

  # Inject pulse hook once
  grep -q "forcePulse" "$FILE" || sed -i '/function / a\
\
  const [, forcePulse] = useState(0);\
\
  useEffect(() => {\
    const unsub = subscribePulse(() => forcePulse(v => v + 1));\
    return unsub;\
  }, []);\
' "$FILE"

  echo "  ✓ Pulse wired"
done

echo "🧹 Clearing Vite cache"
rm -rf client/node_modules/.vite || true

echo "🚀 Restarting dev"
npm run dev:replit
