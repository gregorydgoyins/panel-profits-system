import React, { Suspense, lazy } from "react";
import "@/styles/rimlight.css";
import "./dashboard/styles/base.css";
import { Route, Switch, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { ToastProvider } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { NotificationSystemProvider } from "@/components/notifications/NotificationSystemProvider";
import { HouseThemeProvider } from "@/contexts/HouseThemeContext";
import { LandingPage } from "@/components/LandingPage";
import { StickyHeader } from "@/components/StickyHeader";
import { TopNavbar } from "@/components/TopNavbar";
import { GlobalMarketClocks } from "@/components/GlobalMarketClocks";
import { StreamingTickerWidget } from "@/components/dashboard/market/StreamingTickerWidget";
import { StockOnlyTicker } from "@/components/dashboard/market/StockOnlyTicker";
import { HammerEquityTicker } from "@/components/dashboard/market/HammerEquityTicker";
import { HammerAssetTicker } from "@/components/dashboard/market/HammerAssetTicker";
import { NewsTicker } from "@/components/dashboard/news/NewsTicker";
import { PlatformSearch } from "@/components/PlatformSearch";
import { Footer } from "@/components/Footer";
import { EntryTestGuard } from "@/components/EntryTestGuard";
import KnowledgeTestGuard from "@/components/KnowledgeTestGuard";
import NotFound from "@/pages/not-found";
import WidgetDemo from "@/pages/WidgetDemo";

// Essential pages only for Phase 0
// Auth
import AuthPage from "@/pages/auth";
import ComicIntro from "@/pages/ComicIntro";
import EntryTestPage from "@/pages/EntryTestPage";
import KnowledgeTestPage from "@/pages/KnowledgeTestPage";

// Dashboard
import DashboardPage from "@/pages/DashboardPage";
import Broadcast from "./pages/broadcast";
import TerminalPage from "@/pages/TerminalPage";

// Trading pages
import TradingPage from "@/pages/trading";
import TradingTerminalPage from "@/pages/TradingTerminal";

// Portfolio pages
import PortfolioPage from "@/pages/portfolio";
import WatchlistPage from "@/pages/watchlist";
import LeaderboardPage from "@/pages/LeaderboardPage";

// Portfolio detail pages
import PortfolioValuePage from "@/pages/portfolio/PortfolioValuePage";
import CashBalancePage from "@/pages/portfolio/CashBalancePage";
import MarketAssetsPage from "@/pages/portfolio/MarketAssetsPage";
import DayPLPage from "@/pages/portfolio/DayPLPage";
import TotalReturnPage from "@/pages/portfolio/TotalReturnPage";
import BuyingPowerPage from "@/pages/portfolio/BuyingPowerPage";
import OpenOrdersPage from "@/pages/portfolio/OpenOrdersPage";
import ActivePositionsPage from "@/pages/portfolio/ActivePositionsPage";
import WinRatePage from "@/pages/portfolio/WinRatePage";
import BestPerformerPage from "@/pages/portfolio/BestPerformerPage";
import WorstPerformerPage from "@/pages/portfolio/WorstPerformerPage";
import TotalAccountValuePage from "@/pages/portfolio/TotalAccountValuePage";

// Settings
import SettingsPage from "@/pages/settings";

// Certifications
import CertificationsPage from "@/pages/CertificationsPage";

// Easter Eggs
import EasterEggsPage from "@/pages/EasterEggsPage";
import { useEasterEggNotifications } from "@/hooks/useEasterEggNotifications";

// Investment Clubs
import InvestmentClubsPage from "@/pages/InvestmentClubsPage";
import InvestmentClubDetailPage from "@/pages/InvestmentClubDetailPage";

// Advanced Analytics
import AdvancedAnalytics from "@/pages/AdvancedAnalytics";

// News & Learning
import NewsPage from "@/pages/NewsPage";
import LearnPage from "@/pages/LearnPage";

// Asset Details
import AssetDetailPage from "@/pages/AssetDetailPage";

// Comic Detail Pages
import SeriesDetailPage from "@/pages/SeriesDetailPage";
import HistoricalSignificancePage from "@/pages/HistoricalSignificancePage";
import CreatorBioPage from "@/pages/CreatorBioPage";
import IssueDetailPage from "@/pages/IssueDetailPage";
import ComicBioPage from "@/pages/ComicBioPage";
import OrderDeskPage from "@/pages/OrderDeskPage";
import VillainBioPage from "@/pages/VillainBioPage";
import HenchmanBioPage from "@/pages/HenchmanBioPage";
import SuperheroBioPage from "@/pages/SuperheroBioPage";
import SidekickBioPage from "@/pages/SidekickBioPage";
import LocationBioPage from "@/pages/LocationBioPage";
import GadgetBioPage from "@/pages/GadgetBioPage";
import FranchiseBioPage from "@/pages/FranchiseBioPage";

// Comic of the Day Dedicated Pages
import ComicOfDayHistoricalPage from "@/pages/ComicOfDayHistoricalPage";
import ComicOfDayCreatorsPage from "@/pages/ComicOfDayCreatorsPage";
import ComicOfDayAboutPage from "@/pages/ComicOfDayAboutPage";

// Ticker Detail Pages
import TickerAssetDetailPage from "@/pages/TickerAssetDetailPage";
import MarketTickerDetailPage from "@/pages/MarketTickerDetailPage";

// Canon Market (Full-Depth View)
import CanonMarketPage from "@/pages/CanonMarketPage";

// Canon Diff Dashboard (Truth Machine)
import CanonDiffDashboard from "@/pages/CanonDiffDashboard";

// Narrative Detail Page
import NarrativeDetailPage from "@/pages/NarrativeDetailPage";

// Noir Case File Detail Pages (v2)
import NewsStoryDetailPage from "@/pages/NewsStoryDetailPage";
import StockInstrumentDetailPage from "@/pages/StockInstrumentDetailPage";
import NonStockAssetDetailPage from "@/pages/NonStockAssetDetailPage";

// Media Archive (hard enclosure — no raw external links)
import MediaRecordPage from "@/pages/MediaRecordPage";

// Hammer Detail Pages
import HammerEquityDetailPage from "@/pages/HammerEquityDetailPage";
import HammerAssetDetailPage from "@/pages/HammerAssetDetailPage";

// Cover Wall
import CoversPage from "@/pages/CoversPage";

// Widget Info
import WidgetInfoPage from "@/pages/WidgetInfoPage";

// Sandbox (detached replay harness)
import SandboxDashboard from "@/pages/sandbox/SandboxDashboard";

// Intelligence Views (lazy loaded for performance - 3,000+ lines combined)
import IntelligencePage from "@/pages/intelligence/IntelligencePage";
import AssetIntelPage from "@/pages/intelligence/AssetIntelPage";
import OraclePage from "@/pages/intelligence/OraclePage";
import PPIBPage from "@/pages/intelligence/PPIBPage";
const PublisherGovernance = lazy(() => import("@/pages/intelligence/PublisherGovernance"));
const AnchorInterpretation = lazy(() => import("@/pages/intelligence/AnchorInterpretation"));
const TierAssertion = lazy(() => import("@/pages/intelligence/TierAssertion"));

const LazyLoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[400px]">
    <div className="animate-pulse text-muted-foreground">Loading intelligence module...</div>
  </div>
);

function Router() {
  // DEMO MODE: Skip authentication, show dashboard directly
  return (
    <Switch>
      <Route path="/dashboard" component={TerminalPage} />
      <Route path="/dashboard-old" component={DashboardPage} />
      <Route path="/market/canon" component={CanonMarketPage} />
      <Route path="/canon-diff" component={CanonDiffDashboard} />
      <Route path="/entry-test" component={EntryTestPage} />
      <Route path="/knowledge-test" component={KnowledgeTestPage} />
      <Route path="/trading" component={TradingPage} />
      <Route path="/terminal" component={TradingTerminalPage} />
      <Route path="/portfolio/value" component={PortfolioValuePage} />
      <Route path="/portfolio/cash" component={CashBalancePage} />
      <Route path="/portfolio/assets" component={MarketAssetsPage} />
      <Route path="/portfolio/pnl" component={DayPLPage} />
      <Route path="/portfolio/returns" component={TotalReturnPage} />
      <Route path="/portfolio/buying-power" component={BuyingPowerPage} />
      <Route path="/broadcast" component={Broadcast} />
      <Route path="/portfolio/orders" component={OpenOrdersPage} />
      <Route path="/portfolio/positions" component={ActivePositionsPage} />
      <Route path="/portfolio/win-rate" component={WinRatePage} />
      <Route path="/portfolio/best-performer" component={BestPerformerPage} />
      <Route path="/portfolio/worst-performer" component={WorstPerformerPage} />
      <Route
        path="/portfolio/account-value"
        component={TotalAccountValuePage}
      />
      <Route path="/portfolio" component={PortfolioPage} />
      <Route path="/watchlist" component={WatchlistPage} />
      <Route path="/leaderboard" component={LeaderboardPage} />
      <Route path="/certifications" component={CertificationsPage} />
      <Route path="/easter-eggs" component={EasterEggsPage} />
      <Route path="/investment-clubs" component={InvestmentClubsPage} />
      <Route
        path="/investment-clubs/:id"
        component={InvestmentClubDetailPage}
      />
      <Route path="/analytics" component={AdvancedAnalytics} />
      <Route path="/news" component={NewsPage} />
      <Route path="/news/:id" component={NewsStoryDetailPage} />
      <Route path="/learn/:id?" component={LearnPage} />
      <Route path="/archive/media/:mediaId" component={MediaRecordPage} />
      <Route path="/asset/equity/:id" component={HammerEquityDetailPage} />
      <Route path="/asset/index/:symbol" component={HammerAssetDetailPage} />
      <Route path="/asset/options/:symbol" component={HammerAssetDetailPage} />
      <Route path="/asset/credit/:symbol" component={HammerAssetDetailPage} />
      <Route path="/asset/volatility/:symbol" component={HammerAssetDetailPage} />
      <Route path="/asset/swaps/:symbol" component={HammerAssetDetailPage} />
      <Route path="/asset/:assetId" component={AssetDetailPage} />
      <Route path="/series/:series" component={SeriesDetailPage} />
      <Route
        path="/historical-significance/:id"
        component={HistoricalSignificancePage}
      />
      <Route path="/creator/:name" component={CreatorBioPage} />
      <Route path="/issue/:id" component={IssueDetailPage} />
      <Route path="/comic-bio/:id" component={ComicBioPage} />
      <Route path="/order-desk/:assetId" component={OrderDeskPage} />
      <Route
        path="/comic-of-day/historical"
        component={ComicOfDayHistoricalPage}
      />
      <Route path="/comic-of-day/creators" component={ComicOfDayCreatorsPage} />
      <Route path="/comic-of-day/about" component={ComicOfDayAboutPage} />
      <Route path="/villain/:id" component={VillainBioPage} />
      <Route path="/henchman/:id" component={HenchmanBioPage} />
      <Route path="/superhero/:id" component={SuperheroBioPage} />
      <Route path="/sidekick/:id" component={SidekickBioPage} />
      <Route path="/location/:id" component={LocationBioPage} />
      <Route path="/gadget/:id" component={GadgetBioPage} />
      <Route path="/franchise/:name" component={FranchiseBioPage} />
      <Route path="/ticker/:symbol" component={TickerAssetDetailPage} />
      <Route path="/market/:id" component={MarketTickerDetailPage} />
      <Route path="/stock/:symbol" component={StockInstrumentDetailPage} />
      <Route path="/collectible/:symbol" component={NonStockAssetDetailPage} />
      <Route path="/narrative/:id" component={NarrativeDetailPage} />
      <Route path="/covers" component={CoversPage} />
      <Route path="/widget-info/:widgetId" component={WidgetInfoPage} />
      <Route path="/sandbox" component={SandboxDashboard} />
      <Route path="/settings" component={SettingsPage} />
      <Route path="/intelligence" component={IntelligencePage} />
      <Route path="/intelligence/oracle" component={OraclePage} />
      <Route path="/intelligence/ppib" component={PPIBPage} />
      <Route path="/intelligence/asset/:assetId" component={AssetIntelPage} />
      <Route path="/intelligence/publisher-governance">
        <Suspense fallback={<LazyLoadingFallback />}>
          <PublisherGovernance />
        </Suspense>
      </Route>
      <Route path="/intelligence/anchor-interpretation">
        <Suspense fallback={<LazyLoadingFallback />}>
          <AnchorInterpretation />
        </Suspense>
      </Route>
      <Route path="/intelligence/tier-assertion">
        <Suspense fallback={<LazyLoadingFallback />}>
          <TierAssertion />
        </Suspense>
      </Route>
      <Route path="/" component={TerminalPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <NotificationSystemProvider>
          <HouseThemeProvider defaultHouse="heroes">
            <Switch>
              <Route>
                <AuthenticatedLayout />
              </Route>
            </Switch>
          </HouseThemeProvider>
        </NotificationSystemProvider>
        <Toaster />
      </ToastProvider>
    </QueryClientProvider>
  );
}

function EasterEggMonitor() {
  useEasterEggNotifications();
  return null;
}

function AuthenticatedLayout() {
  const [location] = useLocation();
  // News story detail pages get an immersive layout — no equity tickers pushing content down
  const isNewsDetail = /^\/news\/[^/]+/.test(location);

  // DEMO MODE: Skip all auth checks and guards, show dashboard directly
  return (
    <div className="h-screen flex flex-col bg-background text-foreground">
      {/* Sticky header: Welcome banner + Top Nav + News + Global Clocks + Search */}
      <div className="flex-shrink-0 sticky top-0 z-50">
        <StickyHeader />
        <TopNavbar />
        <NewsTicker />
        <GlobalMarketClocks />
        {!isNewsDetail && <PlatformSearch />}
      </div>

      {/* Main scrollable area - Stock Ticker and content scroll under the clocks */}
      <main className="flex-1 overflow-y-auto">
        {!isNewsDetail && (
          <>

            {/* Hammer Queue Tickers — Equity (top) + Assets (bottom) */}
            <div className="relative z-40">
              <HammerEquityTicker />
              <div className="border-t border-white/10" />
              <HammerAssetTicker />
            </div>
          </>
        )}

        {/* Main content area with footer at end */}
        <div className={isNewsDetail ? '' : 'max-w-[1920px] mx-auto px-6 pt-2 pb-6'}>
          <Router />
        </div>
        {!isNewsDetail && <Footer />}
      </main>
    </div>
  );
}
