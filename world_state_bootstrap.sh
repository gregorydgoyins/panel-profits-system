#!/usr/bin/env bash
set -e

echo "🔒 PANEL PROFITS — WORLD STATE BOOTSTRAP (NO WRAPPING)"

# -----------------------------------------------------------------------------
# 1. Create system state reader
# -----------------------------------------------------------------------------

mkdir -p client/src/system

cat > client/src/system/systemState.ts <<'EOF'
let SYSTEM_STATE: any = null;

export async function loadSystemState() {
  if (SYSTEM_STATE) return SYSTEM_STATE;

  const res = await fetch("/WORLD_STATE_STEP16.json");
  if (!res.ok) {
    throw new Error("WORLD_STATE_STEP16.json not found or unreadable");
  }

  SYSTEM_STATE = await res.json();
  return SYSTEM_STATE;
}

export function getSystemState() {
  if (!SYSTEM_STATE) {
    throw new Error("System state accessed before load");
  }
  return SYSTEM_STATE;
}
EOF

echo "✅ systemState.ts created"

# -----------------------------------------------------------------------------
# 2. Hard-bind system load into frontend boot (NO PROVIDERS)
# -----------------------------------------------------------------------------

BOOT_FILE=""

if [ -f client/src/main.tsx ]; then
  BOOT_FILE="client/src/main.tsx"
elif [ -f client/src/index.tsx ]; then
  BOOT_FILE="client/src/index.tsx"
else
  echo "❌ Could not find main.tsx or index.tsx"
  exit 1
fi

echo "📍 Found boot file: $BOOT_FILE"

# Backup once
cp "$BOOT_FILE" "$BOOT_FILE.bak"

# Rewrite boot file with guaranteed preload
cat > "$BOOT_FILE" <<'EOF'
import { loadSystemState } from "./system/systemState";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

async function boot() {
  await loadSystemState();

  const root = ReactDOM.createRoot(
    document.getElementById("root") as HTMLElement
  );

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

boot();
EOF

echo "✅ System state bound at app boot (no wrapping)"

# -----------------------------------------------------------------------------
# 3. Create global visual grammar + motion discipline (read-only)
# -----------------------------------------------------------------------------

cat > client/src/system/visualGrammar.ts <<'EOF'
export const VISUAL_GRAMMAR = {
  PRE_SESSION_RESET: {
    allow: ["STATIC", "GRID_SKELETON"],
    deny: ["TICKER", "CHART", "ALERT"]
  },
  ACTIVE_MARKET: {
    allow: ["TICKER", "LIVE_CHART", "ALERT"],
    deny: ["EMPTY", "STATIC"]
  },
  AFTER_HOURS: {
    allow: ["ANALYSIS", "REPLAY"],
    deny: ["FLASH_ALERT"]
  },
  WEEKEND_PROGRAMMING: {
    allow: ["LONG_FORM", "ARCHIVE"],
    deny: ["REALTIME_SIGNAL"]
  }
};
EOF

cat > client/src/system/motionProfile.ts <<'EOF'
import { getSystemState } from "./systemState";

export function getMotionProfile() {
  const SYSTEM = getSystemState();
  const state = SYSTEM.systemState;

  return {
    velocity: state.velocity ?? 1,
    mode: state.motion ?? "STATIC"
  };
}
EOF

echo "✅ Visual grammar + motion profile installed"

# -----------------------------------------------------------------------------
# 4. Confirmation
# -----------------------------------------------------------------------------

echo ""
echo "🎯 WORLD STATE BOOTSTRAP COMPLETE"
echo "• Loaded once at app boot"
echo "• No providers"
echo "• No props"
echo "• No hooks"
echo "• UI is now a subscriber, not an owner"
echo ""
echo "You can now call getSystemState() anywhere, read-only."
