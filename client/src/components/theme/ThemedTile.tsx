import React from "react";

export default function ThemedTile({ children, style }) {
  return (
    <div
      style={{
        background: "var(--pp-card)",
        borderRadius: "16px",
        padding: "1rem",
        border: "1px solid var(--pp-border)",
        boxShadow:
          "0 0 10px rgba(0,0,0,0.4), 0 0 8px rgba(255,255,255,0.05) inset",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
