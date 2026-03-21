export function PrimaryField({ children }: { children?: React.ReactNode }) {
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        background: "#0b0b0b",
        border: "1px solid rgba(255,255,255,0.05)"
      }}
    >
      {children}
    </div>
  );
}
