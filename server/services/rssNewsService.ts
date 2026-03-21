import Parser from 'rss-parser';
import OpenAI from 'openai';

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || ''
});

export interface NewsItem {
  id: string;
  headline: string;
  url: string;
  published_at: string;
  source: string;
  description: string | null;
  image_url: string | null;
  fetched_at: string;
  region: 'us' | 'uk' | 'global';
  keywords: string[];
  score?: number;
}

interface ScoredItem extends NewsItem {
  score: number;
}

export const RSS_FEEDS = [
  { url: 'https://www.cbr.com/feed/',                               source: 'CBR',             region: 'us'     as const },
  { url: 'https://bleedingcool.com/feed/',                          source: 'Bleeding Cool',   region: 'uk'     as const },
  { url: 'https://www.comicsbeat.com/feed/',                        source: 'The Beat',        region: 'us'     as const },
  { url: 'https://aiptcomics.com/feed/',                            source: 'AIPT Comics',     region: 'us'     as const },
  { url: 'https://icv2.com/rss',                                    source: 'ICv2',            region: 'us'     as const },
  { url: 'https://www.gamesradar.com/newsarama/rss',                source: 'Newsarama',       region: 'us'     as const },
  { url: 'https://www.cgccomics.com/news/rss/',                     source: 'CGC',             region: 'us'     as const },
  { url: 'https://comics.ha.com/rss/auction/weekly',                source: 'Heritage',        region: 'us'     as const },
  { url: 'https://www.multiversitycomics.com/feed/',                 source: 'Multiversity',    region: 'us'     as const },
  { url: 'https://www.majorspoilers.com/feed/',                     source: 'Major Spoilers',  region: 'us'     as const },
  { url: 'https://www.brokenfrontier.com/feed/',                    source: 'Broken Frontier', region: 'uk'     as const },
  { url: 'https://www.animenewsnetwork.com/news/rss.xml?ann-edition=us', source: 'ANN',        region: 'global' as const },
];

// Tier 1: Hard include — any story containing these terms is comic-relevant (score = 9)
const HARD_INCLUDE_KEYWORDS = [
  'cgc', 'cbcs', 'graded', 'grading', 'key issue', 'first appearance', 'variant cover', 'variant edition',
  'newsstand', 'print run', 'census', 'auction record', 'record sale', 'heritage auction', 'comiclink',
  'marvel comics', 'dc comics', 'image comics', 'dark horse', 'idw', 'boom studios', 'valiant', 'dynamite',
  'spider-man', 'batman', 'superman', 'wolverine', 'x-men', 'avengers', 'fantastic four',
  'iron man', 'captain america', 'thor', 'hulk', 'deadpool', 'venom', 'black panther',
  'wonder woman', 'flash', 'green lantern', 'aquaman', 'justice league', 'teen titans',
  'joker', 'harley quinn', 'lex luthor', 'thanos', 'magneto', 'doctor doom',
  'stan lee', 'jack kirby', 'steve ditko', 'jim steranko', 'neal adams', 'barry windsor-smith',
  'frank miller', 'todd mcfarlane', 'jim lee', 'rob liefeld', 'john romita',
  'manga', 'one piece', 'dragon ball', 'naruto', 'attack on titan', 'demon slayer',
  'comic book', 'graphic novel', 'trade paperback', 'omnibus', 'collected edition',
  'annual', 'special edition', 'crossover event', 'limited series', 'ongoing series',
  'relaunch', 'reboot', 'retcon', 'continuity', 'canon', 'origin story', 'story arc',
  'writer', 'artist', 'penciler', 'inker', 'colorist', 'letterer', 'cover artist',
  'sdcc', 'san diego comic-con', 'nycc', 'free comic book day', 'fcbd',
];

// Tier 2: Hard exclude — junk with no comic context
const HARD_EXCLUDE_KEYWORDS = [
  'recipe', 'cooking', 'restaurant', 'real estate', 'mortgage', 'finance tip',
  'crypto', 'bitcoin', 'nft', 'stock market tip', 'sports score', 'nfl', 'nba', 'mlb',
  'fashion trend', 'beauty tip', 'makeup tutorial',
];

const EXTRACT_KEYWORDS = [
  'spider-man', 'batman', 'superman', 'wolverine', 'x-men', 'avengers', 'hulk', 'thor',
  'iron man', 'captain america', 'deadpool', 'venom', 'black panther', 'wonder woman',
  'flash', 'green lantern', 'aquaman', 'joker', 'harley quinn', 'thanos', 'magneto',
  'first appearance', 'key issue', 'variant', 'cgc', 'cbcs', 'graded', 'auction',
  'record sale', 'print run', 'newsstand', 'marvel', 'dc', 'image', 'dark horse',
  'manga', 'one piece', 'naruto', 'dragon ball', 'anime',
  'relaunch', 'crossover', 'limited series', 'omnibus', 'graphic novel',
  'stan lee', 'jack kirby', 'frank miller', 'todd mcfarlane', 'jim lee',
];

class RssNewsService {
  private parser: Parser;
  private newsQueue: NewsItem[] = [];
  private lastFetch: Date | null = null;
  private isFetching = false;
  private fetchInterval: NodeJS.Timeout | null = null;
  private scoreCache: Map<string, number> = new Map();

  constructor() {
    this.parser = new Parser({
      timeout: 12000,
      headers: {
        'User-Agent': 'PanelProfits/2.0 (comic news aggregator)',
        'Accept': 'application/rss+xml, application/xml, text/xml'
      }
    });
  }

  private tierFilter(title: string, description: string | null): 'include' | 'exclude' | 'ambiguous' {
    const text = `${title} ${description || ''}`.toLowerCase();
    if (HARD_EXCLUDE_KEYWORDS.some(kw => text.includes(kw))) return 'exclude';
    if (HARD_INCLUDE_KEYWORDS.some(kw => text.includes(kw))) return 'include';
    return 'ambiguous';
  }

  private extractKeywords(title: string, description: string | null): string[] {
    const text = `${title} ${description || ''}`.toLowerCase();
    return EXTRACT_KEYWORDS.filter(kw => text.includes(kw));
  }

  private generateId(url: string, title: string): string {
    const combined = `${url}|${title}`;
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `rss_${Math.abs(hash).toString(36)}`;
  }

  private extractImage(item: any): string | null {
    if (item.enclosure?.url) return item.enclosure.url;
    if (item['media:content']?.$.url) return item['media:content'].$.url;
    if (item['media:thumbnail']?.$.url) return item['media:thumbnail'].$.url;
    const content = item['content:encoded'] || item.content || '';
    const imgMatch = content.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch) return imgMatch[1];
    return null;
  }

  async scoreWithAI(items: NewsItem[]): Promise<ScoredItem[]> {
    if (items.length === 0) return [];
    const scoredItems: ScoredItem[] = [];
    const itemsToScore: NewsItem[] = [];

    for (const item of items) {
      if (this.scoreCache.has(item.id)) {
        scoredItems.push({ ...item, score: this.scoreCache.get(item.id)! });
      } else {
        itemsToScore.push(item);
      }
    }

    if (itemsToScore.length === 0) return scoredItems;

    for (let i = 0; i < itemsToScore.length; i += 20) {
      const batch = itemsToScore.slice(i, i + 20);
      try {
        const prompt = `Rate each headline 0-10 for relevance to comic books, graphic novels, manga, or the comic collecting market. Return ONLY a JSON array [{id, score}]. 0 = irrelevant, 10 = directly about comics/collecting.\n\nHeadlines:\n${batch.map(item => `ID: ${item.id} | Title: ${item.headline}`).join('\n')}`;

        const response = await openrouter.chat.completions.create({
          model: 'google/gemini-2.0-flash-001',
          messages: [
            { role: 'system', content: 'You are an expert in comic books and the collector market. Rate headlines for relevance.' },
            { role: 'user', content: prompt }
          ],
          response_format: { type: 'json_object' }
        });

        const content = response.choices[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          const results = Array.isArray(parsed) ? parsed : (parsed.scores || parsed.results || parsed.data || []);
          for (const res of results) {
            if (res.id && typeof res.score === 'number') {
              this.scoreCache.set(res.id, res.score);
              const orig = batch.find(it => it.id === res.id);
              if (orig) scoredItems.push({ ...orig, score: res.score });
            }
          }
        }
      } catch (error) {
        console.error(`[RSS] AI scoring error:`, error);
        for (const item of batch) {
          if (!this.scoreCache.has(item.id)) {
            scoredItems.push({ ...item, score: 5 });
            this.scoreCache.set(item.id, 5);
          }
        }
      }
    }

    return scoredItems;
  }

  async fetchFromFeed(feedConfig: typeof RSS_FEEDS[0]): Promise<{ hardInclude: NewsItem[]; ambiguous: NewsItem[] }> {
    const hardInclude: NewsItem[] = [];
    const ambiguous: NewsItem[] = [];

    try {
      const feed = await this.parser.parseURL(feedConfig.url);
      const now = new Date().toISOString();

      for (const item of feed.items.slice(0, 30)) {
        if (!item.title || !item.link) continue;
        const desc = item.contentSnippet?.slice(0, 400) || null;
        const verdict = this.tierFilter(item.title, desc);
        if (verdict === 'exclude') continue;

        const newsItem: NewsItem = {
          id: this.generateId(item.link, item.title),
          headline: item.title.trim(),
          url: item.link,
          published_at: item.pubDate || item.isoDate || now,
          source: feedConfig.source,
          description: desc,
          image_url: this.extractImage(item),
          fetched_at: now,
          region: feedConfig.region,
          keywords: this.extractKeywords(item.title, desc),
        };

        if (verdict === 'include') {
          hardInclude.push({ ...newsItem, score: 9 });
        } else {
          ambiguous.push(newsItem);
        }
      }

      console.log(`[RSS] ${feedConfig.source}: ${hardInclude.length} direct + ${ambiguous.length} ambiguous`);
    } catch (error) {
      console.error(`[RSS] Error fetching ${feedConfig.source}:`, error instanceof Error ? error.message : 'Unknown error');
    }

    return { hardInclude, ambiguous };
  }

  async fetchAllFeeds(): Promise<NewsItem[]> {
    if (this.isFetching) {
      console.log('[RSS] Already fetching, returning cached queue');
      return this.newsQueue;
    }

    this.isFetching = true;
    const allHardInclude: Map<string, NewsItem> = new Map();
    const allAmbiguous: Map<string, NewsItem> = new Map();

    try {
      console.log(`[RSS] Fetching from ${RSS_FEEDS.length} comic news feeds...`);

      const results = await Promise.allSettled(RSS_FEEDS.map(feed => this.fetchFromFeed(feed)));

      for (const result of results) {
        if (result.status === 'fulfilled') {
          for (const item of result.value.hardInclude) {
            if (!allHardInclude.has(item.id)) allHardInclude.set(item.id, item);
          }
          for (const item of result.value.ambiguous) {
            if (!allAmbiguous.has(item.id) && !allHardInclude.has(item.id)) {
              allAmbiguous.set(item.id, item);
            }
          }
        }
      }

      console.log(`[RSS] Tier 1 pass: ${allHardInclude.size} direct-include stories`);

      // Only AI-score the ambiguous batch (much smaller set)
      const ambiguousItems = Array.from(allAmbiguous.values());
      const aiScored = ambiguousItems.length > 0 ? await this.scoreWithAI(ambiguousItems) : [];
      const aiPassed = aiScored.filter(item => (item.score ?? 0) >= 6);

      console.log(`[RSS] Tier 2 (AI): ${aiPassed.length}/${ambiguousItems.length} ambiguous stories passed`);

      const combined = [
        ...Array.from(allHardInclude.values()),
        ...aiPassed,
      ];

      combined.sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());

      if (combined.length > 0) {
        this.newsQueue = combined.slice(0, 300);
        this.lastFetch = new Date();
        console.log(`[RSS] Queue: ${this.newsQueue.length} comic stories cached`);
      }

      return this.newsQueue;
    } catch (error) {
      console.error('[RSS] Error in fetchAllFeeds:', error);
      return this.newsQueue;
    } finally {
      this.isFetching = false;
    }
  }

  async initialize(): Promise<void> {
    console.log('[RSS] Initializing RSS news service...');
    await this.fetchAllFeeds();

    this.fetchInterval = setInterval(async () => {
      console.log('[RSS] Refreshing feeds...');
      await this.fetchAllFeeds();
    }, 30 * 60 * 1000);

    setInterval(() => {
      console.log('[RSS] Clearing AI score cache...');
      this.scoreCache.clear();
    }, 6 * 60 * 60 * 1000);

    console.log(`[RSS] Initialized with ${this.newsQueue.length} articles, refreshing every 30 minutes`);
  }

  getNews(count: number = 200): NewsItem[] {
    return this.newsQueue.slice(0, count);
  }

  getById(id: string): NewsItem | undefined {
    return this.newsQueue.find(item => item.id === id);
  }

  getNewsForTicker(count: number = 50): NewsItem[] {
    return this.newsQueue.slice(0, count);
  }

  getStats(): { total: number; bySource: Record<string, number>; lastFetch: Date | null } {
    const bySource: Record<string, number> = {};
    for (const item of this.newsQueue) {
      bySource[item.source] = (bySource[item.source] || 0) + 1;
    }
    return { total: this.newsQueue.length, bySource, lastFetch: this.lastFetch };
  }
}

export const rssNewsService = new RssNewsService();
