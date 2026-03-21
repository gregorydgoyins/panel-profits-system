export default function MainWidgetGrid() {
  return (
    <div style={{
      padding: "1rem",
      display: "grid",
      gap: "1rem",
      gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))"
    }}>
      <div style={{ background: "#111", padding: "1rem" }}>Widget A</div>
      <div style={{ background: "#111", padding: "1rem" }}>Widget B</div>
      <div style={{ background: "#111", padding: "1rem" }}>Widget C</div>
    </div>
  );
}
