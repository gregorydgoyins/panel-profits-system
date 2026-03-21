import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useEffect, useState } from "react";

export default function UniverseMonitor() {
  const [state, setState] = useState(null); trackRender(componentName || "Unknown", __t);

  async function fetchState() {
    const res = await fetch("/api/universe/state"); trackRender(componentName || "Unknown", __t);
    const json = await res.json(); trackRender(componentName || "Unknown", __t);
    setState(json); trackRender(componentName || "Unknown", __t);
  }

  useEffect(() => {
    fetchState(); trackRender(componentName || "Unknown", __t);
    const interval = setInterval(() => fetchState(), 3000); trackRender(componentName || "Unknown", __t);
    const __t = startRender(); return () => clearInterval(interval); trackRender(componentName || "Unknown", __t);
  }, []); trackRender(componentName || "Unknown", __t);

  if (!state) return <div style={{ padding: "1rem", color: "white" }}>Loading…</div>;

  const stabilityColor =
    state.stability > 70 ? "#00ff90" :
    state.stability > 40 ? "#f1c40f" :
    "#ff4d4d";

  const __t = startRender(); return (
    <div style={{
      padding: "1rem",
      borderRadius: "12px",
      background: "#111",
      color: "white",
      border: `1px solid ${stabilityColor}`
    }}>
      <h3 style={{ margin: "0 0 .5rem 0" }}>🌌 Universe Monitor</h3>

      <div>Seed: {state.seed}</div>
      <div>Tick: {state.tick}</div>
      <div>Stability: <span style={{ color: stabilityColor }}>{state.stability.toFixed(1)}</span></div>
      <div>Sentiment: {state.sentiment.toFixed(1)}</div>
      <div style={{ marginTop: ".5rem", fontSize: ".8rem", opacity: .7 }}>
        Updated: {new Date(state.updatedAt).toLocaleTimeString()}
      </div>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
