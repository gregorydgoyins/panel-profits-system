import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function FusionEventPanel() {
  const [data, setData] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function load() {
    const r = await axios.get(
      \`\/api/event/fusion\`
    ); trackRender(componentName || "Unknown", __t);
    setData(r.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{
      padding:"1rem",
      margin:"1rem 0",
      border:"1px solid #333",
      borderRadius:"12px",
      background:"#0a0a0a",
      color:"#0ff"
    }}>
      <h3>🟪 Cross-Universe Fusion Event</h3>
      <button onClick={load} style={{padding:"0.5rem",margin:"1rem 0"}}>
        Generate Event
      </button>
      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(data,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
