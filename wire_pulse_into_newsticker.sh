#!/usr/bin/env bash
set -e

FILE="client/src/components/dashboard/news/NewsTicker.tsx"
PULSE="client/src/utils/timePulse.ts"

echo "🧠 Wiring timePulse into NewsTicker…"

# 1. Safety checks
[ -f "$FILE" ] || { echo "❌ NewsTicker.tsx not found"; exit 1; }
[ -f "$PULSE" ] || { echo "❌ timePulse.ts not found"; exit 1; }

# 2. Backup once
cp "$FILE" "$FILE.bak"

# 3. Inject import if missing
grep -q "subscribePulse" "$FILE" || sed -i '1i\
import { subscribePulse } from "@/utils/timePulse";
' "$FILE"

# 4. Inject pulse hook inside component
grep -q "useEffect(() => subscribePulse" "$FILE" || sed -i '/function NewsTicker/ a\
\
  const [, forcePulse] = useState(0);\
\
  useEffect(() => {\
    const unsub = subscribePulse(() => forcePulse(v => v + 1));\
    return unsub;\
  }, []);\
' "$FILE"

echo "✅ Pulse successfully wired into NewsTicker"
echo "🧹 Clearing Vite cache…"
rm -rf client/node_modules/.vite || true

echo "🚀 Restart dev server"
npm run dev:replit
