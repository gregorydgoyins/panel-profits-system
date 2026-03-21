import MarketMovers from "../../widgets/MarketMovers";
import ComicOfDay from "../../widgets/ComicOfDay";
import LatestSales from "../../widgets/LatestSales";
import VariantSpotlight from "../../widgets/VariantSpotlight";
import TickerLegend from "../../widgets/TickerLegend";

export default function MainWidgetGrid() {
  return (
    <div
      style={{
        padding: "1.5rem",
        display: "grid",
        gap: "1.2rem",
        gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))"
      }}
    >
      <MarketMovers />
      <ComicOfDay />
      <LatestSales />
      <VariantSpotlight />
      <TickerLegend />
    </div>
  );
}
