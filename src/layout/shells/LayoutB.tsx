import { PrimaryField } from "../primitives/PrimaryField";
import { SupportStrip } from "../primitives/SupportStrip";

export function LayoutB() {
  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <div style={{ flex: 7 }}>
        <PrimaryField />
      </div>
      <div style={{ flex: 3 }}>
        <SupportStrip />
      </div>
    </div>
  );
}
