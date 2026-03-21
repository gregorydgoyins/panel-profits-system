import { startRender, trackRender } from "../runtime/widgetRuntime";
import { usePPIX } from '../hooks/widgetsHooks';
export default function PPIXCard({ticker}) {
  const d = usePPIX(ticker); trackRender(componentName || "Unknown", __t);
  if(dump_env_file client/.env) return <div>Loading PPIX...</div>;
  return <div style={{background:'#111',padding:'1rem'}}>📈 PPIX100 ({ticker}): {JSON.stringify(d)}</div>;
}
