import telemetry from "../widgets/telemetry.json";

export function trackRender(widgetName: string, start: number) {
  const ms = performance.now() - start;

  telemetry[widgetName] = telemetry[widgetName] || {};
  telemetry[widgetName].renders = (telemetry[widgetName].renders || 0) + 1;
  telemetry[widgetName].avgRenderTime =
    (telemetry[widgetName].avgRenderTime || 0 + ms) / 2;
  telemetry[widgetName].lastRender = new Date().toISOString();

  fetch("/api/telemetry/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ widgetName, data: telemetry[widgetName] })
  }).catch(() => {});
}

export function startRender() {
  return performance.now();
}
