import pLimit from 'p-limit';
import pRetry from 'p-retry';
import * as cheerio from 'cheerio';

interface CoverResult {
  coverUrl: string;
  source: 'locg' | 'openlibrary' | 'gcd' | 'coverbrowser' | 'getcomics';
  metadata: CoverMetadata;
  validated: boolean;
}

interface CoverMetadata {
  width?: number;
  height?: number;
  variantType?: string;
  isDirectEdition?: boolean;
  isForeignEdition?: boolean;
  foreignCountry?: string;
  printRun?: string;
  coverArtist?: string[];
  coverDate?: string;
  upc?: string;
  isbn?: string;
  fileSize?: number;
}

interface ComicToProcess {
  id: string;
  series: string;
  issueNumber: string;
  publisher: string;
  title?: string;
  variantType?: string;
  coverDate?: string;
  barcode?: string;
}

interface BotStats {
  totalProcessed: number;
  realCoversFound: number;
  locgHits: number;
  openLibraryHits: number;
  gcdHits: number;
  coverBrowserHits: number;
  getComicsHits: number;
  validationPassed: number;
  validationFailed: number;
  stillPlaceholder: number;
  errors: number;
  startTime: number;
  lastUpdate: number;
}

const stats: BotStats = {
  totalProcessed: 0,
  realCoversFound: 0,
  locgHits: 0,
  openLibraryHits: 0,
  gcdHits: 0,
  coverBrowserHits: 0,
  getComicsHits: 0,
  validationPassed: 0,
  validationFailed: 0,
  stillPlaceholder: 0,
  errors: 0,
  startTime: Date.now(),
  lastUpdate: Date.now(),
};

async function validateCoverImage(url: string): Promise<{ valid: boolean; metadata?: Partial<CoverMetadata> }> {
  try {
    const res = await fetch(url, { 
      method: 'HEAD',
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': 'PanelProfits/1.0 CoverBot' }
    });
    
    if (!res.ok) return { valid: false };
    
    const contentType = res.headers.get('content-type') || '';
    const contentLength = res.headers.get('content-length');
    
    if (!contentType.startsWith('image/')) return { valid: false };
    
    const fileSize = contentLength ? parseInt(contentLength) : 0;
    if (fileSize < 5000) return { valid: false };
    
    return { 
      valid: true, 
      metadata: { fileSize } 
    };
  } catch (e) {
    return { valid: false };
  }
}

async function fetchLeagueOfComicGeeksCover(series: string, issueNumber: string, publisher: string): Promise<CoverResult | null> {
  try {
    const cleanSeries = series.replace(/\s*\(\d{4}\)$/, '').trim();
    const cleanIssue = issueNumber.replace(/^#/, '').trim();
    const searchQuery = `${cleanSeries} ${cleanIssue}`;
    
    const searchUrl = `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(searchQuery)}`;
    
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    
    if (!res.ok) return null;
    
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const coverMatch = $('img.cover').first().attr('src');
    if (coverMatch && !coverMatch.includes('placeholder')) {
      const coverUrl = coverMatch.startsWith('//') ? `https:${coverMatch}` : coverMatch;
      
      const validation = await validateCoverImage(coverUrl);
      if (validation.valid) {
        stats.locgHits++;
        stats.validationPassed++;
        return {
          coverUrl,
          source: 'locg',
          metadata: { ...validation.metadata },
          validated: true
        };
      }
    }
    
    const s3Pattern = /https:\/\/s3\.amazonaws\.com\/comicgeeks\/comics\/covers\/large-(\d+)\.jpg/;
    const s3Match = html.match(s3Pattern);
    if (s3Match) {
      const coverUrl = s3Match[0];
      const validation = await validateCoverImage(coverUrl);
      if (validation.valid) {
        stats.locgHits++;
        stats.validationPassed++;
        return {
          coverUrl,
          source: 'locg',
          metadata: { ...validation.metadata },
          validated: true
        };
      }
    }
  } catch (e) {
    console.error('[CoverBot] League of Comic Geeks error:', e);
  }
  return null;
}

async function fetchOpenLibraryCover(series: string, issueNumber: string, barcode?: string): Promise<CoverResult | null> {
  try {
    if (barcode && barcode.length >= 10) {
      const isbn = barcode.replace(/-/g, '').slice(0, 13);
      const coverUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
      
      const validation = await validateCoverImage(coverUrl);
      if (validation.valid) {
        stats.openLibraryHits++;
        stats.validationPassed++;
        return {
          coverUrl,
          source: 'openlibrary',
          metadata: { isbn, ...validation.metadata },
          validated: true
        };
      }
    }
    
    const cleanSeries = series.replace(/\s*\(\d{4}\)$/, '').trim();
    const searchUrl = `https://openlibrary.org/search.json?title=${encodeURIComponent(cleanSeries)}&limit=5`;
    
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'PanelProfits/1.0 CoverBot' }
    });
    
    if (!res.ok) return null;
    
    const data = await res.json();
    if (data.docs?.length > 0) {
      for (const doc of data.docs) {
        if (doc.cover_i) {
          const coverUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
          
          const validation = await validateCoverImage(coverUrl);
          if (validation.valid) {
            stats.openLibraryHits++;
            stats.validationPassed++;
            return {
              coverUrl,
              source: 'openlibrary',
              metadata: { isbn: doc.isbn?.[0], ...validation.metadata },
              validated: true
            };
          }
        }
      }
    }
  } catch (e) {
    console.error('[CoverBot] Open Library error:', e);
  }
  return null;
}

async function fetchGCDCover(series: string, issueNumber: string, publisher: string): Promise<CoverResult | null> {
  try {
    const cleanSeries = series.replace(/\s*\(\d{4}\)$/, '').trim();
    const cleanIssue = issueNumber.replace(/^#/, '').trim();
    
    const searchUrl = `https://www.comics.org/searchNew/?q=${encodeURIComponent(cleanSeries + ' ' + cleanIssue)}&search_object=issue`;
    
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(15000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    
    if (!res.ok) return null;
    
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const coverImg = $('img.cover_img, img[src*="covers"]').first().attr('src');
    if (coverImg && !coverImg.includes('placeholder') && !coverImg.includes('no_cover')) {
      const coverUrl = coverImg.startsWith('/') ? `https://www.comics.org${coverImg}` : coverImg;
      
      const validation = await validateCoverImage(coverUrl);
      if (validation.valid) {
        stats.gcdHits++;
        stats.validationPassed++;
        return {
          coverUrl,
          source: 'gcd',
          metadata: { ...validation.metadata },
          validated: true
        };
      }
    }
  } catch (e) {
  }
  return null;
}

async function fetchCoverBrowser(series: string, issueNumber: string, publisher: string): Promise<CoverResult | null> {
  try {
    const cleanSeries = series.replace(/\s*\(\d{4}\)$/, '').replace(/[^a-zA-Z0-9\s]/g, '').trim().toLowerCase().replace(/\s+/g, '-');
    const cleanIssue = issueNumber.replace(/^#/, '').trim();
    
    const searchUrl = `https://www.coverbrowser.com/comics/${cleanSeries}`;
    
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    
    if (!res.ok) return null;
    
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const issueLink = $(`a:contains("#${cleanIssue}"), a:contains("Issue ${cleanIssue}")`).first();
    const issueUrl = issueLink.attr('href');
    
    if (issueUrl) {
      const fullUrl = issueUrl.startsWith('/') ? `https://www.coverbrowser.com${issueUrl}` : issueUrl;
      const issueRes = await fetch(fullUrl, {
        signal: AbortSignal.timeout(10000),
        headers: { 
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (issueRes.ok) {
        const issueHtml = await issueRes.text();
        const $issue = cheerio.load(issueHtml);
        
        const coverImg = $issue('img.cover, img[src*="cover"]').first().attr('src');
        if (coverImg) {
          const coverUrl = coverImg.startsWith('/') ? `https://www.coverbrowser.com${coverImg}` : coverImg;
          
          const validation = await validateCoverImage(coverUrl);
          if (validation.valid) {
            stats.coverBrowserHits++;
            stats.validationPassed++;
            return {
              coverUrl,
              source: 'coverbrowser',
              metadata: { ...validation.metadata },
              validated: true
            };
          }
        }
      }
    }
  } catch (e) {
  }
  return null;
}

async function fetchGetComics(series: string, issueNumber: string): Promise<CoverResult | null> {
  try {
    const cleanSeries = series.replace(/\s*\(\d{4}\)$/, '').trim();
    const cleanIssue = issueNumber.replace(/^#/, '').trim();
    const searchQuery = `${cleanSeries} ${cleanIssue}`;
    
    const searchUrl = `https://getcomics.org/?s=${encodeURIComponent(searchQuery)}`;
    
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    
    if (!res.ok) return null;
    
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const coverImg = $('article img.post-thumbnail, article img[src*="cover"]').first().attr('src');
    if (coverImg && !coverImg.includes('placeholder')) {
      const validation = await validateCoverImage(coverImg);
      if (validation.valid) {
        stats.getComicsHits++;
        stats.validationPassed++;
        return {
          coverUrl: coverImg,
          source: 'getcomics',
          metadata: { ...validation.metadata },
          validated: true
        };
      }
    }
  } catch (e) {
  }
  return null;
}

async function findRealCover(comic: ComicToProcess): Promise<CoverResult | null> {
  const locgResult = await fetchLeagueOfComicGeeksCover(comic.series, comic.issueNumber, comic.publisher);
  if (locgResult) return locgResult;
  
  await new Promise(r => setTimeout(r, 500));
  
  const openLibResult = await fetchOpenLibraryCover(comic.series, comic.issueNumber, comic.barcode);
  if (openLibResult) return openLibResult;
  
  await new Promise(r => setTimeout(r, 500));
  
  const gcdResult = await fetchGCDCover(comic.series, comic.issueNumber, comic.publisher);
  if (gcdResult) return gcdResult;
  
  await new Promise(r => setTimeout(r, 500));
  
  const coverBrowserResult = await fetchCoverBrowser(comic.series, comic.issueNumber, comic.publisher);
  if (coverBrowserResult) return coverBrowserResult;
  
  await new Promise(r => setTimeout(r, 500));
  
  const getComicsResult = await fetchGetComics(comic.series, comic.issueNumber);
  if (getComicsResult) return getComicsResult;
  
  stats.validationFailed++;
  return null;
}

  try {
    const result = await pRetry(
      () => findRealCover(comic),
      { retries: 1, minTimeout: 2000 }
    );
    
    if (result && result.validated) {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify({
          cover_image_url: result.coverUrl,
          cover_source: result.source,
          cover_metadata: result.metadata,
          cover_updated_at: new Date().toISOString(),
        }),
      });
      
      if (updateRes.ok) {
        stats.realCoversFound++;
        console.log(`[CoverBot] ✅ Found real cover for ${comic.series} #${comic.issueNumber} from ${result.source}`);
        return true;
      }
    }
    
    stats.stillPlaceholder++;
    return false;
  } catch (e) {
    stats.errors++;
    return false;
  } finally {
    stats.totalProcessed++;
    stats.lastUpdate = Date.now();
  }
}

export async function runCoverBot(options: {
  batchSize?: number;
  concurrency?: number;
  prioritizeKeys?: boolean;
  continuous?: boolean;
} = {}): Promise<BotStats> {
  const {
    batchSize = 50,
    concurrency = 2,
    prioritizeKeys = true,
    continuous = false,
  } = options;
  
  
    console.error('[CoverBot] Missing Supabase credentials');
    return stats;
  }
  
  console.log('[CoverBot] Starting parallel cover replacement with validated sources...');
  console.log('[CoverBot] Sources: League of Comic Geeks, Open Library, GCD, Cover Browser, GetComics');
  console.log(`[CoverBot] Config: batchSize=${batchSize}, concurrency=${concurrency}, prioritizeKeys=${prioritizeKeys}`);
  
  const limit = pLimit(concurrency);
  
  const runBatch = async () => {
    // Don't filter by is_key since most comics don't have this set
    const filter = 'cover_image_url=ilike.*placeholder*';
    
    
    const res = await fetch(fetchUrl, {
      headers: {
      },
    });
    
    if (!res.ok) {
      console.error(`[CoverBot] Failed to fetch comics: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.error(`[CoverBot] Response: ${text.substring(0, 200)}`);
      return 0;
    }
    
    const data = await res.json();
    console.log(`[CoverBot] Fetched ${data?.length || 0} comics with placeholder covers`);
    
    if (!data || data.length === 0) {
      console.log('[CoverBot] No more placeholders to replace!');
      return 0;
    }
    
    const comics: ComicToProcess[] = data.map((row: any) => ({
      id: row.id,
      series: row.series || '',
      issueNumber: row.issue_number || '',
      publisher: row.publisher || '',
      title: row.title,
      variantType: row.variant_type,
      coverDate: row.cover_date,
      barcode: row.barcode,
    }));
    
    await Promise.all(promises);
    
    return comics.length;
  };
  
  if (continuous) {
    console.log('[CoverBot] Running in continuous mode...');
    
    while (true) {
      const processed = await runBatch();
      
      console.log(`[CoverBot] Batch stats: processed=${stats.totalProcessed}, realCovers=${stats.realCoversFound}, locg=${stats.locgHits}, openlib=${stats.openLibraryHits}, gcd=${stats.gcdHits}`);
      
      if (processed === 0) {
        console.log('[CoverBot] All done! Waiting 5 minutes before checking again...');
        await new Promise(r => setTimeout(r, 300000));
      } else {
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  } else {
    await runBatch();
  }
  
  return stats;
}

export function getCoverBotStats(): BotStats {
  return { ...stats };
}

export async function startCoverBotBackground(): Promise<void> {
  console.log('[CoverBot] Starting background cover replacement service...');
  console.log('[CoverBot] Using validated sources only - no placeholders will be kept');
  
  await new Promise(r => setTimeout(r, 10000));
  
  runCoverBot({
    batchSize: 20,
    concurrency: 2,
    prioritizeKeys: true,
    continuous: true,
  }).catch(err => {
    console.error('[CoverBot] Fatal error:', err);
  });
}
