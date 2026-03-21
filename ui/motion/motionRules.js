export function getMotionProfile(sessionPhase) {
  switch (sessionPhase) {
    case "PRE_OPEN_STATION_RESET":
      return { intensity: 0.1, easing: "linear" };
    case "OPENING_DRIVE":
      return { intensity: 0.9, easing: "easeOut" };
    case "MIDDAY_DRIFT":
      return { intensity: 0.4, easing: "easeInOut" };
    case "AFTER_HOURS_THIN":
      return { intensity: 0.2, easing: "easeIn" };
    default:
      return { intensity: 0, easing: "none" };
  }
}
