import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function FateSimulator() {
  const [result, setResult] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function runSim() {
    const payload = {
      character: {
        popularity: Math.random(),
        plotArmor: Math.random(),
        dangerLevel: Math.random(),
        wins: Math.floor(Math.random() * 10),
        losses: Math.floor(Math.random() * 10),
        recentEvents: [
          { type: "fight" },
          { type: Math.random() > 0.8 ? "death-hint" : "none" }
        ],
        lastEvent: Math.random() > 0.5 ? "power-up" : "injury"
      }
    };

    const res = await axios.post(
      \`\/api/fate/compute\`,
      payload
    ); trackRender(componentName || "Unknown", __t);

    setResult(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:'#111',padding:'1rem',margin:'1rem',borderRadius:'12px',color:'#0ff'}}>
      <h3>🔮 Character Fate Simulator</h3>
      <button onClick={runSim}>Simulate Fate</button>
      <pre style={{whiteSpace:'pre-wrap',fontSize:'0.8rem'}}>
        {JSON.stringify(result, null, 2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
