import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function NarrativeProbability() {
  const [data, setData] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function run() {
    const res = await axios.post(
      \`\/api/probability/run\`,
      {
        timelineA: [
          { event: "Hero struck down", character: "A", state: "critical", truthScore: 0.7, source: "medium_trust" },
          { event: "Hero vanishes", character: "A", state: "gone", truthScore: 0.3, isRetcon: true }
        ],
        timelineB: [
          { event: "Hero struck down", character: "A", state: "critical", truthScore: 0.7 },
          { event: "Hero stabilized", character: "A", state: "injured", truthScore: 0.8 }
        ]
      }
    ); trackRender(componentName || "Unknown", __t);

    setData(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:'#111',padding:'1rem',margin:'1rem',borderRadius:'12px',color:'#8ff'}}>
      <h3>📈 Narrative Probability Engine</h3>
      <button onClick={run}>Run Probability Scan</button>
      <pre style={{whiteSpace:'pre-wrap'}}>
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
