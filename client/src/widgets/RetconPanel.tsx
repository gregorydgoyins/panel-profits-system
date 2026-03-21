import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function RetconPanel() {
  const [result, setResult] = useState<any>(null); trackRender(componentName || "Unknown", __t);
  const [intent, setIntent] = useState("fix contradiction"); trackRender(componentName || "Unknown", __t);

  async function send() {
    const r = await axios.post(
      `/api/retcon/apply`,
      {
        intent,
        original: "Original timeline fragment",
        replacement: "Updated timeline fragment",
        importance: 1.0
      }
    ); trackRender(componentName || "Unknown", __t);
    setResult(r.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{
      background:"#111",
      padding:"1rem",
      margin:"1rem 0",
      border:"1px solid #333",
      borderRadius:"12px",
      color:"#0af"
    }}>
      <h3>📘 Retcon Engine</h3>

      <select value={intent} onChange={e => setIntent(e.target.value)}>
        <option>corrected detail</option>
        <option>new info</option>
        <option>fix contradiction</option>
        <option>repair timeline</option>
        <option>major rewrite</option>
        <option>multiverse correction</option>
      </select>

      <button onClick={send} style={{marginLeft:"1rem"}}>Apply</button>

      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(result,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
