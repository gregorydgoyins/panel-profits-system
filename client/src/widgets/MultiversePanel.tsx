import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function MultiversePanel() {
  const [data, setData] = useState(null); trackRender(componentName || "Unknown", __t);

  async function load() {
    const r = await axios.get(
      `/api/universe`
    ); trackRender(componentName || "Unknown", __t);
    setData(r.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{padding:"1rem",background:"#111",color:"#fff",border:"1px solid #333",borderRadius:"12px"}}>
      <h3>🌌 Multiverse Status</h3>
      <button onClick={load} style={{padding:"0.5rem",margin:"1rem 0"}}>
        Load Universe Data
      </button>
      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(data,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
