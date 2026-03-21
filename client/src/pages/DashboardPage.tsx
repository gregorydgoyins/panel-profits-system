import MarketOverview from "../components/dashboard/MarketOverview";
import NarrativeFeed from "../components/dashboard/NarrativeFeed";
import PortfolioSnapshot from "../components/dashboard/PortfolioSnapshot";
import AnalyticsPanel from "../components/dashboard/AnalyticsPanel";

export default function DashboardPage() {
  return (
    <div className="motion-enter dashboard-root">
      <header className="motion-enter dashboard-header">
        <h1>Panel Profits</h1>
      </header>

      <section className="motion-enter dashboard-tickers">
        <div className="motion-enter ticker">Market Ticker</div>
        <div className="motion-enter ticker">News Ticker</div>
      </section>

      <main className="motion-enter dashboard-grid">
        <MarketOverview />
        <NarrativeFeed />
        <PortfolioSnapshot />
        <AnalyticsPanel />
      </main>
    </div>
  );
}
