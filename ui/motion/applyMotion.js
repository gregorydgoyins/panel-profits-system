import { motionBus } from "../../system/motionBus.js";

export function bindMotionToUI(apply) {
  motionBus.on("motion", motion => {
    apply(motion);
  });
}
