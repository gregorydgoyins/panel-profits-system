import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function MutationPanel() {
  const [r, setR] = useState<any>(null); trackRender(componentName || "Unknown", __t);
  const [type, setType] = useState("power_gain"); trackRender(componentName || "Unknown", __t);

  async function send() {
    const res = await axios.post(
      \`\/api/mutation/apply\`,
      {
        character: {
          name: "Wolverine",
          marketValue: 1000,
          popularity: 1.0,
          narrativeGravity: 1.0,
          futurePlotProb: 0.5
        },
        mutation: { type }
      }
    ); trackRender(componentName || "Unknown", __t);
    setR(res.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{background:"#111",padding:"1rem",margin:"1rem",border:"1px solid #333",borderRadius:"12px",color:"#0f8"}}>
      <h3>🧬 Mutation Engine</h3>

      <select value={type} onChange={e => setType(e.target.value)}>
        <option value="power_gain">Gain Power</option>
        <option value="power_loss">Lose Power</option>
        <option value="alignment_change">Alignment Shift</option>
        <option value="origin_change">Origin Retcon</option>
        <option value="arc_redirect">Arc Redirect</option>
        <option value="cosmic_event">Cosmic Event</option>
        <option value="rewrite">Full Rewrite</option>
      </select>

      <button onClick={send} style={{marginLeft:"1rem"}}>Mutate</button>

      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(r,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
