import React from "react";
import { getMarketLabel } from "../../lib/marketState";

export default function MarketStateOverlay() {
  const { label, color } = getMarketLabel();

  return (
    <div
      style={{
        position: "fixed",
        top: "1rem",
        right: "1rem",
        padding: "0.6rem 1rem",
        background: "rgba(0,0,0,0.55)",
        border: "1px solid rgba(255,255,255,0.15)",
        borderRadius: "12px",
        fontSize: "0.9rem",
        fontWeight: "600",
        color,
        backdropFilter: "blur(6px)",
        zIndex: 200,
      }}
    >
      {label}
    </div>
  );
}
