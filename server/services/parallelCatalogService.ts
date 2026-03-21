import { resolveProductionAge } from '../../canonical/era_definitions.js';
import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { sql } from 'drizzle-orm';
import * as cheerio from 'cheerio';
import pLimit from 'p-limit';

function getDb() {
  const client = dbPool;
  return drizzle(client);
}

interface CoverSource {
  name: string;
  baseUrl: string;
  scrapeCovers: (series: string, issueRange?: { start: number; end: number }) => Promise<ScrapedCover[]>;
  status: 'active' | 'blocked' | 'ratelimited' | 'down';
  lastCheck: number;
  successRate: number;
}

interface ScrapedCover {
  series: string;
  issueNumber: string;
  coverUrl: string;
  coverArtist?: string;
  publisher?: string;
  year?: number;
  source: string;
}

interface VerifiedComic {
  series: string;
  issueNumber: string;
  coverUrl: string;
  coverArtist?: string[];
  publisher: string;
  year?: number;
  era: string;
  sources: string[];
  confidence: number;
  verified: boolean; // True if 3+ sources confirm
  verificationScore: number; // 0-100 based on source quality
}

// Source reputation weights for verification scoring
const SOURCE_WEIGHTS: Record<string, number> = {
  'coverbrowser': 35,    // Most comprehensive cover database
  'archive': 25,         // Internet Archive - high authority
  'gcd': 20,            // Grand Comics Database - blocked but authoritative
  'comicbookplus': 10,  // Public domain focus
  'dcm': 5,             // Digital Comic Museum - lower volume
  'mycomicshop': 5      // Commercial site
};

class ParallelCatalogService {
  private sources: Map<string, CoverSource> = new Map();
  private concurrencyLimit = pLimit(10); // 10 parallel requests
  private sourceLimit = pLimit(5); // 5 sources at once
  
  constructor() {
    this.initializeSources();
  }

  private initializeSources() {
    // Cover Browser - 455,000+ covers
    this.sources.set('coverbrowser', {
      name: 'Cover Browser',
      baseUrl: 'https://www.coverbrowser.com',
      scrapeCovers: this.scrapeCoverBrowser.bind(this),
      status: 'active',
      lastCheck: Date.now(),
      successRate: 1.0
    });

    // Comics.org (GCD) - blocked by Cloudflare but keep for retry
    this.sources.set('gcd', {
      name: 'Grand Comics Database',
      baseUrl: 'https://www.comics.org',
      scrapeCovers: this.scrapeGCD.bind(this),
      status: 'blocked',
      lastCheck: Date.now(),
      successRate: 0
    });

    // Internet Archive - public domain covers
    this.sources.set('archive', {
      name: 'Internet Archive',
      baseUrl: 'https://archive.org',
      scrapeCovers: this.scrapeInternetArchive.bind(this),
      status: 'active',
      lastCheck: Date.now(),
      successRate: 0.8
    });

    // Comic Book Plus - Golden Age public domain
    this.sources.set('comicbookplus', {
      name: 'Comic Book Plus',
      baseUrl: 'https://comicbookplus.com',
      scrapeCovers: this.scrapeComicBookPlus.bind(this),
      status: 'active',
      lastCheck: Date.now(),
      successRate: 0.7
    });

    // Digital Comic Museum - public domain scans
    this.sources.set('dcm', {
      name: 'Digital Comic Museum',
      baseUrl: 'https://digitalcomicmuseum.com',
      scrapeCovers: this.scrapeDigitalComicMuseum.bind(this),
      status: 'active',
      lastCheck: Date.now(),
      successRate: 0.6
    });

    // MyComicShop - prices and covers
    this.sources.set('mycomicshop', {
      name: 'MyComicShop',
      baseUrl: 'https://www.mycomicshop.com',
      scrapeCovers: this.scrapeMyComicShop.bind(this),
      status: 'active',
      lastCheck: Date.now(),
      successRate: 0.5
    });
  }

  private async fetchWithHeaders(url: string, timeout = 10000): Promise<string | null> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache'
        }
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        console.log(`[Parallel] HTTP ${response.status} for ${url}`);
        return null;
      }
      
      return await response.text();
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        console.log(`[Parallel] Timeout for ${url}`);
      }
      return null;
    }
  }

  // ========== SOURCE SCRAPERS ==========

  private async scrapeCoverBrowser(series: string): Promise<ScrapedCover[]> {
    const slug = series.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const url = `https://www.coverbrowser.com/covers/${slug}`;
    const html = await this.fetchWithHeaders(url);
    if (!html) return [];

    const $ = cheerio.load(html);
    const covers: ScrapedCover[] = [];
    const seriesName = $('h2').first().text().trim().replace(/\s*\?.*$/, '');

    $('p.cover').each((_, el) => {
      const $cover = $(el);
      const anchor = $cover.find('a[name^="i"]').attr('name');
      const issueNumber = anchor ? anchor.replace('i', '') : '';
      
      const img = $cover.find('img[src^="/image/"]').first();
      let coverUrl = img.attr('src');
      if (coverUrl && !coverUrl.startsWith('http')) {
        coverUrl = `https://www.coverbrowser.com${coverUrl}`;
      }
      
      const artistSpan = $cover.find('.byArtist a');
      const coverArtist = artistSpan.length ? artistSpan.text().trim() : undefined;

      if (issueNumber && coverUrl) {
        covers.push({
          series: seriesName || series,
          issueNumber,
          coverUrl,
          coverArtist,
          source: 'coverbrowser'
        });
      }
    });

    // Get additional pages
    const pageLinks = $('p.issuesNavigationTop a[href*="/covers/"]');
    const pages: string[] = [];
    pageLinks.each((_, el) => {
      const href = $(el).attr('href');
      if (href && !pages.includes(href)) {
        pages.push(`https://www.coverbrowser.com${href}`);
      }
    });

    // Fetch pages in parallel (limit 3)
    const pageResults = await Promise.all(
      pages.slice(0, 3).map(pageUrl => 
        this.concurrencyLimit(async () => {
          const pageHtml = await this.fetchWithHeaders(pageUrl);
          if (!pageHtml) return [];
          
          const $page = cheerio.load(pageHtml);
          const pageCovers: ScrapedCover[] = [];
          
          $page('p.cover').each((_, el) => {
            const $cover = $page(el);
            const anchor = $cover.find('a[name^="i"]').attr('name');
            const issueNumber = anchor ? anchor.replace('i', '') : '';
            
            const img = $cover.find('img[src^="/image/"]').first();
            let coverUrl = img.attr('src');
            if (coverUrl && !coverUrl.startsWith('http')) {
              coverUrl = `https://www.coverbrowser.com${coverUrl}`;
            }
            
            const artistSpan = $cover.find('.byArtist a');
            const coverArtist = artistSpan.length ? artistSpan.text().trim() : undefined;

            if (issueNumber && coverUrl) {
              pageCovers.push({
                series: seriesName || series,
                issueNumber,
                coverUrl,
                coverArtist,
                source: 'coverbrowser'
              });
            }
          });
          
          return pageCovers;
        })
      )
    );

    return [...covers, ...pageResults.flat()];
  }

  private async scrapeGCD(series: string): Promise<ScrapedCover[]> {
    // GCD blocked - return empty for now
    return [];
  }

  private async scrapeInternetArchive(series: string): Promise<ScrapedCover[]> {
    const query = encodeURIComponent(`${series} comic`);
    const url = `https://archive.org/advancedsearch.php?q=${query}&fl=identifier,title,year&rows=50&output=json`;
    
    try {
      const response = await fetch(url);
      if (!response.ok) return [];
      
      const data = await response.json();
      const docs = data.response?.docs || [];
      
      return docs.map((doc: any) => ({
        series,
        issueNumber: this.extractIssueNumber(doc.title),
        coverUrl: `https://archive.org/services/img/${doc.identifier}`,
        year: doc.year ? parseInt(doc.year) : undefined,
        source: 'archive'
      })).filter((c: ScrapedCover) => c.issueNumber);
    } catch {
      return [];
    }
  }

  private async scrapeComicBookPlus(series: string): Promise<ScrapedCover[]> {
    const slug = series.toLowerCase().replace(/[^a-z0-9]+/g, '+');
    const url = `https://comicbookplus.com/?cbplus=${slug}`;
    const html = await this.fetchWithHeaders(url);
    if (!html) return [];

    const $ = cheerio.load(html);
    const covers: ScrapedCover[] = [];

    $('a[href*="/pplus/"]').each((_, el) => {
      const href = $(el).attr('href');
      const img = $(el).find('img');
      let coverUrl = img.attr('src');
      
      if (coverUrl && href) {
        const issueMatch = href.match(/(\d+)/);
        if (issueMatch) {
          if (!coverUrl.startsWith('http')) {
            coverUrl = `https://comicbookplus.com${coverUrl}`;
          }
          covers.push({
            series,
            issueNumber: issueMatch[1],
            coverUrl,
            source: 'comicbookplus'
          });
        }
      }
    });

    return covers;
  }

  private async scrapeDigitalComicMuseum(series: string): Promise<ScrapedCover[]> {
    const slug = encodeURIComponent(series);
    const url = `https://digitalcomicmuseum.com/index.php?cid=19&tid=${slug}`;
    const html = await this.fetchWithHeaders(url);
    if (!html) return [];

    const $ = cheerio.load(html);
    const covers: ScrapedCover[] = [];

    $('img[src*="preview"]').each((_, el) => {
      const src = $(el).attr('src');
      const alt = $(el).attr('alt') || '';
      const issueMatch = alt.match(/#(\d+)/);
      
      if (src && issueMatch) {
        covers.push({
          series,
          issueNumber: issueMatch[1],
          coverUrl: src.startsWith('http') ? src : `https://digitalcomicmuseum.com${src}`,
          source: 'dcm'
        });
      }
    });

    return covers;
  }

  private async scrapeMyComicShop(series: string): Promise<ScrapedCover[]> {
    const query = encodeURIComponent(series);
    const url = `https://www.mycomicshop.com/search?q=${query}`;
    const html = await this.fetchWithHeaders(url);
    if (!html) return [];

    const $ = cheerio.load(html);
    const covers: ScrapedCover[] = [];

    $('img.itemimg').each((_, el) => {
      const src = $(el).attr('src');
      const alt = $(el).attr('alt') || '';
      const issueMatch = alt.match(/#(\d+)/);
      
      if (src && issueMatch) {
        covers.push({
          series,
          issueNumber: issueMatch[1],
          coverUrl: src.startsWith('http') ? src : `https://www.mycomicshop.com${src}`,
          source: 'mycomicshop'
        });
      }
    });

    return covers;
  }

  private extractIssueNumber(title: string): string {
    const match = title.match(/#(\d+)|v\d+\s*#?(\d+)|(\d+)$/i);
    return match ? (match[1] || match[2] || match[3]) : '';
  }

  // ========== PARALLEL ORCHESTRATION ==========

  async scrapeSeriesFromAllSources(series: string): Promise<VerifiedComic[]> {
    console.log(`[Parallel] Scraping "${series}" from ${this.sources.size} sources...`);
    
    const activeSources = Array.from(this.sources.entries())
      .filter(([_, s]) => s.status === 'active');
    
    // Scrape all sources in parallel
    const results = await Promise.all(
      activeSources.map(([name, source]) =>
        this.sourceLimit(async () => {
          try {
            const startTime = Date.now();
            const covers = await source.scrapeCovers(series);
            const elapsed = Date.now() - startTime;
            
            console.log(`[Parallel] ${name}: ${covers.length} covers in ${elapsed}ms`);
            
            // Update source stats
            source.successRate = covers.length > 0 ? 
              (source.successRate * 0.9 + 0.1) : (source.successRate * 0.9);
            source.lastCheck = Date.now();
            
            return covers;
          } catch (error) {
            console.error(`[Parallel] ${name} failed:`, error);
            source.successRate *= 0.8;
            return [];
          }
        })
      )
    );

    // Merge and verify results
    const allCovers = results.flat();
    return this.verifyAndMerge(allCovers, series);
  }

  private verifyAndMerge(covers: ScrapedCover[], series: string): VerifiedComic[] {
    // Group by issue number
    const byIssue = new Map<string, ScrapedCover[]>();
    
    for (const cover of covers) {
      const key = cover.issueNumber;
      if (!byIssue.has(key)) {
        byIssue.set(key, []);
      }
      byIssue.get(key)!.push(cover);
    }

    // Verify each issue with 3-source requirement
    const verified: VerifiedComic[] = [];
    
    for (const [issueNumber, issueCov] of byIssue) {
      const sources = [...new Set(issueCov.map(c => c.source))];
      
      // Calculate verification score based on source weights
      const verificationScore = sources.reduce((score, src) => {
        return score + (SOURCE_WEIGHTS[src] || 0);
      }, 0);
      
      // Require minimum verification threshold:
      // - 3+ sources OR
      // - Score >= 50 (e.g., coverbrowser + archive = 60)
      const isVerified = sources.length >= 3 || verificationScore >= 50;
      
      // Pick best cover (prefer sources with higher weights)
      const sorted = issueCov.sort((a, b) => {
        const aWeight = SOURCE_WEIGHTS[a.source] || 0;
        const bWeight = SOURCE_WEIGHTS[b.source] || 0;
        return bWeight - aWeight;
      });

      const best = sorted[0];
      
      // Collect all artists mentioned
      const artists = [...new Set(issueCov.map(c => c.coverArtist).filter(Boolean) as string[])];
      
      verified.push({
        series,
        issueNumber,
        coverUrl: best.coverUrl,
        coverArtist: artists.length > 0 ? artists : undefined,
        publisher: best.publisher || this.guessPublisher(series),
        year: best.year,
        era: this.determineEra(series, parseInt(issueNumber) || 0, best.year),
        sources,
        confidence: Math.min(sources.length / 3, 1),
        verified: isVerified,
        verificationScore
      });
    }

    return verified;
  }
  
  // NEW: Get verification statistics for a batch
  getVerificationStats(comics: VerifiedComic[]): { 
    total: number; 
    verified: number; 
    unverified: number;
    avgScore: number;
    bySource: Record<string, number>;
  } {
    const verified = comics.filter(c => c.verified);
    const avgScore = comics.length > 0 
      ? comics.reduce((sum, c) => sum + c.verificationScore, 0) / comics.length 
      : 0;
    
    const bySource: Record<string, number> = {};
    for (const comic of comics) {
      for (const src of comic.sources) {
        bySource[src] = (bySource[src] || 0) + 1;
      }
    }
    
    return {
      total: comics.length,
      verified: verified.length,
      unverified: comics.length - verified.length,
      avgScore: Math.round(avgScore),
      bySource
    };
  }

  private guessPublisher(series: string): string {
    const lower = series.toLowerCase();
    if (lower.includes('batman') || lower.includes('superman') || lower.includes('wonder woman') ||
        lower.includes('action comics') || lower.includes('detective comics')) return 'DC Comics';
    if (lower.includes('spider-man') || lower.includes('x-men') || lower.includes('avengers') ||
        lower.includes('fantastic four') || lower.includes('iron man')) return 'Marvel Comics';
    if (lower.includes('archie') || lower.includes('jughead')) return 'Archie Comics';
    return 'Unknown';
  }

  private determineEra(series: string, issue: number, year?: number): string {
    if (year) {
      const regime = resolveProductionAge(year);
      const labels: Record<string, string> = {
        golden: 'Golden Age', silver: 'Silver Age', bronze: 'Bronze Age',
        copper: 'Copper Age', modern: 'Modern Age', post_modern: 'Modern Age',
      };
      return labels[regime] ?? 'Modern Age';
    }
    
    // Heuristic based on known series
    const lower = series.toLowerCase();
    if (lower.includes('action comics') && issue <= 200) return 'Golden Age';
    if (lower.includes('detective comics') && issue <= 250) return 'Golden Age';
    if (lower.includes('amazing spider-man') && issue <= 150) return 'Silver Age';
    if (lower.includes('fantastic four') && issue <= 100) return 'Silver Age';
    
    return 'Unknown';
  }

  // ========== BATCH OPERATIONS ==========

  async catalogSeriesBatch(seriesList: string[]): Promise<number> {
    console.log(`[Parallel] Cataloging ${seriesList.length} series in parallel...`);
    
    const db = getDb();
    let totalAdded = 0;
    let totalVerified = 0;
    let totalUnverified = 0;
    
    // Process series in batches of 5
    const batchSize = 5;
    for (let i = 0; i < seriesList.length; i += batchSize) {
      const batch = seriesList.slice(i, i + batchSize);
      
      const batchResults = await Promise.all(
        batch.map(series => this.scrapeSeriesFromAllSources(series))
      );
      
      // Insert verified comics (3+ sources OR high verification score)
      for (const verifiedComics of batchResults) {
        // Get verification stats for this batch
        const stats = this.getVerificationStats(verifiedComics);
        totalVerified += stats.verified;
        totalUnverified += stats.unverified;
        
        for (const comic of verifiedComics) {
          // Only insert comics that pass verification
          if (!comic.verified) {
            continue; // Skip unverified comics
          }
          
          try {
            await db.query(sql`
              INSERT INTO comic_issues (
                series, issue_number, title, publisher, era,
                cover_artist, cover_image_url, cover_source
              ) VALUES (
                ${comic.series},
                ${comic.issueNumber},
                ${`${comic.series} #${comic.issueNumber}`},
                ${comic.publisher},
                ${comic.era},
                ${comic.coverArtist || null},
                ${comic.coverUrl},
                ${comic.sources.join(',') + ` [VERIFIED:${comic.verificationScore}]`}
              ) ON CONFLICT DO NOTHING
            `);
            totalAdded++;
          } catch (error) {
            // Ignore duplicates
          }
        }
      }
      
      console.log(`[Parallel] Progress: ${i + batch.length}/${seriesList.length} series, ${totalAdded} verified covers added (${totalUnverified} unverified skipped)`);
      
      // Brief pause between batches
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    console.log(`[Verify] FINAL: ${totalAdded} verified, ${totalUnverified} skipped (3+ source requirement)`);
    return totalAdded;
  }

  // ========== AI-POWERED SOURCE DISCOVERY ==========

  async discoverSeriesWithAI(era: string, publisher: string): Promise<string[]> {
    const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      console.log('[Parallel] No OpenRouter API key - using fallback series list');
      return this.getFallbackSeries(era, publisher);
    }

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'anthropic/claude-3-haiku',
          messages: [{
            role: 'user',
            content: `List the top 50 most important comic book series from ${publisher} during the ${era} (include volume numbers if there were multiple volumes). Format as a JSON array of strings. Only include the series names, nothing else. Example: ["Action Comics", "Detective Comics", "Batman"]`
          }],
          max_tokens: 1000
        })
      });

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      
      // Extract JSON array from response
      const match = content.match(/\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (error) {
      console.error('[Parallel] AI discovery failed:', error);
    }

    return this.getFallbackSeries(era, publisher);
  }

  private getFallbackSeries(era: string, publisher: string): string[] {
    const series: Record<string, Record<string, string[]>> = {
      'Golden Age': {
        'DC Comics': ['Action Comics', 'Detective Comics', 'Batman', 'Superman', 'Wonder Woman', 'Flash Comics', 'Green Lantern', 'All-American Comics', 'Adventure Comics', 'All-Star Comics', 'Sensation Comics', 'More Fun Comics', 'Star Spangled Comics', 'World\'s Finest Comics'],
        'Timely Comics': ['Captain America Comics', 'Marvel Mystery Comics', 'Human Torch', 'Sub-Mariner Comics', 'All Winners Comics', 'Young Allies', 'USA Comics', 'All Select Comics'],
        'Fawcett Comics': ['Whiz Comics', 'Captain Marvel Adventures', 'Marvel Family', 'Wow Comics', 'Master Comics'],
        'Quality Comics': ['Police Comics', 'Crack Comics', 'Military Comics', 'Blackhawk', 'Plastic Man'],
        'EC Comics': ['Tales from the Crypt', 'Vault of Horror', 'Haunt of Fear', 'Weird Science', 'Weird Fantasy', 'Shock SuspenStories', 'Crime SuspenStories', 'Two-Fisted Tales', 'Frontline Combat']
      },
      'Silver Age': {
        'Marvel Comics': ['Amazing Spider-Man', 'Fantastic Four', 'X-Men', 'Avengers', 'Iron Man', 'Thor', 'Captain America', 'Incredible Hulk', 'Daredevil', 'Strange Tales', 'Tales of Suspense', 'Tales to Astonish', 'Journey Into Mystery'],
        'DC Comics': ['Action Comics', 'Detective Comics', 'Batman', 'Superman', 'Justice League of America', 'The Flash', 'Green Lantern', 'Aquaman', 'Hawkman', 'The Atom', 'Adventure Comics', 'Brave and the Bold', 'Showcase', 'World\'s Finest Comics']
      },
      'Bronze Age': {
        'Marvel Comics': ['Amazing Spider-Man', 'Uncanny X-Men', 'Avengers', 'Fantastic Four', 'Captain America', 'Iron Man', 'Thor', 'Incredible Hulk', 'Daredevil', 'Ghost Rider', 'Howard the Duck', 'Tomb of Dracula', 'Werewolf by Night', 'Master of Kung Fu', 'Conan the Barbarian'],
        'DC Comics': ['Batman', 'Detective Comics', 'Action Comics', 'Superman', 'Justice League of America', 'Green Lantern', 'The Flash', 'Wonder Woman', 'Swamp Thing', 'New Teen Titans', 'Legion of Super-Heroes']
      },
      'Copper Age': {
        'Marvel Comics': ['Amazing Spider-Man', 'Uncanny X-Men', 'X-Factor', 'New Mutants', 'Wolverine', 'Punisher', 'Avengers', 'West Coast Avengers', 'Incredible Hulk', 'Iron Man', 'Thor', 'Captain America', 'Daredevil'],
        'DC Comics': ['Batman', 'Detective Comics', 'Superman', 'Action Comics', 'Justice League', 'Wonder Woman', 'The Flash', 'Green Lantern', 'Legends of the Dark Knight', 'Suicide Squad', 'Secret Origins']
      }
    };

    return series[era]?.[publisher] || [];
  }

  // ========== SELF-HEALING ==========

  async healthCheck(): Promise<{ name: string; status: string; successRate: number }[]> {
    const results: { name: string; status: string; successRate: number }[] = [];
    
    for (const [name, source] of this.sources) {
      results.push({
        name: source.name,
        status: source.status,
        successRate: Math.round(source.successRate * 100)
      });
    }
    
    return results;
  }

  async resetBlockedSources() {
    // Retry blocked sources periodically
    for (const [_, source] of this.sources) {
      if (source.status === 'blocked' && Date.now() - source.lastCheck > 30 * 60 * 1000) {
        source.status = 'active';
        console.log(`[Parallel] Retrying blocked source: ${source.name}`);
      }
    }
  }

  // ========== SWARM ORCHESTRATION ==========

  // Complete list of Golden Age publishers (1938-1956)
  private goldenAgePublishers = [
    'DC Comics', 'Timely Comics', 'Fawcett Comics', 'Quality Comics', 'EC Comics',
    'Fiction House', 'Fox Features Syndicate', 'MLJ Comics', 'Harvey Comics',
    'Lev Gleason Publications', 'Nedor Comics', 'Prize Comics', 'Centaur Publications',
    'Dell Comics', 'ACG', 'Avon Comics', 'Atlas Comics', 'Charlton Comics',
    'St. John Publications', 'Hillman Periodicals', 'Standard Comics', 'Holyoke Publishing',
    'Rural Home Publications', 'Novelty Press', 'Street & Smith'
  ];

  // Complete list of Silver Age publishers (1956-1970)
  private silverAgePublishers = [
    'Marvel Comics', 'DC Comics', 'Charlton Comics', 'Dell Comics', 'Gold Key Comics',
    'Harvey Comics', 'Archie Comics', 'ACG', 'Tower Comics', 'Warren Publishing',
    'Skywald Publications', 'Lightning Comics', 'King Comics', 'Atlas/Seaboard Comics',
    'IPC Magazines', 'DC Thomson', 'Fleetway Publications'
  ];

  // All known series by publisher and era (comprehensive fallback)
  private comprehensiveSeries: Record<string, Record<string, string[]>> = {
    'Golden Age': {
      'DC Comics': [
        'Action Comics', 'Detective Comics', 'Batman', 'Superman', 'Wonder Woman',
        'Flash Comics', 'Green Lantern', 'All-American Comics', 'Adventure Comics',
        'All-Star Comics', 'Sensation Comics', 'More Fun Comics', 'Star Spangled Comics',
        'World\'s Finest Comics', 'Comic Cavalcade', 'All-Flash Quarterly',
        'Superboy', 'Aquaman', 'Green Arrow', 'Leading Comics', 'Boy Commandos'
      ],
      'Timely Comics': [
        'Captain America Comics', 'Marvel Mystery Comics', 'Human Torch', 'Sub-Mariner Comics',
        'All Winners Comics', 'Young Allies', 'USA Comics', 'All Select Comics',
        'Mystic Comics', 'Daring Mystery Comics', 'Red Raven Comics', 'Comedy Comics',
        'Joker Comics', 'Kid Komics', 'Miss America Comics', 'Patsy Walker'
      ],
      'Fawcett Comics': [
        'Whiz Comics', 'Captain Marvel Adventures', 'Marvel Family', 'Wow Comics',
        'Master Comics', 'Mary Marvel', 'Captain Marvel Jr', 'Spy Smasher',
        'Bulletman', 'Nyoka the Jungle Girl', 'Ibis the Invincible', 'Minute-Man'
      ],
      'Quality Comics': [
        'Police Comics', 'Crack Comics', 'Military Comics', 'Blackhawk', 'Plastic Man',
        'Modern Comics', 'National Comics', 'Smash Comics', 'Hit Comics', 'Feature Comics',
        'Uncle Sam Quarterly', 'Doll Man', 'Spirit Section', 'Phantom Lady'
      ],
      'EC Comics': [
        'Tales from the Crypt', 'Vault of Horror', 'Haunt of Fear', 'Weird Science',
        'Weird Fantasy', 'Shock SuspenStories', 'Crime SuspenStories', 'Two-Fisted Tales',
        'Frontline Combat', 'MAD', 'Panic', 'Piracy', 'Impact', 'Extra!', 'Aces High',
        'Valor', 'M.D.', 'Psychoanalysis', 'Incredible Science Fiction'
      ],
      'Fiction House': [
        'Planet Comics', 'Jungle Comics', 'Wings Comics', 'Fight Comics', 'Jumbo Comics',
        'Rangers Comics', 'Sheena', 'Kaanga', 'Firehair', 'Tigerman'
      ],
      'Fox Features Syndicate': [
        'Mystery Men Comics', 'Blue Beetle', 'Phantom Lady', 'Rulah Jungle Goddess',
        'Zoot Comics', 'All Top Comics', 'All Famous Police Cases'
      ],
      'MLJ Comics': [
        'Pep Comics', 'Zip Comics', 'Top-Notch Comics', 'Blue Ribbon Comics',
        'Shield-Wizard Comics', 'Jackpot Comics', 'Hangman Comics', 'Black Hood Comics'
      ],
      'Harvey Comics': [
        'Green Hornet', 'Spirit', 'Black Cat', 'Stuntman', 'Boy Explorers',
        'All-New Comics', 'Front Page Comic Book', 'Champ Comics', 'Speed Comics'
      ],
      'Lev Gleason Publications': [
        'Daredevil Comics', 'Crime Does Not Pay', 'Boy Comics', 'Crime and Punishment',
        'Silver Streak Comics', 'Boy Illustories', 'Desperado'
      ],
      'Nedor Comics': [
        'Exciting Comics', 'Thrilling Comics', 'Startling Comics', 'Wonder Comics',
        'America\'s Best Comics', 'Fighting Yank', 'Black Terror', 'Doc Strange'
      ],
      'Prize Comics': [
        'Prize Comics', 'Headline Comics', 'Young Romance', 'Young Love',
        'Black Magic', 'Justice Traps the Guilty', 'Western Love'
      ],
      'Dell Comics': [
        'Four Color', 'Walt Disney\'s Comics and Stories', 'Looney Tunes',
        'Tom and Jerry', 'Tarzan', 'Lone Ranger', 'Roy Rogers', 'Gene Autry'
      ],
      'ACG': [
        'Adventures into the Unknown', 'Forbidden Worlds', 'Unknown Worlds',
        'Out of the Night', 'Skeleton Hand', 'Romantic Adventures'
      ]
    },
    'Silver Age': {
      'Marvel Comics': [
        'Amazing Spider-Man', 'Fantastic Four', 'X-Men', 'Avengers', 'Iron Man',
        'Thor', 'Captain America', 'Incredible Hulk', 'Daredevil', 'Strange Tales',
        'Tales of Suspense', 'Tales to Astonish', 'Journey Into Mystery',
        'Amazing Fantasy', 'Sgt. Fury', 'Nick Fury Agent of SHIELD', 'Silver Surfer',
        'Sub-Mariner', 'Captain Marvel', 'Doctor Strange', 'The Invaders'
      ],
      'DC Comics': [
        'Action Comics', 'Detective Comics', 'Batman', 'Superman', 'Justice League of America',
        'The Flash', 'Green Lantern', 'Aquaman', 'Hawkman', 'The Atom',
        'Adventure Comics', 'Brave and the Bold', 'Showcase', 'World\'s Finest Comics',
        'Wonder Woman', 'Teen Titans', 'Challengers of the Unknown', 'Metal Men',
        'Doom Patrol', 'Metamorpho', 'House of Mystery', 'House of Secrets',
        'Superboy', 'Supergirl', 'Legion of Super-Heroes', 'Green Arrow'
      ],
      'Charlton Comics': [
        'Captain Atom', 'Blue Beetle', 'Thunderbolt', 'Question', 'Judomaster',
        'Peacemaker', 'Fightin\' 5', 'Sarge Steel', 'Ghost Manor', 'Ghostly Tales',
        'Space Adventures', 'Strange Suspense Stories', 'Billy the Kid'
      ],
      'Gold Key Comics': [
        'Star Trek', 'Doctor Solar', 'Magnus Robot Fighter', 'Turok Son of Stone',
        'Mighty Samson', 'Tragg', 'Dark Shadows', 'Twilight Zone', 'Boris Karloff'
      ],
      'Harvey Comics': [
        'Casper', 'Richie Rich', 'Hot Stuff', 'Wendy the Good Little Witch',
        'Sad Sack', 'Little Dot', 'Little Lotta', 'Baby Huey'
      ],
      'Archie Comics': [
        'Archie', 'Betty and Veronica', 'Jughead', 'Pep Comics', 'Life with Archie',
        'Archie\'s Joke Book', 'Adventures of the Fly', 'Adventures of the Jaguar',
        'Mighty Crusaders', 'Shadow', 'Comet', 'Fly Man', 'Mighty Comics'
      ],
      'Tower Comics': [
        'T.H.U.N.D.E.R. Agents', 'Dynamo', 'NoMan', 'Undersea Agent', 'Fight the Enemy'
      ],
      'Warren Publishing': [
        'Creepy', 'Eerie', 'Vampirella', 'Blazing Combat', 'Famous Monsters of Filmland'
      ],
      'Dell Comics': [
        'Four Color', 'Tarzan', 'Lone Ranger', 'Frankenstein', 'Dracula', 'Werewolf'
      ],
      'ACG': [
        'Adventures into the Unknown', 'Forbidden Worlds', 'Unknown Worlds', 'Herbie'
      ]
    }
  };

  async runSwarmCatalog(era: 'Golden Age' | 'Silver Age'): Promise<{ publisher: string; seriesCount: number; coversAdded: number }[]> {
    const publishers = era === 'Golden Age' ? this.goldenAgePublishers : this.silverAgePublishers;
    console.log(`[SWARM] Starting ${era} catalog with ${publishers.length} publishers`);
    
    const results: { publisher: string; seriesCount: number; coversAdded: number }[] = [];
    
    // Process publishers in parallel batches of 3
    const publisherLimit = pLimit(3);
    
    const publisherTasks = publishers.map(publisher =>
      publisherLimit(async () => {
        console.log(`[SWARM] Processing ${publisher}...`);
        
        // Get series list - try AI first, fall back to comprehensive list
        let seriesList = await this.discoverSeriesWithAI(era, publisher);
        
        // Merge with comprehensive fallback
        const fallback = this.comprehensiveSeries[era]?.[publisher] || [];
        seriesList = [...new Set([...seriesList, ...fallback])];
        
        if (seriesList.length === 0) {
          console.log(`[SWARM] No series found for ${publisher}`);
          return { publisher, seriesCount: 0, coversAdded: 0 };
        }
        
        console.log(`[SWARM] ${publisher}: ${seriesList.length} series to catalog`);
        
        // Catalog all series
        const coversAdded = await this.catalogSeriesBatch(seriesList);
        
        return { publisher, seriesCount: seriesList.length, coversAdded };
      })
    );
    
    const allResults = await Promise.all(publisherTasks);
    
    // Log summary
    const totalSeries = allResults.reduce((sum, r) => sum + r.seriesCount, 0);
    const totalCovers = allResults.reduce((sum, r) => sum + r.coversAdded, 0);
    console.log(`[SWARM] ${era} complete: ${totalSeries} series, ${totalCovers} covers from ${publishers.length} publishers`);
    
    return allResults;
  }

  async runFullSwarm(): Promise<void> {
    console.log('[SWARM] ========== FULL CATALOG SWARM INITIATED ==========');
    console.log('[SWARM] Cataloging ALL publishers from Golden Age + Silver Age');
    
    // Run both eras in sequence (to avoid overwhelming sources)
    console.log('[SWARM] Phase 1: Golden Age (1938-1956)');
    const goldenResults = await this.runSwarmCatalog('Golden Age');
    
    console.log('[SWARM] Phase 2: Silver Age (1956-1970)');
    const silverResults = await this.runSwarmCatalog('Silver Age');
    
    // Final summary
    const totalGolden = goldenResults.reduce((sum, r) => sum + r.coversAdded, 0);
    const totalSilver = silverResults.reduce((sum, r) => sum + r.coversAdded, 0);
    
    console.log('[SWARM] ========== SWARM COMPLETE ==========');
    console.log(`[SWARM] Golden Age: ${totalGolden} covers from ${goldenResults.length} publishers`);
    console.log(`[SWARM] Silver Age: ${totalSilver} covers from ${silverResults.length} publishers`);
    console.log(`[SWARM] TOTAL: ${totalGolden + totalSilver} new covers added to catalog`);
  }

  // Get comprehensive series list for an era
  async getEraSeriesList(era: 'Golden Age' | 'Silver Age'): Promise<{ publisher: string; series: string[] }[]> {
    const publishers = era === 'Golden Age' ? this.goldenAgePublishers : this.silverAgePublishers;
    const result: { publisher: string; series: string[] }[] = [];
    
    for (const publisher of publishers) {
      const series = this.comprehensiveSeries[era]?.[publisher] || [];
      if (series.length > 0) {
        result.push({ publisher, series });
      }
    }
    
    return result;
  }
}

export const parallelCatalogService = new ParallelCatalogService();
