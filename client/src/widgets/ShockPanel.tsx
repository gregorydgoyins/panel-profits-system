import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function ShockPanel() {
  const [out, setOut] = useState(null); trackRender(componentName || "Unknown", __t);

  async function runShockCheck() {
    const r = await axios.post(
      `/api/shocks`,
      {
        ticker: "ASM300",
        region: "US",
        sentiment: "neutral",
        narrativeEvent: "New villain first appearance",
        botData: { wyrm:{floatDrop:10}, goldenEgg:{score:50}, rottenEgg:{score:10}, arc:{crossovers:1}, story:{retcons:0} }
      }
    ); trackRender(componentName || "Unknown", __t);
    setOut(r.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{padding:"1rem",background:"#111",color:"#fff",border:"1px solid #333",borderRadius:"12px"}}>
      <h3>⚡ Market Shock Engine</h3>
      <button style={{padding:"0.5rem",margin:"1rem 0"}} onClick={runShockCheck}>
        Run Shock Scan
      </button>
      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(out,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
