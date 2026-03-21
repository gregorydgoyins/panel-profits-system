import fs from "fs";
import path from "path";

export default function RegistryRegenPlugin() {
  return {
    name: "registry-regen",
    configureServer(server) {
      const widgetsDir = path.join(process.cwd(), "src", "widgets");
      fs.watch(widgetsDir, { recursive: true }, () => {
        console.log("🔧 Widget change → Rebuilding registry + metadata…");
        try {
          require("../scripts/updateRegistry.js");
        } catch (err) {
          console.error("❌ Metadata regen failed:", err);
        }
      });
    },
  };
}
