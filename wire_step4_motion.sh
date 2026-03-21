#!/usr/bin/env bash
set -e

echo "🎞️ PANEL PROFITS — STEP 4: MOTION BINDING"

# ---------- 1. Motion Resolver ----------
mkdir -p src/system

cat > src/system/motionResolver.ts <<'TS'
import { getMarketState } from "./marketState";

export function resolveMotion() {
  const state = getMarketState();

  switch (state.phase) {
    case "MARKET_OPEN":
      return { speed: 1.0, intensity: 1.0, blur: 0 };
    case "PRE_MARKET":
      return { speed: 0.6, intensity: 0.7, blur: 0 };
    case "AFTER_HOURS":
      return { speed: 0.4, intensity: 0.5, blur: 1 };
    case "WEEKEND":
      return { speed: 0.15, intensity: 0.2, blur: 2 };
    case "HOLIDAY":
      return { speed: 0.1, intensity: 0.15, blur: 3 };
    default:
      return { speed: 0.3, intensity: 0.4, blur: 1 };
  }
}
TS

# ---------- 2. CSS Motion Variables ----------
mkdir -p src/styles

cat > src/styles/motion.css <<'CSS'
:root {
  --motion-speed: 1;
  --motion-intensity: 1;
  --motion-blur: 0px;
}

.motion {
  transition:
    transform calc(400ms / var(--motion-speed)) ease-out,
    opacity calc(400ms / var(--motion-speed)) ease-out,
    filter calc(400ms / var(--motion-speed)) ease-out;
}

.motion-soft {
  transform: translateY(-1px);
}

.motion-hit {
  transform: translateY(-4px);
}

.motion-blur {
  filter: blur(var(--motion-blur));
}
CSS

# ---------- 3. Pulse → Motion Bridge ----------
cat > src/system/motionPulseBridge.ts <<'TS'
import { subscribePulse } from "./pulse";
import { resolveMotion } from "./motionResolver";

export function wireMotionPulse() {
  subscribePulse(() => {
    const motion = resolveMotion();
    const root = document.documentElement;

    root.style.setProperty("--motion-speed", String(motion.speed));
    root.style.setProperty("--motion-intensity", String(motion.intensity));
    root.style.setProperty("--motion-blur", motion.blur + "px");
  });
}
TS

# ---------- 4. Bootstrap Hook ----------
sed -i '/pulse.start/a import { wireMotionPulse } from "./motionPulseBridge";\nwireMotionPulse();' src/system/bootstrapStep3.js || true

# ---------- 5. Attach Motion to NewsTicker ----------
sed -i 's/className="/className="motion motion-soft /' \
  src/components/dashboard/NewsTicker.tsx || true

sed -i 's/motion-soft/motion-hit/' \
  src/components/dashboard/NewsTicker.tsx || true

# ---------- 6. Attach Motion to StockTicker ----------
sed -i 's/className="/className="motion motion-soft /' \
  src/components/dashboard/StockTicker.tsx || true

# ---------- 7. Restart ----------
echo "♻️ Restarting dev"
npm run dev:replit

echo "✅ STEP 4 COMPLETE — MARKET MOTION IS LIVE"
