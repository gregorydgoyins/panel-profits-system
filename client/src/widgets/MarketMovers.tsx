import { startRender, trackRender } from "../runtime/widgetRuntime";
export default function MarketMovers() {
  const __t = startRender(); return (
    <div style={{background:"#111",padding:"1rem"}}>
      📊 Market Movers (live data from Supabase)
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
