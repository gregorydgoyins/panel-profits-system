import { createClient } from '@supabase/supabase-js';
import pLimit from 'p-limit';
import pRetry from 'p-retry';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://xjovpdhfytxjuomzwvrw.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const COMICVINE_API_KEY = process.env.COMICVINE_API_KEY || '';

console.log('🔌 Supabase URL:', SUPABASE_URL);
console.log('🔑 Supabase Key:', SUPABASE_KEY ? `${SUPABASE_KEY.slice(0, 20)}...` : 'MISSING');

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const BATCH_SIZE = 100;
const CONCURRENCY = 3;
const RATE_LIMIT_DELAY = 1000;

const NON_MARVEL_PUBLISHERS = [
  'DC Comics',
  'Image Comics',
  'Dark Horse Comics',
  'IDW Publishing',
  'Valiant Entertainment',
  'Boom! Studios',
  'Dynamite Entertainment',
  'Archie Comics',
  'Oni Press',
  'Titan Comics',
  'Aftershock Comics',
  'Scout Comics',
  'AWA Studios',
  'Mad Cave Studios',
  'Fantagraphics',
  'Drawn & Quarterly',
  'Top Cow',
  'Aspen Comics',
  'Avatar Press',
  'Zenescope Entertainment',
];

interface ComicVineIssue {
  id: number;
  name: string;
  issue_number: string;
  image?: {
    original_url: string;
    medium_url: string;
    small_url: string;
  };
  volume?: {
    name: string;
    publisher?: {
      name: string;
    };
  };
  cover_date?: string;
}

interface CoverRecord {
  comic_id: string;
  title: string;
  series: string;
  issue_number: string;
  cover_url: string;
  source: string;
  publisher: string;
  fetched_at: string;
}

async function fetchComicVineIssues(offset: number, limit: number, publisher?: string): Promise<ComicVineIssue[]> {
  let url = `https://comicvine.gamespot.com/api/issues/?api_key=${COMICVINE_API_KEY}&format=json&limit=${limit}&offset=${offset}&sort=cover_date:desc&field_list=id,name,issue_number,image,volume,cover_date`;
  
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'PanelProfits/1.0 (https://panelprofits.com; contact@panelprofits.com)',
    },
  });
  
  if (!response.ok) {
    throw new Error(`ComicVine API error: ${response.status}`);
  }
  
  const data = await response.json();
  return data.results || [];
}

async function fetchPriceChartingCovers(page: number): Promise<CoverRecord[]> {
  console.log(`📖 Fetching PriceCharting page ${page}...`);
  
  const { data: existingCovers, error } = await supabase
    .from('pricecharting_comics')
    .select('id, title, cover_image_url, publisher')
    .not('cover_image_url', 'is', null)
    .range(page * BATCH_SIZE, (page + 1) * BATCH_SIZE - 1);
  
  if (error || !existingCovers) {
    console.error('Failed to fetch from pricecharting_comics:', error?.message);
    return [];
  }
  
  return existingCovers
    .filter(c => c.cover_image_url && !c.cover_image_url.includes('placeholder'))
    .map(comic => ({
      comic_id: `pc-${comic.id}`,
      title: comic.title || 'Unknown',
      series: comic.title?.split('#')[0]?.trim() || 'Unknown',
      issue_number: comic.title?.match(/#(\d+)/)?.[1] || '1',
      cover_url: comic.cover_image_url,
      source: 'pricecharting',
      publisher: comic.publisher || 'Unknown',
      fetched_at: new Date().toISOString(),
    }));
}

async function saveCoverBatch(covers: CoverRecord[]): Promise<number> {
  if (covers.length === 0) return 0;
  
  const nonMarvelCovers = covers.filter(c => 
    c.publisher.toLowerCase() !== 'marvel' && 
    c.publisher.toLowerCase() !== 'marvel comics'
  );
  
  if (nonMarvelCovers.length === 0) return 0;
  
  const { error } = await supabase
    .from('cover_assets')
    .upsert(nonMarvelCovers, { onConflict: 'comic_id' });
  
  if (error) {
    console.error('Failed to save batch:', error.message);
    return 0;
  }
  
  return nonMarvelCovers.length;
}

async function scrapePriceChartingCovers(): Promise<{ fetched: number; saved: number }> {
  console.log('💰 Scraping PriceCharting covers...');
  
  let page = 0;
  let totalFetched = 0;
  let totalSaved = 0;
  let hasMore = true;
  
  while (hasMore) {
    const covers = await fetchPriceChartingCovers(page);
    
    if (covers.length === 0) {
      hasMore = false;
      break;
    }
    
    const saved = await saveCoverBatch(covers);
    totalFetched += covers.length;
    totalSaved += saved;
    
    console.log(`   Page ${page}: ${covers.length} fetched, ${saved} non-Marvel saved`);
    
    page++;
    
    if (covers.length < BATCH_SIZE) {
      hasMore = false;
    }
  }
  
  return { fetched: totalFetched, saved: totalSaved };
}

async function scrapeComicVineCovers(): Promise<{ fetched: number; saved: number }> {
  console.log('🎮 Scraping ComicVine covers...');
  
  if (!COMICVINE_API_KEY) {
    console.log('   ⚠️  No COMICVINE_API_KEY set, skipping ComicVine');
    return { fetched: 0, saved: 0 };
  }
  
  let offset = 0;
  let totalFetched = 0;
  let totalSaved = 0;
  let hasMore = true;
  const maxPages = 100;
  let pageCount = 0;
  
  while (hasMore && pageCount < maxPages) {
    try {
      const issues = await pRetry(
        () => fetchComicVineIssues(offset, BATCH_SIZE),
        { retries: 3, minTimeout: 2000 }
      );
      
      if (issues.length === 0) {
        hasMore = false;
        break;
      }
      
      const covers: CoverRecord[] = issues
        .filter(issue => {
          const publisher = issue.volume?.publisher?.name || '';
          return !publisher.toLowerCase().includes('marvel');
        })
        .map(issue => {
          const coverUrl = issue.image?.medium_url || issue.image?.original_url;
          if (!coverUrl) return null;
          
          return {
            comic_id: `cv-${issue.id}`,
            title: `${issue.volume?.name || 'Unknown'} #${issue.issue_number || '1'}`,
            series: issue.volume?.name || 'Unknown',
            issue_number: issue.issue_number || '1',
            cover_url: coverUrl,
            source: 'comicvine',
            publisher: issue.volume?.publisher?.name || 'Unknown',
            fetched_at: new Date().toISOString(),
          };
        })
        .filter((c): c is CoverRecord => c !== null);
      
      const saved = await saveCoverBatch(covers);
      totalFetched += issues.length;
      totalSaved += saved;
      
      console.log(`   Offset ${offset}: ${issues.length} fetched, ${covers.length} non-Marvel, ${saved} saved`);
      
      offset += BATCH_SIZE;
      pageCount++;
      
      await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY));
      
      if (issues.length < BATCH_SIZE) {
        hasMore = false;
      }
      
    } catch (error) {
      console.error(`   ❌ Error at offset ${offset}:`, error);
      offset += BATCH_SIZE;
      pageCount++;
    }
  }
  
  return { fetched: totalFetched, saved: totalSaved };
}

async function scrapeExistingAssets(): Promise<{ fetched: number; saved: number }> {
  console.log('📚 Checking existing assets_raw for non-Marvel covers...');
  
  const { data: nonMarvelAssets, error } = await supabase
    .from('assets_raw')
    .select('id, name, cover_image_url, type')
    .eq('type', 'comic')
    .not('cover_image_url', 'is', null)
    .not('cover_image_url', 'ilike', '%placeholder%')
    .not('cover_image_url', 'ilike', '%annihil.us%')
    .limit(5000);
  
  if (error || !nonMarvelAssets) {
    console.error('Failed to fetch assets_raw:', error?.message);
    return { fetched: 0, saved: 0 };
  }
  
  const covers: CoverRecord[] = nonMarvelAssets.map(asset => ({
    comic_id: `ar-${asset.id}`,
    title: asset.name || 'Unknown',
    series: asset.name?.split('#')[0]?.split('(')[0]?.trim() || 'Unknown',
    issue_number: asset.name?.match(/#(\d+)/)?.[1] || '1',
    cover_url: asset.cover_image_url,
    source: 'assets_raw',
    publisher: 'Non-Marvel',
    fetched_at: new Date().toISOString(),
  }));
  
  const saved = await saveCoverBatch(covers);
  
  console.log(`   Found ${nonMarvelAssets.length} non-Marvel covers in assets_raw, saved ${saved}`);
  
  return { fetched: nonMarvelAssets.length, saved };
}

async function scrapeNonMarvelCovers(): Promise<void> {
  console.log('🦇 Non-Marvel Cover Scraper Started');
  console.log(`📊 Target publishers: ${NON_MARVEL_PUBLISHERS.slice(0, 5).join(', ')}...`);
  console.log(`📊 Config: batch=${BATCH_SIZE}, concurrency=${CONCURRENCY}\n`);
  
  const results = {
    priceCharting: { fetched: 0, saved: 0 },
    comicVine: { fetched: 0, saved: 0 },
    existingAssets: { fetched: 0, saved: 0 },
  };
  
  results.existingAssets = await scrapeExistingAssets();
  console.log();
  
  results.priceCharting = await scrapePriceChartingCovers();
  console.log();
  
  results.comicVine = await scrapeComicVineCovers();
  
  const totalFetched = results.priceCharting.fetched + results.comicVine.fetched + results.existingAssets.fetched;
  const totalSaved = results.priceCharting.saved + results.comicVine.saved + results.existingAssets.saved;
  
  console.log(`\n✅ Non-Marvel Scraper Complete`);
  console.log(`   PriceCharting: ${results.priceCharting.fetched} fetched, ${results.priceCharting.saved} saved`);
  console.log(`   ComicVine: ${results.comicVine.fetched} fetched, ${results.comicVine.saved} saved`);
  console.log(`   Existing Assets: ${results.existingAssets.fetched} found, ${results.existingAssets.saved} saved`);
  console.log(`   Total: ${totalFetched} fetched, ${totalSaved} saved`);
}

scrapeNonMarvelCovers().catch(console.error);
