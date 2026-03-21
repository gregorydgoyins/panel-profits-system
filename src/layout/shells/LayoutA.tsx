import { PrimaryField } from "../primitives/PrimaryField";
import { SupportStrip } from "../primitives/SupportStrip";

export function LayoutA() {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <PrimaryField />
      <SupportStrip />
    </div>
  );
}
