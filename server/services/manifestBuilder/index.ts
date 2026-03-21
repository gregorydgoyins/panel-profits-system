/**
 * MANIFEST BUILDER - AI-Powered Golden Age Comic Discovery
 * 
 * Uses OpenRouter AI + Web Scraping to discover ALL Golden Age publishers,
 * series, and issues from multiple sources.
 * 
 * Sources:
 * - OpenRouter AI (guided discovery)
 * - Lone Star Comics (MyComicShop.com) - HTML scraping
 * - Grand Comics Database (GCD) - HTML scraping
 * - Internet Archive
 * - Existing manifest tables
 * 
 * NO: ComicVine API, Metron API, Marvel API (don't work)
 */

// NEON DISABLED
import { discoverPublishers } from './publisherDiscovery.js';
import { discoverSeries } from './seriesDiscovery.js';
import { scrapeGCD } from './gcdScraper.js';
import { scrapeLoneStar } from './loneStarScraper.js';

const sql = dbPool;

export interface ManifestStatus {
  publishers: {
    total: number;
    goldenAge: number;
    verified: number;
    withSeries: number;
  };
  series: {
    total: number;
    goldenAge: number;
    withIssues: number;
  };
  comics: {
    totalIngested: number;
    verified: number;
    certified: number;
  };
}

export async function getManifestStatus(): Promise<ManifestStatus> {
  const [pubStats] = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE era = 'Golden Age') as golden_age,
      COUNT(*) FILTER (WHERE status = 'verified') as verified,
      COUNT(*) FILTER (WHERE series_count > 0) as with_series
    FROM manifest_publishers
  `;
  
  const [seriesStats] = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE era = 'Golden Age') as golden_age,
      COUNT(*) FILTER (WHERE total_issues > 0) as with_issues
    FROM manifest_series
  `;
  
  const [comicStats] = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'verified') as verified,
      COUNT(*) FILTER (WHERE status = 'certified') as certified
    FROM golden_age_comics
  `;
  
  return {
    publishers: {
      total: parseInt(pubStats.total) || 0,
      goldenAge: parseInt(pubStats.golden_age) || 0,
      verified: parseInt(pubStats.verified) || 0,
      withSeries: parseInt(pubStats.with_series) || 0,
    },
    series: {
      total: parseInt(seriesStats.total) || 0,
      goldenAge: parseInt(seriesStats.golden_age) || 0,
      withIssues: parseInt(seriesStats.with_issues) || 0,
    },
    comics: {
      totalIngested: parseInt(comicStats.total) || 0,
      verified: parseInt(comicStats.verified) || 0,
      certified: parseInt(comicStats.certified) || 0,
    },
  };
}

export async function runManifestDiscovery(options?: {
  source?: 'openrouter' | 'gcd' | 'lonestar' | 'all';
  publisherLimit?: number;
  seriesLimit?: number;
}): Promise<void> {
  const source = options?.source || 'all';
  
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🔍 MANIFEST DISCOVERY: Starting comprehensive Golden Age search');
  console.log('═══════════════════════════════════════════════════════════');
  
  // Step 1: Discover publishers using AI
  if (source === 'all' || source === 'openrouter') {
    console.log('\n📚 STEP 1: AI Publisher Discovery');
    await discoverPublishers({ limit: options?.publisherLimit || 50 });
  }
  
  // Step 2: Discover series for each publisher
  if (source === 'all' || source === 'openrouter') {
    console.log('\n📖 STEP 2: AI Series Discovery');
    await discoverSeries({ limit: options?.seriesLimit || 100 });
  }
  
  // Step 3: Scrape GCD for verification
  if (source === 'all' || source === 'gcd') {
    console.log('\n🔎 STEP 3: GCD Scraping');
    await scrapeGCD({ limit: 100 });
  }
  
  // Step 4: Scrape Lone Star for additional data
  if (source === 'all' || source === 'lonestar') {
    console.log('\n🌟 STEP 4: Lone Star Comics Scraping');
    await scrapeLoneStar({ limit: 100 });
  }
  
  // Final status
  const status = await getManifestStatus();
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('📊 MANIFEST STATUS:');
  console.log(`   Publishers: ${status.publishers.goldenAge} Golden Age / ${status.publishers.total} total`);
  console.log(`   Series: ${status.series.goldenAge} Golden Age / ${status.series.total} total`);
  console.log(`   Comics: ${status.comics.totalIngested} ingested, ${status.comics.certified} certified`);
  console.log('═══════════════════════════════════════════════════════════');
}

// Sync manifest data to golden_age_comics table
export async function syncManifestToComics(options?: { limit?: number }): Promise<number> {
  const limit = options?.limit || 1000;
  
  console.log(`📥 Syncing manifest data to golden_age_comics (limit: ${limit})...`);
  
  // Get series from manifest that aren't in golden_age_comics
  const series = await sql`
    SELECT ms.id, ms.publisher, ms.title, ms.first_issue, ms.last_issue, ms.total_issues, ms.years
    FROM manifest_series ms
    WHERE ms.era = 'Golden Age'
    AND ms.total_issues > 0
    AND NOT EXISTS (
      SELECT 1 FROM golden_age_comics gac 
      WHERE gac.series = ms.title AND gac.publisher = ms.publisher
    )
    LIMIT ${limit}
  `;
  
  let synced = 0;
  
  for (const s of series) {
    const startIssue = s.first_issue || 1;
    const endIssue = s.last_issue || s.total_issues || 1;
    const year = s.years ? parseInt(s.years.match(/\d{4}/)?.[0] || '1940') : 1940;
    
    // Generate issues for this series
    for (let issue = startIssue; issue <= Math.min(endIssue, startIssue + 50); issue++) {
      try {
        await sql`
          INSERT INTO golden_age_comics (
            publisher, series, issue_number, cover_year, status, ingestion_source
          ) VALUES (
            ${s.publisher}, ${s.title}, ${String(issue)}, ${year}, 'ingested', 'manifest_sync'
          )
          ON CONFLICT DO NOTHING
        `;
        synced++;
      } catch (err) {
        // Skip duplicates
      }
    }
  }
  
  console.log(`✅ Synced ${synced} comics from manifest to golden_age_comics`);
  return synced;
}

export { discoverPublishers, discoverSeries, scrapeGCD, scrapeLoneStar };
