import { useEffect, useState } from "react";
import { pulse } from "../system/pulse";

export function NewsTicker() {
  const [state, setState] = useState({ tick: 0, phase: "PRE" });

  useEffect(() => pulse.subscribe((t, p) => setState({ tick: t, phase: p })), []);

  return (
    <div style={{ padding: "6px 12px", fontSize: 13 }}>
      🗞️ {state.phase} MARKET · Pulse {state.tick}
    </div>
  );
}
