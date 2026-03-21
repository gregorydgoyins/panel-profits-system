import { startRender, trackRender } from "../runtime/widgetRuntime";
import { useHeroCard } from '../hooks/widgetsHooks';
export default function HeroSpotlight({name}) {
  const d = useHeroCard(name); trackRender(componentName || "Unknown", __t);
  if(dump_env_file client/.env) return <div>Loading Hero...</div>;
  return <div style={{background:'#111',padding:'1rem'}}>🦸 Hero: {JSON.stringify(d)}</div>;
}
