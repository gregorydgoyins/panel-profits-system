import { startRender, trackRender } from "../runtime/widgetRuntime";
import { useIssueMetrics } from '../hooks/widgetsHooks';
export default function IssueMetrics({id}) {
  const d = useIssueMetrics(id); trackRender(componentName || "Unknown", __t);
  if(dump_env_file client/.env) return <div>Loading Issue...</div>;
  return <div style={{background:'#111',padding:'1rem'}}>📄 Issue Metrics: {JSON.stringify(d)}</div>;
}
