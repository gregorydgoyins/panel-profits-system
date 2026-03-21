/**
 * GCD (Grand Comics Database) Scraper
 * 
 * Scrapes comics.org for verification data
 * Uses HTML scraping since there's no public API
 */

// NEON DISABLED
import * as cheerio from 'cheerio';

const sql = dbPool;

const GCD_BASE_URL = 'https://www.comics.org';

// User agent rotation for politeness
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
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
      
      // Rate limited - wait and retry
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

export async function scrapeGCD(options?: { limit?: number }): Promise<number> {
  console.log('🔎 GCD Scraper: Starting...');
  console.log('   Source: comics.org (HTML scraping)');
  
  // Get publishers that need GCD verification
  const publishers = await sql`
    SELECT id, name FROM manifest_publishers 
    WHERE era = 'Golden Age'
    AND status != 'verified'
    LIMIT ${options?.limit || 10}
  `;
  
  let verified = 0;
  
  for (const pub of publishers) {
    try {
      // Search GCD for this publisher
      const searchUrl = `${GCD_BASE_URL}/searchNew/?q=${encodeURIComponent(pub.name)}&target=publisher`;
      const html = await fetchWithRetry(searchUrl);
      
      if (!html) {
        console.log(`   ⚠️ Could not fetch GCD for ${pub.name}`);
        continue;
      }
      
      const $ = cheerio.load(html);
      
      // Check if publisher exists in GCD
      const results = $('.search_result, .results, table tr').length;
      
      if (results > 0) {
        // Found in GCD - mark as verified
        await sql`
          UPDATE manifest_publishers 
          SET status = 'verified'
          WHERE id = ${pub.id}
        `;
        verified++;
        console.log(`   ✅ ${pub.name}: Verified in GCD`);
      }
      
      // Politeness delay
      await new Promise(r => setTimeout(r, 2000));
      
    } catch (err) {
      console.error(`   ❌ Error scraping GCD for ${pub.name}:`, err);
    }
  }
  
  console.log(`   📊 Verified ${verified} publishers against GCD`);
  return verified;
}

export async function scrapeGCDSeries(publisherName: string): Promise<any[]> {
  console.log(`   Scraping GCD series for ${publisherName}...`);
  
  const searchUrl = `${GCD_BASE_URL}/searchNew/?q=${encodeURIComponent(publisherName)}&target=series`;
  const html = await fetchWithRetry(searchUrl);
  
  if (!html) return [];
  
  const $ = cheerio.load(html);
  const series: any[] = [];
  
  // Parse series from search results
  $('table.listing tr, .series_list tr').each((i, el) => {
    const title = $(el).find('a').first().text().trim();
    const years = $(el).find('.dates, .years').text().trim();
    
    if (title && years) {
      series.push({ title, years, source: 'gcd' });
    }
  });
  
  return series;
}
