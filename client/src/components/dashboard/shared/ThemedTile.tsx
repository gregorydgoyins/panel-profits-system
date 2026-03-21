import React, { useState } from "react";
import clsx from "clsx";

const OUTER_RIM = "rgba(255,255,255,0.03)";
const HOVER_RIM = "rgba(0,150,255,0.45)";
const INNER_BG = "#111";

export default function ThemedTile({ children, className, onClick }: any) {
  const [hovered, setHovered] = useState(false);

  const baseShadow = `0 0 0 2px ${OUTER_RIM} inset, 0 4px 14px rgba(0,0,0,0.18)`;
  const hoverShadow = `0 0 0 2px ${OUTER_RIM} inset, 0 0 10px 2px ${HOVER_RIM}, 0 8px 22px rgba(0,0,0,0.22)`;

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={clsx("rounded-2xl p-4 cursor-pointer transition-shadow", className)}
      style={{
        boxShadow: hovered ? hoverShadow : baseShadow,
        background: INNER_BG,
        color: "white",
      }}
    >
      {children}
    </div>
  );
}
