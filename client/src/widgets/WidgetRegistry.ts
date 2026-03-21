import MarketMovers from "./MarketMovers";
import ComicOfTheDay from "./ComicOfTheDay";
import UploadImage from "./UploadImage";
import CreatorSpotlight from "./CreatorSpotlight";
import KeyIssueAnalyzer from "./KeyIssueAnalyzer";
import CE50 from "./CE50";
import PPIX100 from "./PPIX100";
import VariantSpotlight from "./VariantSpotlight";
import LatestSales from "./LatestSales";
import TickerLegend from "./TickerLegend";

export const widgetRegistry = [
  { id: "market-movers", component: MarketMovers },
  { id: "comic-of-day", component: ComicOfTheDay },
  { id: "upload-image", component: UploadImage },
  { id: "creator-spotlight", component: CreatorSpotlight },
  { id: "key-issues", component: KeyIssueAnalyzer },
  { id: "ce50", component: CE50 },
  { id: "ppix100", component: PPIX100 },
  { id: "variant", component: VariantSpotlight },
  { id: "sales", component: LatestSales },
  { id: "legend", component: TickerLegend }
];
