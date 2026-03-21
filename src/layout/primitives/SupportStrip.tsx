export function SupportStrip({ children }: { children?: React.ReactNode }) {
  return (
    <div
      style={{
        background: "#111",
        borderTop: "1px solid rgba(255,255,255,0.04)",
        borderLeft: "1px solid rgba(255,255,255,0.04)"
      }}
    >
      {children}
    </div>
  );
}
