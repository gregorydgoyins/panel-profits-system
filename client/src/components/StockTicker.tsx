import { useEffect, useState } from "react";
import { pulse } from "../system/pulse";

export function StockTicker() {
  const [tick, setTick] = useState(0);

  useEffect(() => pulse.subscribe((t) => setTick(t)), []);

  return (
    <div style={{ padding: "6px 12px", fontSize: 13 }}>
      📈 Market Sync · {tick}
    </div>
  );
}
