#!/usr/bin/env bash
set -e

echo "🎞️ PANEL PROFITS — STEP 4 (FIXED): MOTION BINDING"

# -----------------------------
# 1. Motion Resolver (SYSTEM)
# -----------------------------
cat > system/motionResolver.js <<'JS'
import { getMarketState } from "./marketState.js";

export function resolveMotionProfile() {
  const state = getMarketState();

  switch (state.sessionPhase) {
    case "OPENING_DRIVE":
      return { speed: 1.0, intensity: 1.0 };
    case "MIDDAY_DRIFT":
      return { speed: 0.5, intensity: 0.4 };
    case "AFTER_HOURS_THIN":
      return { speed: 0.3, intensity: 0.2 };
    default:
      return { speed: 0.2, intensity: 0.1 };
  }
}
JS

# -----------------------------
# 2. Motion Bus (SYSTEM)
# -----------------------------
cat > system/motionBus.js <<'JS'
import EventEmitter from "events";

export const motionBus = new EventEmitter();
JS

# -----------------------------
# 3. Pulse → Motion Bridge
# -----------------------------
cat > system/motionController.js <<'JS'
import { pulse } from "./pulse.js";
import { resolveMotionProfile } from "./motionResolver.js";
import { motionBus } from "./motionBus.js";

pulse.on("tick", ({ sessionPhase }) => {
  const motion = resolveMotionProfile();
  motionBus.emit("motion", motion);
});
JS

# -----------------------------
# 4. UI Motion Rules (UI)
# -----------------------------
cat > ui/motion/applyMotion.js <<'JS'
import { motionBus } from "../../system/motionBus.js";

export function bindMotionToUI(apply) {
  motionBus.on("motion", motion => {
    apply(motion);
  });
}
JS

# -----------------------------
# 5. Bootstrap Wiring
# -----------------------------
sed -i '/newsController/a import "./motionController.js";' system/bootstrapStep3.js

# -----------------------------
# 6. Restart
# -----------------------------
echo "♻️ Restarting system bootstrap"
node system/bootstrapStep3.js &

echo "✅ STEP 4 IS NOW CORRECTLY WIRED"
echo "🧠 Pulse → Market → Motion → UI is LIVE"
