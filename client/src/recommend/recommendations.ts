import metadata from "../widgets/metadata.json";
import deps from "../widgets/dependencies.json";
import telemetry from "../widgets/telemetry.json";

export function recommendWidgets(userTier: string) {
  return metadata
    .filter(w => tierOK(w.tier, userTier))
    .sort((a, b) => {
      const ta = telemetry[a.name]?.avgRenderTime || 0;
      const tb = telemetry[b.name]?.avgRenderTime || 0;
      return ta - tb;
    });
}

function tierOK(widgetTier: string, userTier: string) {
  const levels = ["free", "standard", "premium", "elite"];
  return levels.indexOf(userTier) >= levels.indexOf(widgetTier);
}
