import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function MultiverseWeather() {
  const [r, setR] = useState<any>(null); trackRender(componentName || "Unknown", __t);

  async function run() {
    const res = await axios.post(
      \`\/api/multiverse/weather\`,
      {
        timelineA: [
          { event: "Battle Begins", character: "A", state: "active", timestamp: 1, truthScore: 0.9 },
          { event: "A inexplicably missing", character: "A", state: "gone", timestamp: 2, truthScore: 0.3, flag: "retroactive_change" }
        ],
        timelineB: [
          { event: "Battle Begins", character: "A", state: "active", timestamp: 1, truthScore: 0.9 },
          { event: "A wounded", character: "A", state: "injured", timestamp: 2, truthScore: 0.8 }
        ]
      }
    ); trackRender(componentName || "Unknown", __t);

    setR(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:'#111',padding:'1rem',margin:'1rem',borderRadius:'12px',color:'#ffa'}}>
      <h3>🌩️ Multiverse Narrative Weather</h3>
      <button onClick={run}>Run Weather Scan</button>
      <pre style={{whiteSpace:'pre-wrap'}}>
        {JSON.stringify(r, null, 2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
