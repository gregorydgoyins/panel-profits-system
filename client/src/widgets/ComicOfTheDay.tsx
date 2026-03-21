import { startRender, trackRender } from "../runtime/widgetRuntime";
import { useTickers } from "../hooks/useTickers";

export default function ComicOfTheDay() {
  const { tickers } = useTickers(); trackRender(componentName || "Unknown", __t);
  const pick = tickers[0];

  if (!pick) return <div>Loading...</div>;

  const __t = startRender(); return (
    <div>
      <h2>📘 Comic of the Day</h2>
      <p>{pick.symbol}</p>
      <p>{pick.name}</p>
    </div>
  ); trackRender(componentName || "Unknown", __t);
}
