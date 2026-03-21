import { pulse } from "./pulse.js";
import { resolveMotionProfile } from "./motionResolver.js";
import { motionBus } from "./motionBus.js";

pulse.on("tick", ({ sessionPhase }) => {
  const motion = resolveMotionProfile();
  motionBus.emit("motion", motion);
});
