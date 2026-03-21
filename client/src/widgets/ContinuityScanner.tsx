import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function ContinuityScanner() {
  const [result, setResult] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function runScan() {
    const res = await axios.post(
      \`\/api/continuity/run\`,
      {
        timelineA: [
          { event: "X dies", character: "X", state: "dead", timestamp: 1, truthScore: 0.9 },
          { event: "X alive??", character: "X", state: "alive", timestamp: 2, truthScore: 0.2, flag: "overwrites_previous" }
        ],
        timelineB: [
          { event: "X dies", character: "X", state: "dead", timestamp: 1, truthScore: 0.9 },
          { event: "X funeral", character: "X", state: "dead", timestamp: 2, truthScore: 0.8 }
        ]
      }
    ); trackRender(componentName || "Unknown", __t);

    setResult(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:'#111',padding:'1rem',margin:'1rem',borderRadius:'12px',color:'#0ff'}}>
      <h3>⏳ Continuity Stability Scanner</h3>
      <button onClick={runScan}>Run Continuity Scan</button>
      <pre style={{whiteSpace:'pre-wrap'}}>
        {JSON.stringify(result, null, 2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
