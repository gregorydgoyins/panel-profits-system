import { startRender, trackRender } from "../runtime/widgetRuntime";
export default function UploadImage() {
  const __t = startRender(); return (
    <div>
      <h2>📤 Upload Image</h2>
      <input type="file" />
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
