import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { sql } from 'drizzle-orm';

function getDb() {
  const client = dbPool;
  return drizzle(client);
}

// All publishers that published comics 1938-1970
const GOLDEN_AGE_PUBLISHERS = [
  'DC Comics', 'Timely Comics', 'Fawcett Comics', 'Quality Comics', 
  'MLJ Comics', 'Harvey Comics', 'Lev Gleason', 'Nedor Comics',
  'Fox Feature Syndicate', 'Fiction House', 'EC Comics', 'Dell Comics',
  'Prize Comics', 'Hillman Periodicals', 'Ace Comics', 'Street & Smith',
  'Columbia Comics', 'Centaur Publications', 'Better Publications',
  'Standard Comics', 'Avon Comics', 'Ziff-Davis', 'St. John Publications',
  'Atlas Comics', 'Charlton Comics', 'ACG'
];

const SILVER_AGE_PUBLISHERS = [
  // Domestic
  'Marvel Comics', 'DC Comics', 'Charlton Comics', 'Dell Comics',
  'Gold Key Comics', 'Harvey Comics', 'Archie Comics', 'ACG', 'Tower Comics',
  // Foreign
  'IPC Magazines', 'DC Thomson', 'Marvel UK', 'Thorpe & Porter',
  'L. Miller & Son', 'K.G. Murray', 'Newton Comics', 'Yaffa Publishing',
  'Edizioni Corno', 'Williams Verlag', 'Editions Lug', 'Editorial Novaro'
];

interface ComicData {
  series: string;
  issueNumber: string;
  title?: string;
  coverDate?: string;
  coverYear?: number;
  writer?: string;
  penciller?: string;
  inker?: string;
  colorist?: string;
  coverArtist?: string;
  coverUrl?: string;
  fmv?: number;
  censusCount?: number;
  publisher: string;
  era: 'Golden Age' | 'Silver Age';
}

interface CatalogProgress {
  publisher: string;
  totalSeries: number;
  processedSeries: number;
  totalIssues: number;
  processedIssues: number;
  coversFound: number;
  metadataFound: number;
  pricesFound: number;
}

class CatalogBuilderService {
  private progress: Map<string, CatalogProgress> = new Map();
  private isRunning = false;

  // GCD API for authoritative comic data
  async fetchFromGCD(publisher: string, era: 'Golden Age' | 'Silver Age'): Promise<ComicData[]> {
    const yearRange = era === 'Golden Age' ? [1938, 1956] : [1956, 1970];
    
    // GCD doesn't have a public API, so we use their search interface
    // For production, we'd need to scrape or use their data dumps
    console.log(`[Catalog] Fetching ${era} data for ${publisher} from GCD...`);
    
    // Return empty for now - we'll implement actual fetching
    return [];
  }

  // ComicVine API for metadata and covers
  async fetchFromComicVine(publisher: string, era: 'Golden Age' | 'Silver Age'): Promise<ComicData[]> {
    const apiKey = process.env.COMICVINE_API_KEY;
    if (!apiKey) {
      console.log(`[Catalog] No ComicVine API key available`);
      return [];
    }

    const yearRange = era === 'Golden Age' ? [1938, 1956] : [1956, 1970];
    console.log(`[Catalog] Fetching ${era} data for ${publisher} from ComicVine...`);
    
    try {
      // ComicVine API call
      const response = await fetch(
        `https://comicvine.gamespot.com/api/issues/?api_key=${apiKey}&format=json&filter=cover_date:${yearRange[0]}-01-01|${yearRange[1]}-12-31&limit=100`,
        { headers: { 'User-Agent': 'PanelProfits/1.0' } }
      );
      
      if (!response.ok) {
        console.log(`[Catalog] ComicVine API error: ${response.status}`);
        return [];
      }

      const data = await response.json();
      return (data.results || []).map((issue: any) => ({
        series: issue.volume?.name || 'Unknown',
        issueNumber: issue.issue_number || '1',
        title: issue.name,
        coverDate: issue.cover_date,
        coverYear: issue.cover_date ? parseInt(issue.cover_date.split('-')[0]) : null,
        coverUrl: issue.image?.medium_url || issue.image?.small_url,
        publisher,
        era
      }));
    } catch (error) {
      console.log(`[Catalog] ComicVine fetch error:`, error);
      return [];
    }
  }

  // League of Comic Geeks for modern cover images
  async fetchCoverFromLOCG(series: string, issueNumber: string): Promise<string | null> {
    try {
      const searchUrl = `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(series + ' ' + issueNumber)}`;
      const response = await fetch(searchUrl, {
        headers: { 'User-Agent': 'PanelProfits/1.0' }
      });
      
      if (!response.ok) return null;
      
      const html = await response.text();
      // Extract cover image URL from search results
      const coverMatch = html.match(/https:\/\/s3\.amazonaws\.com\/comicgeeks\/comics\/covers\/[^"]+/);
      return coverMatch ? coverMatch[0] : null;
    } catch {
      return null;
    }
  }

  // Internet Archive for public domain Golden Age covers
  async fetchCoverFromInternetArchive(series: string, issueNumber: string, year: number): Promise<string | null> {
    if (year > 1963) return null; // Only public domain pre-1964
    
    try {
      const searchQuery = encodeURIComponent(`${series} ${issueNumber} comic`);
      const response = await fetch(
        `https://archive.org/advancedsearch.php?q=${searchQuery}&fl=identifier,title&rows=5&output=json`
      );
      
      if (!response.ok) return null;
      
      const data = await response.json();
      const docs = data.response?.docs || [];
      
      for (const doc of docs) {
        // Check if this looks like a comic scan
        if (doc.title?.toLowerCase().includes('comic')) {
          return `https://archive.org/services/img/${doc.identifier}`;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  // GoCollect for FMV prices
  async fetchPriceFromGoCollect(series: string, issueNumber: string): Promise<{ fmv: number; census: number } | null> {
    const apiKey = process.env.GOCOLLECT_API_KEY;
    if (!apiKey) return null;

    try {
      // GoCollect API structure (adjust based on actual API docs)
      const response = await fetch(
        `https://api.gocollect.com/v1/comics/search?series=${encodeURIComponent(series)}&issue=${issueNumber}`,
        { headers: { 'Authorization': `Bearer ${apiKey}` } }
      );
      
      if (!response.ok) return null;
      
      const data = await response.json();
      return {
        fmv: data.fair_market_value || 0,
        census: data.census_count || 0
      };
    } catch {
      return null;
    }
  }

  // Heritage Auctions for FMV prices
  async fetchPriceFromHeritage(series: string, issueNumber: string): Promise<number | null> {
    // Heritage doesn't have a public API, would need scraping
    // For now, return null
    return null;
  }

  // Main catalog builder - processes one publisher at a time
  async buildCatalogForPublisher(publisher: string, era: 'Golden Age' | 'Silver Age'): Promise<number> {
    console.log(`\n[Catalog] ========== CATALOGING ${publisher} (${era}) ==========`);
    
    const db = getDb();
    let issuesAdded = 0;

    // First, get existing issues for this publisher/era to avoid duplicates
    const yearRange = era === 'Golden Age' ? [1938, 1956] : [1956, 1970];
    
    const existingIssues = await db.query(sql`
      SELECT series, issue_number FROM comic_issues 
      WHERE publisher ILIKE ${`%${publisher}%`}
      AND cover_year >= ${yearRange[0]} AND cover_year <= ${yearRange[1]}
    `);
    
    const existingSet = new Set(
      (existingIssues.rows as any[]).map(r => `${r.series}|${r.issue_number}`)
    );
    
    console.log(`[Catalog] ${publisher}: ${existingSet.size} issues already in database`);

    // Fetch from ComicVine
    const comicVineData = await this.fetchFromComicVine(publisher, era);
    console.log(`[Catalog] ComicVine returned ${comicVineData.length} issues`);

    for (const comic of comicVineData) {
      const key = `${comic.series}|${comic.issueNumber}`;
      if (existingSet.has(key)) continue;

      // Get cover from multiple sources
      let coverUrl = comic.coverUrl;
      if (!coverUrl) {
        coverUrl = await this.fetchCoverFromLOCG(comic.series, comic.issueNumber) || undefined;
      }
      if (!coverUrl && comic.coverYear && comic.coverYear <= 1963) {
        coverUrl = await this.fetchCoverFromInternetArchive(comic.series, comic.issueNumber, comic.coverYear) || undefined;
      }

      // Get price data
      const priceData = await this.fetchPriceFromGoCollect(comic.series, comic.issueNumber);

      // Insert into database
      try {
        await db.query(sql`
          INSERT INTO comic_issues (
            series, issue_number, title, publisher, era,
            cover_year, cover_date, writer, penciller, cover_artist,
            cover_image_url, current_price
          ) VALUES (
            ${comic.series},
            ${comic.issueNumber},
            ${comic.title || `${comic.series} #${comic.issueNumber}`},
            ${publisher},
            ${era},
            ${comic.coverYear},
            ${comic.coverDate},
            ${comic.writer},
            ${comic.penciller},
            ${comic.coverArtist},
            ${coverUrl},
            ${priceData?.fmv || null}
          ) ON CONFLICT DO NOTHING
        `);
        
        issuesAdded++;
        if (issuesAdded % 10 === 0) {
          console.log(`[Catalog] ${publisher}: Added ${issuesAdded} issues...`);
        }
      } catch (error) {
        console.error(`[Catalog] Error inserting ${comic.series} #${comic.issueNumber}:`, error);
      }

      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    console.log(`[Catalog] ${publisher} (${era}): Added ${issuesAdded} new issues`);
    return issuesAdded;
  }

  // Run full catalog build for all publishers
  async buildFullCatalog(): Promise<void> {
    if (this.isRunning) {
      console.log('[Catalog] Build already in progress');
      return;
    }

    this.isRunning = true;
    console.log('\n[Catalog] ========== STARTING FULL CATALOG BUILD ==========');
    console.log('[Catalog] This will catalog ALL issues from ALL publishers (1938-1970)');
    
    let totalAdded = 0;

    // Golden Age first
    console.log('\n[Catalog] === GOLDEN AGE (1938-1956) ===');
    for (const publisher of GOLDEN_AGE_PUBLISHERS) {
      try {
        const added = await this.buildCatalogForPublisher(publisher, 'Golden Age');
        totalAdded += added;
      } catch (error) {
        console.error(`[Catalog] Error processing ${publisher}:`, error);
      }
      await new Promise(resolve => setTimeout(resolve, 1000)); // Rate limit between publishers
    }

    // Silver Age
    console.log('\n[Catalog] === SILVER AGE (1956-1970) ===');
    for (const publisher of SILVER_AGE_PUBLISHERS) {
      try {
        const added = await this.buildCatalogForPublisher(publisher, 'Silver Age');
        totalAdded += added;
      } catch (error) {
        console.error(`[Catalog] Error processing ${publisher}:`, error);
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`\n[Catalog] ========== CATALOG BUILD COMPLETE ==========`);
    console.log(`[Catalog] Total new issues added: ${totalAdded}`);
    this.isRunning = false;
  }

  // Get current progress
  getProgress(): { isRunning: boolean; progress: Map<string, CatalogProgress> } {
    return { isRunning: this.isRunning, progress: this.progress };
  }

  // Fill missing data for existing issues
  async fillMissingData(): Promise<void> {
    console.log('\n[Catalog] ========== FILLING MISSING DATA ==========');
    
    const db = getDb();
    
    // Get issues missing covers
    const missingCovers = await db.query(sql`
      SELECT id, series, issue_number, cover_year, publisher 
      FROM comic_issues 
      WHERE (cover_image_url IS NULL OR cover_image_url = '' OR cover_image_url LIKE '%placeholder%')
      AND cover_year BETWEEN 1938 AND 1970
      LIMIT 100
    `);
    
    console.log(`[Catalog] Found ${(missingCovers.rows as any[]).length} issues missing covers`);
    
    for (const row of missingCovers.rows as any[]) {
      let coverUrl = await this.fetchCoverFromLOCG(row.series, row.issue_number);
      
      if (!coverUrl && row.cover_year <= 1963) {
        coverUrl = await this.fetchCoverFromInternetArchive(row.series, row.issue_number, row.cover_year);
      }
      
      if (coverUrl) {
        await db.query(sql`
          UPDATE comic_issues SET cover_image_url = ${coverUrl} WHERE id = ${row.id}
        `);
        console.log(`[Catalog] Updated cover for ${row.series} #${row.issue_number}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }
}

export const catalogBuilderService = new CatalogBuilderService();
