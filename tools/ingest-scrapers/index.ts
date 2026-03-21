import * as fs from "fs";
import * as path from "path";
import { ScrapeOutput } from "../../shared/offline-schemas/reason-codes";

interface IngestionTarget {
  id: string;
  name: string;
  type: "rss" | "html" | "api" | "video_channel" | "auction";
  url: string;
  enabled: boolean;
  notes?: string;
}

const INGESTION_TARGETS: IngestionTarget[] = [
  { id: "cgc-news", name: "CGC News", type: "rss", url: "https://www.cgccomics.com/news/rss/", enabled: true },
  { id: "cbcs-news", name: "CBCS News", type: "rss", url: "https://www.cbcscomics.com/news/feed/", enabled: true },
  { id: "heritage-auctions", name: "Heritage Auctions Comics", type: "html", url: "https://comics.ha.com/", enabled: true, notes: "Major auction house" },
  { id: "comiclink", name: "ComicLink Auctions", type: "html", url: "https://www.comiclink.com/", enabled: true, notes: "Online auction platform" },
  { id: "mycomicshop", name: "MyComicShop", type: "html", url: "https://www.mycomicshop.com/", enabled: true },
  { id: "comicbeat", name: "The Comics Beat", type: "rss", url: "https://www.comicsbeat.com/feed/", enabled: true },
  { id: "bleedingcool", name: "Bleeding Cool", type: "rss", url: "https://bleedingcool.com/feed/", enabled: true },
  { id: "cbr", name: "Comic Book Resources", type: "rss", url: "https://www.cbr.com/feed/", enabled: true },
  { id: "newsarama", name: "Newsarama", type: "rss", url: "https://www.newsarama.com/feed/", enabled: false, notes: "Often returns 404" },
  { id: "youtube-cgc", name: "CGC Comics YouTube", type: "video_channel", url: "https://www.youtube.com/@CGCComics", enabled: true },
  { id: "youtube-cbcs", name: "CBCS YouTube", type: "video_channel", url: "https://www.youtube.com/@CBCSComics", enabled: true },
  { id: "gocollect", name: "GoCollect", type: "api", url: "https://gocollect.com/", enabled: true, notes: "Market data source" },
  { id: "gpanalysis", name: "GPAnalysis", type: "api", url: "https://gpanalysis.com/", enabled: true, notes: "Graded pricing" },
];

function listTargets(): void {
  console.log("=== Ingestion Source Registry ===\n");
  
  const grouped: Record<string, IngestionTarget[]> = {};
  INGESTION_TARGETS.forEach(t => {
    if (!grouped[t.type]) grouped[t.type] = [];
    grouped[t.type].push(t);
  });
  
  Object.entries(grouped).forEach(([type, targets]) => {
    console.log(`${type.toUpperCase()} (${targets.length}):`);
    targets.forEach(t => {
      const status = t.enabled ? "✓" : "✗";
      const notes = t.notes ? ` — ${t.notes}` : "";
      console.log(`  ${status} ${t.name} (${t.id})${notes}`);
    });
    console.log("");
  });
  
  const enabled = INGESTION_TARGETS.filter(t => t.enabled).length;
  console.log(`Total: ${INGESTION_TARGETS.length} | Enabled: ${enabled}`);
}

async function scrapeToFile(target: IngestionTarget): Promise<string | null> {
  const outputDir = path.join("data/offline/scrapes", target.type, target.id);
  fs.mkdirSync(outputDir, { recursive: true });
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outputPath = path.join(outputDir, `${timestamp}.json`);
  
  console.log(`[SCRAPE] Would fetch: ${target.url}`);
  console.log(`[SCRAPE] Output: ${outputPath}`);
  
  const mockOutput: ScrapeOutput = {
    source: target.id,
    source_url: target.url,
    scraped_at: new Date().toISOString(),
    content_type: target.type,
    raw_html: undefined,
    parsed_items: [],
    error: "MOCK: Actual fetch not implemented - disk dump only",
  };
  
  fs.writeFileSync(outputPath, JSON.stringify(mockOutput, null, 2));
  return outputPath;
}

async function runScrapeJob(targetIds?: string[]): Promise<void> {
  const targets = targetIds 
    ? INGESTION_TARGETS.filter(t => targetIds.includes(t.id) && t.enabled)
    : INGESTION_TARGETS.filter(t => t.enabled);
  
  console.log(`\n=== Scrape Job: ${targets.length} targets ===\n`);
  
  for (const target of targets) {
    try {
      const outputPath = await scrapeToFile(target);
      if (outputPath) {
        console.log(`  ✓ ${target.name}: ${outputPath}`);
      }
    } catch (e) {
      console.error(`  ✗ ${target.name}: ${e}`);
    }
  }
  
  console.log("\nScrape job complete. Outputs in data/offline/scrapes/");
}

function exportTargetList(): void {
  const outputPath = "data/offline/scrapes/targets.json";
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(INGESTION_TARGETS, null, 2));
  console.log(`Target list exported to: ${outputPath}`);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = process.argv.slice(2);
  const command = args[0];
  
  switch (command) {
    case "list":
      listTargets();
      break;
    case "scrape":
      const targets = args.slice(1);
      runScrapeJob(targets.length > 0 ? targets : undefined);
      break;
    case "export":
      exportTargetList();
      break;
    default:
      console.log("=== Ingestion Source Scrapers ===");
      console.log("");
      console.log("Commands:");
      console.log("  list              List all ingestion targets");
      console.log("  scrape [ids...]   Run scrape job (all enabled or specific IDs)");
      console.log("  export            Export target list to JSON");
      console.log("");
      console.log("Examples:");
      console.log("  npx tsx tools/ingest-scrapers/index.ts list");
      console.log("  npx tsx tools/ingest-scrapers/index.ts scrape cgc-news heritage-auctions");
      console.log("");
      listTargets();
  }
}

export { INGESTION_TARGETS, IngestionTarget, scrapeToFile, runScrapeJob };
