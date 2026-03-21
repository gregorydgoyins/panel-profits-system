import type { Express } from "express";
import pkg from 'pg';
const { Pool } = pkg;
import { rssNewsService } from "../services/rssNewsService.js";
import { newsAggregatorService } from "../services/newsAggregatorService.js";
import { marketMovingNewsService } from "../services/marketMovingNewsService.js";
import { parallelCoverScraper } from "../services/parallelCoverScraper.js";
import { hourlyRotation } from "../services/hourlyComicRotation.js";
import { bulkCoverIngestion } from "../services/bulkCoverIngestion.js";

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL, max: 5 });

// ── Character + creator entity lists for cross-reference ─────────────────────

const KNOWN_CHARACTERS = [
  'Spider-Man', 'Batman', 'Superman', 'Wolverine', 'Iron Man', 'Captain America',
  'Thor', 'Hulk', 'Black Panther', 'Wonder Woman', 'Flash', 'Green Lantern',
  'Aquaman', 'Deadpool', 'Venom', 'Carnage', 'Joker', 'Harley Quinn',
  'Lex Luthor', 'Thanos', 'Magneto', 'Doctor Doom', 'Galactus', 'Loki',
  'Black Widow', 'Hawkeye', 'Vision', 'Scarlet Witch', 'Ant-Man', 'Wasp',
  'Doctor Strange', 'Captain Marvel', 'Ms. Marvel', 'She-Hulk', 'Ghost Rider',
  'Punisher', 'Daredevil', 'Luke Cage', 'Iron Fist', 'Moon Knight',
  'Silver Surfer', 'Nova', 'Adam Warlock', 'Gambit', 'Rogue', 'Cyclops',
  'Storm', 'Jean Grey', 'Nightcrawler', 'Beast', 'Iceman', 'Angel',
  'Colossus', 'Jubilee', 'Psylocke', 'Cable', 'Bishop', 'Gamora',
  'Rocket Raccoon', 'Groot', 'Star-Lord', 'Drax', 'Nebula',
  'Nightwing', 'Robin', 'Batgirl', 'Red Hood', 'Oracle',
  'Green Arrow', 'Black Canary', 'Zatanna', 'Martian Manhunter',
];

const KNOWN_CREATORS = [
  'Stan Lee', 'Jack Kirby', 'Steve Ditko', 'Jim Steranko', 'Neal Adams',
  'Barry Windsor-Smith', 'Frank Miller', 'Todd McFarlane', 'Jim Lee',
  'Rob Liefeld', 'John Romita', 'John Romita Jr.', 'John Byrne',
  'Chris Claremont', 'Dave Cockrum', 'Walt Simonson', 'George Perez',
  'Marv Wolfman', 'Denny O\'Neil', 'Len Wein', 'Roy Thomas',
  'Gerry Conway', 'Roger Stern', 'Tom DeFalco', 'Peter David',
  'Mark Waid', 'Geoff Johns', 'Grant Morrison', 'Warren Ellis',
  'Garth Ennis', 'Brian Michael Bendis', 'Ed Brubaker', 'Matt Fraction',
  'Jason Aaron', 'Tom King', 'Scott Snyder', 'Donny Cates',
  'Jonathan Hickman', 'Al Ewing', 'Chip Kidd', 'Alex Ross',
  'Dave McKean', 'Bill Sienkiewicz', 'Mike Mignola', 'Brian Bolland',
];

// ── Entity extraction ─────────────────────────────────────────────────────────

function extractEntities(headline: string, description: string | null): {
  characters: string[];
  creators: string[];
} {
  const text = `${headline} ${description || ''}`.toLowerCase();
  return {
    characters: KNOWN_CHARACTERS.filter(c => text.includes(c.toLowerCase())),
    creators: KNOWN_CREATORS.filter(c => text.includes(c.toLowerCase())),
  };
}

// ── Related story scoring ─────────────────────────────────────────────────────

function getRelatedStories(
  stories: any[],
  currentId: string,
  currentKeywords: string[],
  limit = 4
): any[] {
  if (currentKeywords.length === 0) {
    return stories.filter(s => s.id !== currentId).slice(0, limit);
  }
  return stories
    .filter(s => s.id !== currentId)
    .map(s => {
      const overlap = (s.keywords || []).filter((k: string) => currentKeywords.includes(k)).length;
      return { ...s, _overlap: overlap };
    })
    .sort((a, b) => b._overlap - a._overlap || new Date(b.published_at).getTime() - new Date(a.published_at).getTime())
    .slice(0, limit)
    .map(({ _overlap, ...s }) => s);
}

// ── Issues to Watch from DB ───────────────────────────────────────────────────

async function findIssuesToWatch(characters: string[], creators: string[]): Promise<any[]> {
  if (characters.length === 0 && creators.length === 0) return [];

  try {
    const results: any[] = [];

    // Match by character name → series name
    for (const char of characters.slice(0, 3)) {
      const seriesName = char.replace(/[^\w\s-]/g, '').trim();
      const { rows } = await pool.query(`
        SELECT v.id, w.name as series_name, i.issue_number, i.year,
               v.asset_class, v.product_name,
               COALESCE(ce.image_url, hqe.cover_image_url) AS cover_image_url,
               gp.price_cents as fmv_cents, gp.grade
        FROM comic_instrument_market_artifacts v
        JOIN pp_issues i ON i.id = v.issue_id
        JOIN pp_series w ON w.id = i.work_id
        LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
        LEFT JOIN hammer_queue_entries hqe ON hqe.asset_id = v.id
        LEFT JOIN LATERAL (
          SELECT price_cents, grade
          FROM comic_market_instrument_grade_prices
          WHERE variant_id = v.id AND price_cents > 0 AND grade ~ '^[0-9]'
          ORDER BY price_cents DESC LIMIT 1
        ) gp ON true
        WHERE w.name ILIKE $1
          AND gp.price_cents IS NOT NULL
          AND (v.verification_status IS NULL OR v.verification_status NOT IN ('invalid','unregistered'))
        ORDER BY gp.price_cents DESC
        LIMIT 2
      `, [`%${seriesName}%`]);
      results.push(...rows);
      if (results.length >= 3) break;
    }

    // Match by creator name in series metadata
    if (results.length < 3 && creators.length > 0) {
      for (const creator of creators.slice(0, 2)) {
        const { rows } = await pool.query(`
          SELECT v.id, w.name as series_name, i.issue_number, i.year,
                 v.asset_class, v.product_name,
                 COALESCE(ce.image_url, hqe.cover_image_url) AS cover_image_url,
                 gp.price_cents as fmv_cents, gp.grade
          FROM comic_instrument_market_artifacts v
          JOIN pp_issues i ON i.id = v.issue_id
          JOIN pp_series w ON w.id = i.work_id
          LEFT JOIN pp_series_metadata sm ON sm.series_id = w.id
          LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
          LEFT JOIN hammer_queue_entries hqe ON hqe.asset_id = v.id
          LEFT JOIN LATERAL (
            SELECT price_cents, grade
            FROM comic_market_instrument_grade_prices
            WHERE variant_id = v.id AND price_cents > 0 AND grade ~ '^[0-9]'
            ORDER BY price_cents DESC LIMIT 1
          ) gp ON true
          WHERE sm.creative_team::text ILIKE $1
            AND gp.price_cents IS NOT NULL
            AND (v.verification_status IS NULL OR v.verification_status NOT IN ('invalid','unregistered'))
          ORDER BY gp.price_cents DESC
          LIMIT 2
        `, [`%${creator}%`]);
        results.push(...rows);
        if (results.length >= 3) break;
      }
    }

    // Deduplicate by artifact id
    const seen = new Set<string>();
    return results.filter(r => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    }).slice(0, 3);
  } catch (err) {
    console.error('[NEWS-DETAIL] issuesToWatch error:', err);
    return [];
  }
}

// ── Route registration ────────────────────────────────────────────────────────

export function registerNewsRoutes(app: Express) {
  app.get("/api/news/rss", async (req, res) => {
    try {
      const news = await newsAggregatorService.getAggregatedNews(200);
      res.json(news);
    } catch (error) {
      console.error('Error fetching news for ticker:', error);
      res.json([]);
    }
  });

  // ── Story detail with cross-reference ──────────────────────────────────────
  app.get("/api/news/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const story = rssNewsService.getById(id);

      if (!story) {
        return res.status(404).json({ error: 'Story not found' });
      }

      const entities = extractEntities(story.headline, story.description);
      const allStories = rssNewsService.getNews(200);
      const relatedStories = getRelatedStories(allStories, id, story.keywords || [], 4);
      const issuesToWatch = await findIssuesToWatch(entities.characters, entities.creators);

      res.json({
        story,
        entities,
        relatedStories,
        issuesToWatch,
      });
    } catch (error) {
      console.error('[NEWS-DETAIL] error:', error);
      res.status(500).json({ error: 'Failed to load story' });
    }
  });

  app.get("/api/scraper/status", async (req, res) => {
    try {
      const stats = parallelCoverScraper.getStats();
      res.json({
        isActive: parallelCoverScraper.isActive(),
        ...stats,
        runtime: stats.startTime ? Math.floor((Date.now() - stats.startTime.getTime()) / 1000) : 0,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get scraper status" });
    }
  });

  app.post("/api/scraper/start", async (req, res) => {
    try {
      if (parallelCoverScraper.isActive()) {
        res.json({ message: "Scraper already running", isActive: true });
        return;
      }
      parallelCoverScraper.start(30000);
      res.json({ message: "Parallel scraper started", isActive: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to start scraper" });
    }
  });

  app.post("/api/scraper/stop", async (req, res) => {
    try {
      parallelCoverScraper.stop();
      res.json({ message: "Scraper stop requested" });
    } catch (error) {
      res.status(500).json({ error: "Failed to stop scraper" });
    }
  });

  app.post("/api/rotation/refresh", async (req, res) => {
    try {
      await hourlyRotation.rotateComics();
      const comics = hourlyRotation.getRotatingComics();
      res.json({
        message: "Rotation refreshed",
        count: comics.length,
        sample: comics.slice(0, 5).map((c: any) => ({ title: c.title, publisher: c.publisher }))
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to refresh rotation" });
    }
  });

  app.get("/api/news/live-update", async (req, res) => {
    try {
      const update = await newsAggregatorService.generateLiveMarketUpdate();
      res.json(update);
    } catch (error) {
      console.error('Error generating live update:', error);
      res.json(null);
    }
  });

  app.get("/api/news/market-moving", async (req, res) => {
    try {
      const count = parseInt(req.query.count as string) || 50;
      const news = marketMovingNewsService.generateMarketNews(count);
      res.json({
        success: true,
        data: news,
        count: news.length,
        sentiment: marketMovingNewsService.getMarketSentiment(),
        activeSignals: marketMovingNewsService.getActiveVolatilitySignals().length,
      });
    } catch (error) {
      console.error('Error fetching market-moving news:', error);
      res.status(500).json({ success: false, error: "Failed to fetch market news" });
    }
  });

  app.get("/api/news/volatility/:symbol", async (req, res) => {
    try {
      const symbol = req.params.symbol.toUpperCase();
      const volatility = marketMovingNewsService.getVolatilityForSymbol(symbol);
      res.json({
        symbol,
        volatilityImpact: volatility,
        percentChange: (volatility * 100).toFixed(2),
      });
    } catch (error) {
      console.error('Error fetching volatility:', error);
      res.json({ symbol: req.params.symbol, volatilityImpact: 0, percentChange: '0.00' });
    }
  });

  app.get("/api/news/sentiment", async (req, res) => {
    try {
      const sentiment = marketMovingNewsService.getMarketSentiment();
      const signals = marketMovingNewsService.getActiveVolatilitySignals();
      res.json({
        ...sentiment,
        activeSignals: signals.length,
        topAffected: signals.slice(0, 10).map((s: any) => ({
          symbol: s.symbol,
          impact: (s.baseImpact * 100).toFixed(2) + '%',
        })),
      });
    } catch (error) {
      console.error('Error fetching sentiment:', error);
      res.json({ sentiment: 'neutral', strength: 0, activeSignals: 0, topAffected: [] });
    }
  });

  app.get("/api/news/latest", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const news = rssNewsService.getNews(limit);
      res.json({ success: true, data: news, count: news.length });
    } catch (error) {
      console.error('Error fetching news:', error);
      res.status(500).json({ success: false, error: "Failed to fetch news", data: [], count: 0 });
    }
  });

  app.post("/api/news/refresh", async (req, res) => {
    try {
      const news = await rssNewsService.fetchAllFeeds();
      res.json({ success: true, message: `Fetched ${news.length} news articles from RSS`, count: news.length });
    } catch (error) {
      console.error('Error refreshing news:', error);
      res.status(500).json({ success: false, error: "Failed to refresh news" });
    }
  });

  app.get("/api/news/status", async (req, res) => {
    try {
      const stats = rssNewsService.getStats();
      res.json({
        success: true,
        hasNews: stats.total > 0,
        total: stats.total,
        bySource: stats.bySource,
        lastFetch: stats.lastFetch,
        message: stats.total > 0 ? `${stats.total} articles from RSS feeds` : 'No news cached',
      });
    } catch (error) {
      console.error('Error checking news status:', error);
      res.status(500).json({ success: false, error: "Failed to check news status" });
    }
  });

  app.get("/api/bulk-ingestion/status", async (req, res) => {
    try {
      const stats = bulkCoverIngestion.getStats();
      res.json({
        isActive: bulkCoverIngestion.isActive(),
        ...stats,
        runtime: stats.startTime ? Math.floor((Date.now() - stats.startTime.getTime()) / 1000) : 0,
        sources: ['Internet Archive', 'Digital Comic Museum', 'Public Domain Collections'],
        message: 'No API keys required - uses free public archives'
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get bulk ingestion status" });
    }
  });

  app.post("/api/bulk-ingestion/start", async (req, res) => {
    try {
      if (bulkCoverIngestion.isActive()) {
        res.json({ message: "Bulk ingestion already running", isActive: true });
        return;
      }
      bulkCoverIngestion.start();
      res.json({ message: "Bulk cover ingestion started", isActive: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to start bulk ingestion" });
    }
  });

  app.post("/api/bulk-ingestion/run-once", async (req, res) => {
    try {
      const stats = await bulkCoverIngestion.runOnce();
      res.json({ message: "Single ingestion cycle complete", ...stats });
    } catch (error) {
      res.status(500).json({ error: "Failed to run ingestion cycle" });
    }
  });

  app.post("/api/bulk-ingestion/stop", async (req, res) => {
    try {
      bulkCoverIngestion.stop();
      res.json({ message: "Bulk ingestion stop requested" });
    } catch (error) {
      res.status(500).json({ error: "Failed to stop bulk ingestion" });
    }
  });
}

export async function initializeNewsService() {
  console.log('Initializing RSS news service...');
  try {
    await rssNewsService.initialize();
    console.log('RSS news service initialized');
  } catch (error) {
    console.error('Failed to initialize RSS news service:', error);
  }
}
