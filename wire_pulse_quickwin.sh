#!/usr/bin/env bash
set -e

echo "⚡ PANEL PROFITS — PULSE QUICK WIN WIRING"

# -----------------------------
# 1. Create pulse system
# -----------------------------
mkdir -p client/src/system
truncate -s 0 client/src/system/pulse.ts

cat > client/src/system/pulse.ts <<'PULSE'
type PulseSubscriber = (tick: number) => void;

class Pulse {
  private tick = 0;
  private intervalId: number | null = null;
  private subscribers = new Set<PulseSubscriber>();

  start(intervalMs = 1000) {
    if (this.intervalId) return;
    this.intervalId = window.setInterval(() => {
      this.tick++;
      this.subscribers.forEach(fn => fn(this.tick));
    }, intervalMs);
  }

  subscribe(fn: PulseSubscriber) {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  getTick() {
    return this.tick;
  }
}

export const pulse = new Pulse();
PULSE

echo "✅ Pulse system created"

# -----------------------------
# 2. Inject pulse start into app entry
# -----------------------------
ENTRY_FILE=$(ls client/src/main.* client/src/index.* client/src/App.* 2>/dev/null | head -n 1)

if [ -z "$ENTRY_FILE" ]; then
  echo "❌ Could not find app entry file"
  exit 1
fi

grep -q "pulse.start" "$ENTRY_FILE" || \
sed -i '1i import { pulse } from "./system/pulse";\npulse.start(1000);\n' "$ENTRY_FILE"

echo "✅ Pulse started in $ENTRY_FILE"

# -----------------------------
# 3. Replace NewsTicker
# -----------------------------
NEWS_FILE="client/src/components/NewsTicker.tsx"
truncate -s 0 "$NEWS_FILE"

cat > "$NEWS_FILE" <<'NEWS'
import { useEffect, useState } from "react";
import { pulse } from "../system/pulse";

export function NewsTicker() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    return pulse.subscribe(setTick);
  }, []);

  return (
    <div
      style={{
        height: "32px",
        display: "flex",
        alignItems: "center",
        paddingLeft: "12px",
        fontSize: "14px",
        opacity: 0.85,
      }}
    >
      🗞️ Market Pulse · Tick {tick}
    </div>
  );
}
NEWS

echo "✅ NewsTicker wired to pulse"

echo ""
echo "🎯 QUICK WIN COMPLETE"
echo "→ Single pulse"
echo "→ NewsTicker driven"
echo "→ No backend dependency"
echo ""
echo "Next: StockTicker, cadence tiers, market state"
