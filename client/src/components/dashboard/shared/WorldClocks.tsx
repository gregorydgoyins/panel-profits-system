import React from "react";
import { MARKETS } from "../../lib/worldMarkets";
import { getMarketStateFor } from "../../lib/worldClockEngine";

const STATE_COLOR = {
  premarket: "#ffaa33",
  open: "#00ff90",
  afterhours: "#33aaff",
  closed: "#777777",
  weekend: "#ff3377",
  holiday: "#ff4444",
  unknown: "#ffffff"
};

export function WorldClocksTop() {
  const entries = Object.entries(MARKETS);

  return (
    <div style={{ display: "flex", overflowX: "auto", padding: "0.5rem", background:"#111" }}>
      {entries.map(([key, m]) => {
        const state = getMarketStateFor(key);
        const color = STATE_COLOR[state];

        const time = new Date().toLocaleTimeString("en-US", {
          timeZone: m.tz,
          hour: "2-digit",
          minute: "2-digit"
        });

        return (
          <div key={key}
            style={{
              minWidth: "140px",
              marginRight: "1rem",
              padding: "0.3rem 0.6rem",
              background:"#000",
              border:"1px solid #222",
              borderRadius:"10px",
              color:"#fff"
            }}
          >
            <div style={{ fontSize:"0.8rem", opacity:0.8 }}>{key}</div>
            <div style={{ fontSize:"1.2rem" }}>{time}</div>
            <div style={{ fontSize:"0.75rem", marginTop:"0.2rem", color }}>
              {state.toUpperCase()}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WorldClocksFooter() {
  return (
    <div style={{
      padding:"0.5rem",
      background:"#111",
      color:"#666",
      textAlign:"center",
      fontSize:"0.75rem"
    }}>
      Market hours reflected in local exchange timezones.
    </div>
  );
}
