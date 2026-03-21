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
