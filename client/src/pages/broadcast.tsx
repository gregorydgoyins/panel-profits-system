export default function Broadcast() {
  return (
    <div
      style={{
        height: "100vh",
        width: "100vw",
        background: "#0f141a",
        color: "#e5e7eb",
        display: "grid",
        gridTemplateColumns: "1fr 2fr 1fr",
        gap: "16px",
        padding: "24px",
        boxSizing: "border-box",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ opacity: 0.5 }}>
        <h3>CONTEXT</h3>
      </div>

      <div>
        <h1>BROADCAST</h1>
        <p>Play of the Day goes here.</p>
      </div>

      <div style={{ opacity: 0.5 }}>
        <h3>VISUAL</h3>
      </div>
    </div>
  );
}
