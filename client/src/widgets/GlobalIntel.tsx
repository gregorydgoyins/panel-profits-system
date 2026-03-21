import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useEffect, useState } from "react";
import axios from "axios";

export default function GlobalIntel() {
  const [data, setData] = useState(null); trackRender(componentName || "Unknown", __t);

  useEffect(() => {
    axios.get(`/api/global-intel`)
      .then(r => setData(r.data))
      .catch(() => setData({error:true})); trackRender(componentName || "Unknown", __t);
  }, []); trackRender(componentName || "Unknown", __t);

  if (!data) return <div style={{color:"#999"}}>Loading global markets...</div>;

  if (data.error) return <div style={{color:"#f44"}}>Global intel error.</div>;

  const __t = startRender(); return (
    <div style={{
      padding:"1rem",
      background:"#111",
      color:"#fff",
      borderRadius:"12px",
      border:"1px solid #222"
    }}>
      <h3 style={{marginBottom:"0.6rem"}}>🌐 Global Market Intel</h3>

      {Object.entries(data.volatility).map(([k,v]) => {
        const heat = data.heatmap[k];
        const color =
          heat.state === "up" ? "#00ff90" :
          heat.state === "down" ? "#ff3377" :
          "#aaaaaa";

        const __t = startRender(); return (
          <div key={k} style={{marginBottom:"0.4rem"}}>
            <strong>{k}</strong> — <span style={{color}}>{heat.state}</span> | volatility: {v}
          </div>
        ); trackRender(componentName || "Unknown", __t);
      })}
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
