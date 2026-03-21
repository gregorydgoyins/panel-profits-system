import { PrimaryField } from "../primitives/PrimaryField";
import { SupportStrip } from "../primitives/SupportStrip";
import { SystemChrome } from "../primitives/SystemChrome";

export function LayoutC() {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <div style={{ flex: 6 }}>
        <PrimaryField />
      </div>
      <div style={{ flex: 2 }}>
        <SupportStrip />
      </div>
      <div style={{ flex: 2 }}>
        <SystemChrome />
      </div>
    </div>
  );
}
