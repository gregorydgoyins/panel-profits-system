import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function MultiverseSimulator() {
  const [shift, setShift] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function runShift() {
    const res = await axios.post(
      \`\/api/multiverse/shift\`,
      {}
    ); trackRender(componentName || "Unknown", __t);
    setShift(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:"#111",padding:"1rem",margin:"1rem",color:"#0af",border:"1px solid #333",borderRadius:"12px"}}>
      <h3>🌀 Multiverse Simulator</h3>
      <button onClick={runShift}>Generate Universe Shift</button>
      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(shift,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
