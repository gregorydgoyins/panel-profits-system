/**
 * Lone Star Comics (MyComicShop.com) Scraper
 * 
 * Scrapes mycomicshop.com for Golden Age comic data
 * One of the best sources for vintage comic information
 */

// NEON DISABLED
import * as cheerio from 'cheerio';

const sql = dbPool;

const LONESTAR_BASE_URL = 'https://www.mycomicshop.com';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

async function fetchWithRetry(url: string, retries = 3): Promise<string | null> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': getRandomUserAgent(),
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
      });
      
      if (response.ok) {
        return await response.text();
      }
      
      if (response.status === 429) {
        await new Promise(r => setTimeout(r, 5000 * (i + 1)));
        continue;
      }
      
    } catch (err) {
      console.error(`   Fetch error (attempt ${i + 1}):`, err);
      await new Promise(r => setTimeout(r, 2000 * (i + 1)));
    }
  }
  return null;
}

export async function scrapeLoneStar(options?: { limit?: number }): Promise<number> {
  console.log('🌟 Lone Star Scraper: Starting...');
  console.log('   Source: mycomicshop.com (HTML scraping)');
  
  // Get series that need issue data
  const series = await sql`
    SELECT id, publisher, title FROM manifest_series 
    WHERE era = 'Golden Age'
    AND total_issues = 0 OR total_issues IS NULL
    LIMIT ${options?.limit || 20}
  `;
  
  let updated = 0;
  
  for (const s of series) {
    try {
      // Search Lone Star for this series
      const searchQuery = `${s.title} ${s.publisher}`.replace(/[^a-zA-Z0-9\s]/g, '');
      const searchUrl = `${LONESTAR_BASE_URL}/search?TID=&minyr=1938&maxyr=1956&Title=${encodeURIComponent(searchQuery)}`;
      
      const html = await fetchWithRetry(searchUrl);
      
      if (!html) {
        console.log(`   ⚠️ Could not fetch Lone Star for ${s.title}`);
        continue;
      }
      
      const $ = cheerio.load(html);
      
      // Count issues found
      const issueCount = $('.issue, .comic-item, .listing-item').length;
      
      if (issueCount > 0) {
        await sql`
          UPDATE manifest_series 
          SET total_issues = ${issueCount},
              status = 'verified'
          WHERE id = ${s.id}
        `;
        updated++;
        console.log(`   ✅ ${s.title}: ${issueCount} issues found`);
      }
      
      // Politeness delay
      await new Promise(r => setTimeout(r, 3000));
      
    } catch (err) {
      console.error(`   ❌ Error scraping Lone Star for ${s.title}:`, err);
    }
  }
  
  console.log(`   📊 Updated ${updated} series with issue counts`);
  return updated;
}

export async function scrapeLoneStarPublisher(publisherName: string): Promise<any[]> {
  console.log(`   Scraping Lone Star for ${publisherName}...`);
  
  const searchUrl = `${LONESTAR_BASE_URL}/search?TID=&minyr=1938&maxyr=1956&Publisher=${encodeURIComponent(publisherName)}`;
  const html = await fetchWithRetry(searchUrl);
  
  if (!html) return [];
  
  const $ = cheerio.load(html);
  const series: any[] = [];
  
  // Parse series from search results
  $('.series-title, .title-link, h3 a').each((i, el) => {
    const title = $(el).text().trim();
    const href = $(el).attr('href');
    
    if (title && href) {
      series.push({ 
        title, 
        url: `${LONESTAR_BASE_URL}${href}`,
        source: 'lonestar' 
      });
    }
  });
  
  return series;
}
