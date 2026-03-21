import { startRender, trackRender } from "../runtime/widgetRuntime";
import React, { useState } from "react";
import axios from "axios";

export default function CollapsePanel() {
  const [data, setData] = useState(null); trackRender(componentName || "Unknown", __t);

  async function load() {
    const r = await axios.get(
      \`\/api/collapse\`
    ); trackRender(componentName || "Unknown", __t);
    setData(r.data); trackRender(componentName || "Unknown", __t);
  }

  const __t = startRender(); return (
    <div style={{
      padding:"1rem",
      background:"#200",
      color:"#fff",
      border:"1px solid #500",
      borderRadius:"12px"
    }}>
      <h3>🔥 Reality Collapse Status</h3>
      <button onClick={load} style={{padding:"0.5rem",margin:"1rem 0"}}>
        Load Collapse Data
      </button>
      <pre style={{whiteSpace:"pre-wrap",fontSize:"0.8rem"}}>
        {JSON.stringify(data,null,2)}
      </pre>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
