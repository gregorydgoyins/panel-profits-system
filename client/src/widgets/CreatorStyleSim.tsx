import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function CreatorStyleSim() {
  const [result, setResult] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function runSim() {
    const res = await axios.post(
      \`\/api/creator/sim\`,
      {
        creators: [
          { name: "hickman", weight: 0.6 },
          { name: "claremont", weight: 0.2 },
          { name: "morrison", weight: 0.2 }
        ]
      }
    ); trackRender(componentName || "Unknown", __t);

    setResult(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:'#111',padding:'1rem',margin:'1rem',borderRadius:'12px',color:'#0f0'}}>
      <h3>🧬 Creator Style Simulator</h3>
      <button onClick={runSim}>Simulate Style Fusion</button>
      <pre style={{whiteSpace:'pre-wrap'}}>
        {JSON.stringify(result, null, 2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
