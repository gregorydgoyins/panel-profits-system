export default function DashboardPage() {
  return (
    <div style={styles.stage}>
      <div style={styles.left}>MARKET</div>
      <div style={styles.center}>BROADCAST</div>
      <div style={styles.right}>ORDER BOOK</div>
    </div>
  );
}

const styles = {
  stage: {
    display: "grid",
    gridTemplateColumns: "1fr 2fr 1fr",
    height: "100vh",
    background: "#0b0d10",
    color: "#e6e6e6",
    fontFamily: "Inter, system-ui, sans-serif",
  },
  left: {
    borderRight: "1px solid rgba(255,255,255,0.08)",
    padding: "16px",
  },
  center: {
    padding: "16px",
  },
  right: {
    borderLeft: "1px solid rgba(255,255,255,0.08)",
    padding: "16px",
  },
};
