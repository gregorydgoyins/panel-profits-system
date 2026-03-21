// NEON DISABLED
import { dbPool } from "../lib/dbPool";
import { sql } from 'drizzle-orm';
import pLimit from 'p-limit';
import * as cheerio from 'cheerio';




interface CoverResult {
  publisher: string;
  series: string;
  issueNumber: string;
  imageUrl: string;
  source: string;
}

interface ScrapeStats {
  total: number;
  found: number;
  failed: number;
  bySource: Record<string, number>;
  startTime: Date;
  lastUpdate: Date;
}

const SOURCE_LIMITS = {
  locg: pLimit(5),
  gcd: pLimit(5),
  archive: pLimit(5),
  comicvine: pLimit(3),
};

const GLOBAL_LIMIT = pLimit(20);

class ParallelCoverScraper {
  private stats: ScrapeStats = {
    total: 0,
    found: 0,
    failed: 0,
    bySource: {},
    startTime: new Date(),
    lastUpdate: new Date(),
  };
  private isRunning = false;
  private shouldStop = false;

  private normalizeSeriesName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .trim();
  }

  private async fetchWithTimeout(url: string, timeout = 10000): Promise<Response | null> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        }
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      return null;
    }
  }

  private async validateImageUrl(url: string): Promise<boolean> {
    try {
      const response = await this.fetchWithTimeout(url, 5000);
      if (!response || !response.ok) return false;
      
      const contentType = response.headers.get('content-type') || '';
      return contentType.includes('image');
    } catch {
      return false;
    }
  }

  async searchLeagueOfComicGeeks(series: string, issue: number): Promise<string | null> {
    return SOURCE_LIMITS.locg(async () => {
      try {
        const searchUrl = `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(series + ' ' + issue)}`;
        const response = await this.fetchWithTimeout(searchUrl);
        if (!response || !response.ok) return null;

        const html = await response.text();
        const $ = cheerio.load(html);
        
        const coverImg = $('img.cover, img[src*="cover"], .comic-cover img').first();
        if (coverImg.length) {
          let src = coverImg.attr('src') || coverImg.attr('data-src');
          if (src && !src.startsWith('data:')) {
            if (src.startsWith('//')) src = 'https:' + src;
            if (await this.validateImageUrl(src)) {
              return src;
            }
          }
        }
        return null;
      } catch {
        return null;
      }
    });
  }

  async searchGrandComicsDatabase(series: string, issue: number): Promise<string | null> {
    return SOURCE_LIMITS.gcd(async () => {
      try {
        const searchUrl = `https://www.comics.org/searchNew/?q=${encodeURIComponent(series)}&search_object=issue`;
        const response = await this.fetchWithTimeout(searchUrl);
        if (!response || !response.ok) return null;

        const html = await response.text();
        const $ = cheerio.load(html);
        
        const coverImg = $('img[src*="cover"], .cover_img img, .issue_cover img').first();
        if (coverImg.length) {
          let src = coverImg.attr('src');
          if (src && !src.startsWith('data:')) {
            if (src.startsWith('/')) src = 'https://www.comics.org' + src;
            if (await this.validateImageUrl(src)) {
              return src;
            }
          }
        }
        return null;
      } catch {
        return null;
      }
    });
  }

  async searchInternetArchive(series: string, issue: number, publisher: string): Promise<string | null> {
    return SOURCE_LIMITS.archive(async () => {
      try {
        const query = `${series} ${issue} ${publisher} comic`;
        const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&rows=5&output=json`;
        
        const response = await this.fetchWithTimeout(searchUrl);
        if (!response || !response.ok) return null;

        const data = await response.json() as { response?: { docs?: { identifier: string }[] } };
        const docs = data?.response?.docs || [];
        
        for (const doc of docs) {
          const identifier = doc.identifier;
          const imageUrl = `https://archive.org/services/img/${identifier}`;
          if (await this.validateImageUrl(imageUrl)) {
            return imageUrl;
          }
        }
        return null;
      } catch {
        return null;
      }
    });
  }

  async findCoverForIssue(publisher: string, series: string, issueNumber: number): Promise<CoverResult | null> {
    return GLOBAL_LIMIT(async () => {
      this.stats.total++;
      
      const searches = [
        { fn: () => this.searchLeagueOfComicGeeks(series, issueNumber), source: 'locg' },
        { fn: () => this.searchGrandComicsDatabase(series, issueNumber), source: 'gcd' },
        { fn: () => this.searchInternetArchive(series, issueNumber, publisher), source: 'archive' },
      ];

      const results = await Promise.allSettled(searches.map(s => s.fn()));
      
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        if (result.status === 'fulfilled' && result.value) {
          this.stats.found++;
          this.stats.bySource[searches[i].source] = (this.stats.bySource[searches[i].source] || 0) + 1;
          this.stats.lastUpdate = new Date();
          
          return {
            publisher,
            series,
            issueNumber: String(issueNumber),
            imageUrl: result.value,
            source: searches[i].source,
          };
        }
      }
      
      this.stats.failed++;
      return null;
    });
  }

  async saveCoverToNeon(cover: CoverResult): Promise<boolean> {
    const storagePath = `covers/${cover.publisher.toLowerCase().replace(/\s+/g, '_')}/${cover.series.toLowerCase().replace(/\s+/g, '_')}/${cover.issueNumber}.jpg`;
    
    try {
      await dbPool.execute(sql`
        INSERT INTO comic_covers (publisher, series, issue_number, image_url, source_id, storage_path, verification_status, created_at)
        VALUES (${cover.publisher}, ${cover.series}, ${cover.issueNumber}, ${cover.imageUrl}, ${cover.source}, ${storagePath}, 'verified', NOW())
        ON CONFLICT (publisher, series, issue_number) 
        DO UPDATE SET image_url = EXCLUDED.image_url, source_id = EXCLUDED.source_id, storage_path = EXCLUDED.storage_path, verification_status = 'verified'
      `);
      return true;
    } catch (error) {
      console.error('[ParallelScraper] Error saving cover:', error);
      return false;
    }
  }

  async getManifestIssues(batchSize: number = 100): Promise<{ publisher: string; series: string; firstIssue: number; totalIssues: number }[]> {
    try {
      const result = await dbPool.execute(sql`
        SELECT ms.publisher, ms.title as series, ms.first_issue, ms.total_issues
        FROM manifest_series ms
        LEFT JOIN comic_covers cc ON cc.publisher = ms.publisher AND cc.series = ms.title
        WHERE cc.id IS NULL
        ORDER BY RANDOM()
        LIMIT ${batchSize}
      `);
      
      return (result.rows || []).map((row: any) => ({
        publisher: row.publisher,
        series: row.series,
        firstIssue: row.first_issue || 1,
        totalIssues: row.total_issues || 1,
      }));
    } catch (error) {
      console.error('[ParallelScraper] Error getting manifest issues:', error);
      return [];
    }
  }

  async runBatch(batchSize: number = 50): Promise<number> {
    const series = await this.getManifestIssues(batchSize);
    if (series.length === 0) {
      console.log('[ParallelScraper] No more series to process');
      return 0;
    }

    console.log(`[ParallelScraper] Processing ${series.length} series...`);
    
    const allIssues: { publisher: string; series: string; issue: number }[] = [];
    for (const s of series) {
      const issueCount = Math.min(s.totalIssues, 3);
      for (let i = s.firstIssue; i < s.firstIssue + issueCount; i++) {
        allIssues.push({ publisher: s.publisher, series: s.series, issue: i });
      }
    }

    console.log(`[ParallelScraper] Scraping ${allIssues.length} issues across ${series.length} series...`);

    const coverPromises = allIssues.map(async (issue) => {
      const cover = await this.findCoverForIssue(issue.publisher, issue.series, issue.issue);
      if (cover) {
        await this.saveCoverToNeon(cover);
      }
      return cover;
    });

    const results = await Promise.allSettled(coverPromises);
    const found = results.filter(r => r.status === 'fulfilled' && r.value !== null).length;
    
    console.log(`[ParallelScraper] Batch complete: ${found}/${allIssues.length} covers found`);
    console.log(`[ParallelScraper] Stats: total=${this.stats.total}, found=${this.stats.found}, sources=${JSON.stringify(this.stats.bySource)}`);
    
    return found;
  }

  async start(intervalMs: number = 60000): Promise<void> {
    if (this.isRunning) {
      console.log('[ParallelScraper] Already running');
      return;
    }

    this.isRunning = true;
    this.shouldStop = false;
    this.stats.startTime = new Date();
    
    console.log('[ParallelScraper] Starting continuous scraping...');
    console.log('[ParallelScraper] Config: 20 concurrent requests, 5 per source');

    while (!this.shouldStop) {
      try {
        const found = await this.runBatch(50);
        
        if (found === 0) {
          console.log('[ParallelScraper] No covers found, waiting longer...');
          await new Promise(r => setTimeout(r, intervalMs * 5));
        } else {
          await new Promise(r => setTimeout(r, intervalMs));
        }
      } catch (error) {
        console.error('[ParallelScraper] Error in batch:', error);
        await new Promise(r => setTimeout(r, intervalMs * 2));
      }
    }

    this.isRunning = false;
    console.log('[ParallelScraper] Stopped');
  }

  stop(): void {
    this.shouldStop = true;
    console.log('[ParallelScraper] Stop requested');
  }

  getStats(): ScrapeStats {
    return { ...this.stats };
  }

  isActive(): boolean {
    return this.isRunning;
  }
}

export const parallelCoverScraper = new ParallelCoverScraper();
