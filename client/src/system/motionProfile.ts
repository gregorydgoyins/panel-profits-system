import { getSystemState } from "./systemState";

export function getMotionProfile() {
  const SYSTEM = getSystemState();
  const state = SYSTEM.systemState;

  return {
    velocity: state.velocity ?? 1,
    mode: state.motion ?? "STATIC"
  };
}
