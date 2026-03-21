import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function EventPanel() {
  const [result, setResult] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function trigger() {
    const res = await axios.post(
      \`\/api/event/run\`,
      {
        stats: {
          marketValue: 1000,
          popularity: 1.0,
          volatility: 1.0
        }
      }
    ); trackRender(componentName || "Unknown", __t);
    setResult(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:"#111",padding:"1rem",margin:"1rem",border:"1px solid #333",borderRadius:"12px",color:"#0af"}}>
      <h3>🌌 Global Event Engine</h3>

      <button onClick={trigger}>Trigger Random Event</button>

      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(result,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
