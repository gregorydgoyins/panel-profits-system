import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import pLimit from 'p-limit';
import pRetry from 'p-retry';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://xjovpdhfytxjuomzwvrw.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const MARVEL_PUBLIC_KEY = process.env.MARVEL_PUBLIC_KEY || '';
const MARVEL_PRIVATE_KEY = process.env.MARVEL_PRIVATE_KEY || '';

console.log('🔌 Supabase URL:', SUPABASE_URL);
console.log('🔑 Supabase Key:', SUPABASE_KEY ? `${SUPABASE_KEY.slice(0, 20)}...` : 'MISSING');
console.log('🦸 Marvel Public Key:', MARVEL_PUBLIC_KEY ? `${MARVEL_PUBLIC_KEY.slice(0, 10)}...` : 'MISSING');

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const BATCH_SIZE = 100;
const CONCURRENCY = 5;
const RATE_LIMIT_DELAY = 200;

interface MarvelComic {
  id: number;
  title: string;
  issueNumber: number;
  thumbnail?: {
    path: string;
    extension: string;
  };
  series?: {
    name: string;
  };
  dates?: Array<{ type: string; date: string }>;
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

function generateMarvelAuth(): { ts: string; hash: string } {
  const ts = Date.now().toString();
  const hash = crypto
    .createHash('md5')
    .update(ts + MARVEL_PRIVATE_KEY + MARVEL_PUBLIC_KEY)
    .digest('hex');
  return { ts, hash };
}

async function fetchMarvelComics(offset: number, limit: number): Promise<MarvelComic[]> {
  const { ts, hash } = generateMarvelAuth();
  const url = `https://gateway.marvel.com/v1/public/comics?offset=${offset}&limit=${limit}&ts=${ts}&apikey=${MARVEL_PUBLIC_KEY}&hash=${hash}&orderBy=-onsaleDate`;
  
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Marvel API error: ${response.status}`);
  }
  
  const data = await response.json();
  return data.data?.results || [];
}

function extractCoverUrl(comic: MarvelComic): string | null {
  if (!comic.thumbnail) return null;
  const { path, extension } = comic.thumbnail;
  if (path.includes('image_not_available')) return null;
  return `${path}/portrait_uncanny.${extension}`;
}

async function saveCoverBatch(covers: CoverRecord[]): Promise<number> {
  if (covers.length === 0) return 0;
  
  const { error } = await supabase
    .from('cover_assets')
    .upsert(covers, { onConflict: 'comic_id' });
  
  if (error) {
    console.error('Failed to save batch:', error.message);
    return 0;
  }
  
  return covers.length;
}

async function scrapeMarvelCovers(): Promise<void> {
  console.log('🦸 Marvel Cover Scraper Started');
  console.log(`📊 Config: batch=${BATCH_SIZE}, concurrency=${CONCURRENCY}`);
  
  if (!MARVEL_PUBLIC_KEY || !MARVEL_PRIVATE_KEY) {
    console.error('❌ Missing MARVEL_PUBLIC_KEY or MARVEL_PRIVATE_KEY');
    console.log('   Set these environment variables to use Marvel API');
    console.log('   Get keys at: https://developer.marvel.com/');
    return;
  }
  
  const limit = pLimit(CONCURRENCY);
  let offset = 0;
  let totalFetched = 0;
  let totalSaved = 0;
  let hasMore = true;
  
  while (hasMore) {
    try {
      const comics = await pRetry(
        () => fetchMarvelComics(offset, BATCH_SIZE),
        { retries: 3, minTimeout: 1000 }
      );
      
      if (comics.length === 0) {
        hasMore = false;
        break;
      }
      
      const covers: CoverRecord[] = comics
        .map((comic) => {
          const coverUrl = extractCoverUrl(comic);
          if (!coverUrl) return null;
          
          const onsaleDate = comic.dates?.find(d => d.type === 'onsaleDate')?.date;
          
          return {
            comic_id: `marvel-${comic.id}`,
            title: comic.title,
            series: comic.series?.name || comic.title.split('#')[0].trim(),
            issue_number: String(comic.issueNumber || '1'),
            cover_url: coverUrl,
            source: 'marvel_api',
            publisher: 'Marvel Comics',
            fetched_at: new Date().toISOString(),
          };
        })
        .filter((c): c is CoverRecord => c !== null);
      
      const saved = await saveCoverBatch(covers);
      totalFetched += comics.length;
      totalSaved += saved;
      
      console.log(`📥 Batch ${offset}-${offset + comics.length}: ${comics.length} fetched, ${covers.length} with covers, ${saved} saved`);
      
      offset += BATCH_SIZE;
      
      await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY));
      
      if (comics.length < BATCH_SIZE) {
        hasMore = false;
      }
      
    } catch (error) {
      console.error(`❌ Error at offset ${offset}:`, error);
      offset += BATCH_SIZE;
    }
  }
  
  console.log(`\n✅ Marvel Scraper Complete`);
  console.log(`   Total fetched: ${totalFetched}`);
  console.log(`   Total saved: ${totalSaved}`);
}

scrapeMarvelCovers().catch(console.error);
