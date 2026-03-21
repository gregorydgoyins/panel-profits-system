import { useEffect } from "react";
import { pulse } from "../system/pulse";

export function StockTicker() {
  useEffect(() => {
    return pulse.subscribe((_, market) => {
      const ny = market.editorial.phase;
      const global = market.local;

      if (ny === "MARKET_OPEN") {
        console.log("📈 NY MARKET OPEN — authoritative moves");
      }

      if (global.TSE === "MARKET_OPEN" || global.LSE === "MARKET_OPEN") {
        console.log("🌍 GLOBAL LIQUIDITY PRESSURE DETECTED");
      }
    });
  }, []);

  return <div>Stock Ticker</div>;
}
