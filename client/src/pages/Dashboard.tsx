import { NewsTicker } from "../components/NewsTicker";
import { StockTicker } from "../components/StockTicker";

export default function Dashboard() {
  return (
    <div style={{ padding: 12 }}>
      <NewsTicker />
      <StockTicker />
      <div style={{ marginTop: 20, opacity: 0.6 }}>
        Dashboard shell live — data will hydrate.
      </div>
    </div>
  );
}
