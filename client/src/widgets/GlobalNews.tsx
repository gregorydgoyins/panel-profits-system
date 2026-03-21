import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useEffect, useState } from "react";
import axios from "axios";

export default function GlobalNews() {
  const [d, setD] = useState(null); trackRender(componentName || "Unknown", __t);

  useEffect(() => {
    axios
      .get(`/api/world-news`)
      .then(r => setD(r.data))
      .catch(() => setD({ error: true })); trackRender(componentName || "Unknown", __t);
  }, []); trackRender(componentName || "Unknown", __t);

  if (!d) return <div style={{ color: "#888" }}>🌍 Loading international news…</div>;
  if (d.error) return <div style={{ color: "red" }}>World news unavailable</div>;

  const __t = startRender(); return (
    <div style={{
      padding:"1rem",
      background:"#111",
      color:"#fff",
      borderRadius:"12px",
      border:"1px solid #222",
      fontSize:"0.9rem"
    }}>
      <h3 style={{marginBottom:"0.5rem"}}>🌍 International Headlines + FX</h3>

      {Object.entries(d.news).map(([region, items]) => (
        <div key={region} style={{marginBottom:"1rem"}}>
          <h4>{region} — sentiment: {d.sentiment[region]}</h4>
          {items.map((n, idx) => (
            <div key={idx} style={{marginBottom:"0.2rem"}}>
              • {n.title}
            </div>
          ))}
        </div>
      ))}

      <h4>💱 FX Movers</h4>
      {Object.entries(d.fx).map(([pair, fx]) => {
        if (fx.error) return <div key={pair}>⚠ {pair} unavailable</div>;
        const c = fx.state === "up" ? "#00ff90" :
                  fx.state === "down" ? "#ff3377" : "#aaa";

        const __t = startRender(); return (
          <div key={pair} style={{color:c}}>
            {pair}: {fx.last.toFixed(4)} ({fx.change.toFixed(4)})
          </div>
        ); trackRender(componentName || "Unknown", __t);
      })}
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
