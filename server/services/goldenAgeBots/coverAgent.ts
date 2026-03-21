import pLimit from 'p-limit';
import pRetry from 'p-retry';
import * as cheerio from 'cheerio';
// NEON DISABLED

const sql = dbPool;

interface CoverResult {
  coverUrl: string;
  source: CoverSource;
  validated: boolean;
  fileSize?: number;
}

type CoverSource = 'archive' | 'gcd' | 'locg' | 'dcm' | 'comicbookplus' | 'heritage' | 'loc' | 'mycomicshop';

interface SourceConfig {
  name: CoverSource;
  concurrency: number;
  enabled: boolean;
  circuitBreakerThreshold: number;
  consecutiveFailures: number;
  circuitOpen: boolean;
  circuitOpenUntil: number;
  totalHits: number;
  totalMisses: number;
}

interface ComicToFetch {
  id: number;
  publisher: string;
  series: string;
  issue_number: string;
  year?: number;
}

interface AgentStats {
  totalProcessed: number;
  coversFound: number;
  coversMissing: number;
  bySource: Record<CoverSource, number>;
  errors: number;
  startTime: number;
  lastUpdate: number;
  isRunning: boolean;
  currentBatch: number;
  totalBatches: number;
  estimatedTimeRemaining: string;
}

const sourceConfigs: Record<CoverSource, SourceConfig> = {
  archive: { name: 'archive', concurrency: 10, enabled: true, circuitBreakerThreshold: 20, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  gcd: { name: 'gcd', concurrency: 3, enabled: true, circuitBreakerThreshold: 15, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  locg: { name: 'locg', concurrency: 4, enabled: true, circuitBreakerThreshold: 15, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  dcm: { name: 'dcm', concurrency: 5, enabled: true, circuitBreakerThreshold: 20, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  comicbookplus: { name: 'comicbookplus', concurrency: 4, enabled: true, circuitBreakerThreshold: 20, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  heritage: { name: 'heritage', concurrency: 2, enabled: true, circuitBreakerThreshold: 10, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  loc: { name: 'loc', concurrency: 3, enabled: true, circuitBreakerThreshold: 15, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  mycomicshop: { name: 'mycomicshop', concurrency: 2, enabled: true, circuitBreakerThreshold: 10, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
};

const stats: AgentStats = {
  totalProcessed: 0,
  coversFound: 0,
  coversMissing: 0,
  bySource: { archive: 0, gcd: 0, locg: 0, dcm: 0, comicbookplus: 0, heritage: 0, loc: 0, mycomicshop: 0 },
  errors: 0,
  startTime: 0,
  lastUpdate: Date.now(),
  isRunning: false,
  currentBatch: 0,
  totalBatches: 0,
  estimatedTimeRemaining: 'calculating...'
};

const negativeLookupCache = new Map<string, number>();
const NEGATIVE_CACHE_TTL = 24 * 60 * 60 * 1000;

function getCacheKey(comic: ComicToFetch): string {
  return `${comic.publisher}:${comic.series}:${comic.issue_number}`;
}

function isNegativeCached(comic: ComicToFetch): boolean {
  const key = getCacheKey(comic);
  const cached = negativeLookupCache.get(key);
  if (!cached) return false;
  if (Date.now() - cached > NEGATIVE_CACHE_TTL) {
    negativeLookupCache.delete(key);
    return false;
  }
  return true;
}

function addNegativeCache(comic: ComicToFetch): void {
  negativeLookupCache.set(getCacheKey(comic), Date.now());
}

type ResultStatus = 'hit' | 'miss' | 'error';

function isCircuitOpen(source: CoverSource): boolean {
  const config = sourceConfigs[source];
  if (!config.circuitOpen) return false;
  if (Date.now() > config.circuitOpenUntil) {
    config.circuitOpen = false;
    config.consecutiveFailures = 0;
    console.log(`🔌 Circuit CLOSED for ${source} - resuming requests`);
    return false;
  }
  return true;
}

function recordSourceResult(source: CoverSource, status: ResultStatus): void {
  const config = sourceConfigs[source];
  
  if (status === 'hit') {
    config.consecutiveFailures = 0;
    config.totalHits++;
  } else if (status === 'miss') {
    config.totalMisses++;
  } else if (status === 'error') {
    config.consecutiveFailures++;
    config.totalMisses++;
    if (config.consecutiveFailures >= config.circuitBreakerThreshold) {
      config.circuitOpen = true;
      config.circuitOpenUntil = Date.now() + 60000;
      console.log(`⚡ Circuit OPEN for ${source} - pausing for 60s after ${config.consecutiveFailures} errors`);
    }
  }
}

async function validateCoverUrl(url: string): Promise<{ valid: boolean; fileSize?: number }> {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': 'PanelProfits/1.0 GoldenAgeCoverAgent' }
    });
    if (!res.ok) return { valid: false };
    const contentType = res.headers.get('content-type') || '';
    const contentLength = res.headers.get('content-length');
    if (!contentType.startsWith('image/')) return { valid: false };
    const fileSize = contentLength ? parseInt(contentLength) : 0;
    if (fileSize < 3000) return { valid: false };
    return { valid: true, fileSize };
  } catch {
    return { valid: false };
  }
}

async function fetchInternetArchiveMetadata(identifier: string): Promise<{ date?: string; description?: string; title?: string } | null> {
  try {
    const metaUrl = `https://archive.org/metadata/${identifier}`;
    const res = await fetch(metaUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'PanelProfits/1.0' }
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      date: data?.metadata?.date || '',
      description: data?.metadata?.description || '',
      title: data?.metadata?.title || ''
    };
  } catch {
    return null;
  }
}

function issueMatchesArchiveItem(issueNum: string, title: string, identifier: string, description?: string): boolean {
  const num = parseInt(issueNum);
  if (isNaN(num)) return false;
  
  const text = `${title} ${identifier} ${description || ''}`.toLowerCase();
  
  const patterns = [
    new RegExp(`#0*${num}\\b`),
    new RegExp(`no\\.?\\s*0*${num}\\b`),
    new RegExp(`number\\s*0*${num}\\b`),
    new RegExp(`issue\\s*0*${num}\\b`),
    new RegExp(`v\\d+n0*${num}\\b`),
    new RegExp(`\\b0*${num}\\s*\\(\\d{4}\\)`),
  ];
  
  if (num < 10) {
    patterns.push(new RegExp(`[_-]0${num}[_.-]`));
    patterns.push(new RegExp(`0${num}$`));
  }
  
  for (const pattern of patterns) {
    if (pattern.test(text)) return true;
  }
  
  if (num >= 10 && text.includes(String(num))) {
    const idx = text.indexOf(String(num));
    const before = text[idx - 1] || ' ';
    const after = text[idx + String(num).length] || ' ';
    if (!/[0-9]/.test(before) && !/[0-9]/.test(after)) {
      return true;
    }
  }
  
  return false;
}

const usedArchiveIdentifiers = new Set<string>();

async function fetchInternetArchive(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('archive')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').replace(/[^\w\s]/g, '').trim();
    const issueNum = comic.issue_number.replace(/^#/, '').trim();
    const paddedIssue = issueNum.padStart(3, '0');
    
    const queries = [
      `title:"${cleanSeries}" AND title:(${issueNum} OR ${paddedIssue})`,
      `"${cleanSeries}" "${issueNum}" mediatype:texts`,
      `"${cleanSeries}" "#${issueNum}"`,
      `${cleanSeries} ${issueNum} comic`,
    ];
    
    for (const query of queries) {
      const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier,title,description&rows=15&output=json`;
      const res = await fetch(searchUrl, {
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'PanelProfits/1.0' }
      });
      if (!res.ok) continue;
      const data = await res.json();
      const docs = data?.response?.docs || [];
      
      for (const doc of docs) {
        if (!doc.identifier || !doc.title) continue;
        
        if (usedArchiveIdentifiers.has(doc.identifier)) continue;
        
        const title = doc.title.toLowerCase();
        const seriesLower = cleanSeries.toLowerCase();
        const seriesWords = seriesLower.split(/\s+/);
        const matchesSeriesWords = seriesWords.filter(w => w.length > 2).every(w => 
          title.includes(w) || doc.identifier.toLowerCase().includes(w)
        );
        
        if (!matchesSeriesWords) continue;
        
        if (!issueMatchesArchiveItem(issueNum, title, doc.identifier, doc.description)) {
          continue;
        }
        
        const coverUrl = `https://archive.org/services/img/${doc.identifier}`;
        const validation = await validateCoverUrl(coverUrl);
        if (validation.valid) {
          usedArchiveIdentifiers.add(doc.identifier);
          recordSourceResult('archive', 'hit');
          return { coverUrl, source: 'archive', validated: true, fileSize: validation.fileSize };
        }
      }
    }
    recordSourceResult('archive', 'miss');
    return null;
  } catch {
    recordSourceResult('archive', 'miss');
    return null;
  }
}

async function fetchGCD(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('gcd')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').trim();
    const issueNum = comic.issue_number.replace(/^#/, '').trim();
    
    const publisherMap: Record<string, string> = {
      'DC Comics': 'DC',
      'Timely Publications': 'Timely',
      'Fawcett Publications': 'Fawcett',
      'Quality Comics': 'Quality',
      'Fiction House': 'Fiction House',
      'Fox Feature Syndicate': 'Fox',
      'MLJ Magazines': 'MLJ',
      'Harvey Publications': 'Harvey',
    };
    const mappedPublisher = publisherMap[comic.publisher] || comic.publisher;
    
    const apiUrl = `https://www.comiccover.org/api/default.php?action=search&query=${encodeURIComponent(cleanSeries + ' ' + issueNum)}&publisher=${encodeURIComponent(mappedPublisher)}`;
    try {
      const apiRes = await fetch(apiUrl, {
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'PanelProfits/1.0' }
      });
      if (apiRes.ok) {
        const apiData = await apiRes.json();
        if (apiData?.results?.length > 0) {
          for (const result of apiData.results) {
            if (result.cover_url) {
              const validation = await validateCoverUrl(result.cover_url);
              if (validation.valid) {
                recordSourceResult('gcd', 'hit');
                return { coverUrl: result.cover_url, source: 'gcd', validated: true, fileSize: validation.fileSize };
              }
            }
            if (result.gcd_id) {
              const dir = String(result.gcd_id).charAt(0);
              const directUrl = `https://files1.comics.org//img/gcd/covers_by_id/${dir}/w400/${result.gcd_id}.jpg`;
              const validation = await validateCoverUrl(directUrl);
              if (validation.valid) {
                recordSourceResult('gcd', 'hit');
                return { coverUrl: directUrl, source: 'gcd', validated: true, fileSize: validation.fileSize };
              }
            }
          }
        }
      }
    } catch {}
    
    const searchUrl = `https://www.comics.org/searchNew/?q=${encodeURIComponent(mappedPublisher + ' ' + cleanSeries + ' ' + issueNum)}&search_object=issue`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(15000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    if (!res.ok) { recordSourceResult('gcd', 'miss'); return null; }
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const issueLinks = $('a[href*="/issue/"]').toArray();
    for (const link of issueLinks.slice(0, 5)) {
      const href = $(link).attr('href');
      if (!href) continue;
      
      const idMatch = href.match(/\/issue\/(\d+)/);
      if (idMatch) {
        const gcdId = idMatch[1];
        const dir = gcdId.charAt(0);
        const directUrl = `https://files1.comics.org//img/gcd/covers_by_id/${dir}/w400/${gcdId}.jpg`;
        const validation = await validateCoverUrl(directUrl);
        if (validation.valid) {
          recordSourceResult('gcd', 'hit');
          return { coverUrl: directUrl, source: 'gcd', validated: true, fileSize: validation.fileSize };
        }
      }
    }
    
    const coverMatches = $('img[src*="/covers/"], img[src*="covers_by_id"]').toArray();
    for (const img of coverMatches) {
      const src = $(img).attr('src');
      if (!src) continue;
      
      const coverUrl = src.startsWith('//') ? `https:${src}` :
                       src.startsWith('/') ? `https://www.comics.org${src}` : src;
      
      const highResUrl = coverUrl.replace('/w100/', '/w400/').replace('/w200/', '/w400/');
      const validation = await validateCoverUrl(highResUrl);
      if (validation.valid) {
        recordSourceResult('gcd', 'hit');
        return { coverUrl: highResUrl, source: 'gcd', validated: true, fileSize: validation.fileSize };
      }
    }
    
    recordSourceResult('gcd', 'miss');
    return null;
  } catch {
    recordSourceResult('gcd', 'miss');
    return null;
  }
}

async function fetchLOCG(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('locg')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').trim();
    const searchQuery = `${cleanSeries} ${comic.issue_number}`;
    const searchUrl = `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(searchQuery)}`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept': 'text/html' }
    });
    if (!res.ok) { recordSourceResult('locg', 'miss'); return null; }
    const html = await res.text();
    const $ = cheerio.load(html);
    const coverMatch = $('img.cover').first().attr('src');
    if (coverMatch && !coverMatch.includes('placeholder')) {
      const coverUrl = coverMatch.startsWith('//') ? `https:${coverMatch}` : coverMatch;
      const validation = await validateCoverUrl(coverUrl);
      if (validation.valid) {
        recordSourceResult('locg', 'hit');
        return { coverUrl, source: 'locg', validated: true, fileSize: validation.fileSize };
      }
    }
    recordSourceResult('locg', 'miss');
    return null;
  } catch {
    recordSourceResult('locg', 'miss');
    return null;
  }
}

async function fetchDigitalComicMuseum(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('dcm')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').trim();
    const issueNum = comic.issue_number.replace(/^#/, '').trim();
    
    const searchUrl = `https://digitalcomicmuseum.com/index.php?dlid=search&search_text=${encodeURIComponent(cleanSeries + ' ' + issueNum)}`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(15000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    if (!res.ok) { recordSourceResult('dcm', 'miss'); return null; }
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const downloadLinks = $('a[href*="dlid="]').toArray();
    for (const link of downloadLinks.slice(0, 5)) {
      const href = $(link).attr('href');
      if (!href) continue;
      
      const dlMatch = href.match(/dlid=(\d+)/);
      if (dlMatch) {
        const dlId = dlMatch[1];
        const coverUrl = `https://digitalcomicmuseum.com/preview/index.php?did=${dlId}&page=0`;
        const directCover = `https://digitalcomicmuseum.com/images/covers/${dlId}.jpg`;
        
        const validation = await validateCoverUrl(directCover);
        if (validation.valid) {
          recordSourceResult('dcm', 'hit');
          return { coverUrl: directCover, source: 'dcm', validated: true, fileSize: validation.fileSize };
        }
      }
    }
    
    const coverMatches = $('img[src*="cover"], img[src*="preview"], img[src*="thumb"]').toArray();
    for (const img of coverMatches) {
      const src = $(img).attr('src');
      if (!src || src.includes('placeholder') || src.includes('spacer')) continue;
      
      const coverUrl = src.startsWith('http') ? src : `https://digitalcomicmuseum.com${src.startsWith('/') ? '' : '/'}${src}`;
      const validation = await validateCoverUrl(coverUrl);
      if (validation.valid) {
        recordSourceResult('dcm', 'hit');
        return { coverUrl, source: 'dcm', validated: true, fileSize: validation.fileSize };
      }
    }
    
    recordSourceResult('dcm', 'miss');
    return null;
  } catch {
    recordSourceResult('dcm', 'miss');
    return null;
  }
}

async function fetchComicBookPlus(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('comicbookplus')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').trim();
    const issueNum = comic.issue_number.replace(/^#/, '').trim();
    
    const searchUrl = `https://comicbookplus.com/?cbplus=${encodeURIComponent(cleanSeries + ' ' + issueNum)}`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(15000),
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    if (!res.ok) { recordSourceResult('comicbookplus', 'miss'); return null; }
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const itemLinks = $('a[href*="cid="]').toArray();
    for (const link of itemLinks.slice(0, 5)) {
      const href = $(link).attr('href');
      if (!href) continue;
      
      const cidMatch = href.match(/cid=(\d+)/);
      if (cidMatch) {
        const cid = cidMatch[1];
        const directCover = `https://comicbookplus.com/comics/covers/${cid}.jpg`;
        const altCover = `https://comicbookplus.com/images/comics/${cid}/cover.jpg`;
        
        for (const coverUrl of [directCover, altCover]) {
          const validation = await validateCoverUrl(coverUrl);
          if (validation.valid) {
            recordSourceResult('comicbookplus', 'hit');
            return { coverUrl, source: 'comicbookplus', validated: true, fileSize: validation.fileSize };
          }
        }
      }
    }
    
    const coverMatches = $('img[src*="cover"], img[src*="thumb"], img[class*="cover"]').toArray();
    for (const img of coverMatches) {
      const src = $(img).attr('src');
      if (!src || src.includes('spacer') || src.includes('blank')) continue;
      
      const coverUrl = src.startsWith('http') ? src : `https://comicbookplus.com${src.startsWith('/') ? '' : '/'}${src}`;
      const validation = await validateCoverUrl(coverUrl);
      if (validation.valid) {
        recordSourceResult('comicbookplus', 'hit');
        return { coverUrl, source: 'comicbookplus', validated: true, fileSize: validation.fileSize };
      }
    }
    
    recordSourceResult('comicbookplus', 'miss');
    return null;
  } catch {
    recordSourceResult('comicbookplus', 'miss');
    return null;
  }
}

async function fetchHeritageAuctions(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('heritage')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').trim();
    const searchUrl = `https://comics.ha.com/c/search-results.zx?N=790+231&Ntt=${encodeURIComponent(cleanSeries + ' ' + comic.issue_number)}`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    if (!res.ok) { recordSourceResult('heritage', 'miss'); return null; }
    const html = await res.text();
    const $ = cheerio.load(html);
    const coverMatch = $('img.thumb, img[src*="lot"]').first().attr('src');
    if (coverMatch) {
      const coverUrl = coverMatch.startsWith('http') ? coverMatch : `https://comics.ha.com${coverMatch}`;
      const validation = await validateCoverUrl(coverUrl);
      if (validation.valid) {
        recordSourceResult('heritage', 'hit');
        return { coverUrl, source: 'heritage', validated: true, fileSize: validation.fileSize };
      }
    }
    recordSourceResult('heritage', 'miss');
    return null;
  } catch {
    recordSourceResult('heritage', 'miss');
    return null;
  }
}

async function fetchMyComicShop(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isCircuitOpen('mycomicshop')) return null;
  try {
    const cleanSeries = comic.series.replace(/\s*\(\d{4}\)$/, '').trim();
    const searchUrl = `https://www.mycomicshop.com/search?TID=0&q=${encodeURIComponent(cleanSeries + ' ' + comic.issue_number)}`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    if (!res.ok) { recordSourceResult('mycomicshop', 'miss'); return null; }
    const html = await res.text();
    const $ = cheerio.load(html);
    const coverMatch = $('img.cover, img[src*="cover"]').first().attr('src');
    if (coverMatch) {
      const coverUrl = coverMatch.startsWith('http') ? coverMatch : `https://www.mycomicshop.com${coverMatch}`;
      const validation = await validateCoverUrl(coverUrl);
      if (validation.valid) {
        recordSourceResult('mycomicshop', 'hit');
        return { coverUrl, source: 'mycomicshop', validated: true, fileSize: validation.fileSize };
      }
    }
    recordSourceResult('mycomicshop', 'miss');
    return null;
  } catch {
    recordSourceResult('mycomicshop', 'miss');
    return null;
  }
}

const sourceFetchers: Array<{ source: CoverSource; fetch: (comic: ComicToFetch) => Promise<CoverResult | null> }> = [
  { source: 'archive', fetch: fetchInternetArchive },
  { source: 'gcd', fetch: fetchGCD },
  { source: 'locg', fetch: fetchLOCG },
  { source: 'dcm', fetch: fetchDigitalComicMuseum },
  { source: 'comicbookplus', fetch: fetchComicBookPlus },
  { source: 'heritage', fetch: fetchHeritageAuctions },
  { source: 'mycomicshop', fetch: fetchMyComicShop },
];

async function fetchCoverForComic(comic: ComicToFetch): Promise<CoverResult | null> {
  if (isNegativeCached(comic)) {
    return null;
  }
  for (const { source, fetch } of sourceFetchers) {
    if (!sourceConfigs[source].enabled) continue;
    if (isCircuitOpen(source)) continue;
    try {
      const result = await pRetry(() => fetch(comic), {
        retries: 2,
        minTimeout: 1000,
        maxTimeout: 5000,
        factor: 2,
        randomize: true,
        onFailedAttempt: () => {}
      });
      if (result) {
        stats.bySource[source]++;
        return result;
      }
    } catch {
      continue;
    }
  }
  addNegativeCache(comic);
  return null;
}

async function updateCoverUrl(comicId: number, coverUrl: string, source: string): Promise<void> {
  await sql`
    UPDATE golden_age_comics 
    SET cover_url = ${coverUrl},
        cover_source = ${source},
        updated_at = NOW()
    WHERE id = ${comicId}
  `;
}

async function getComicsNeedingCovers(limit: number): Promise<ComicToFetch[]> {
  const results = await sql`
    SELECT id, publisher, series, issue_number, cover_year
    FROM golden_age_comics
    WHERE status = 'certified'
      AND (cover_url IS NULL OR cover_url = '')
    ORDER BY 
      CASE 
        WHEN publisher IN ('DC Comics', 'Timely Publications', 'Fawcett Publications') THEN 1
        WHEN publisher IN ('Quality Comics', 'Fiction House', 'Fox Feature Syndicate') THEN 2
        ELSE 3
      END,
      cover_year ASC,
      series ASC,
      NULLIF(regexp_replace(issue_number, '[^0-9]', '', 'g'), '')::int ASC NULLS LAST
    LIMIT ${limit}
  `;
  return results.map((r: any) => ({
    id: r.id,
    publisher: r.publisher,
    series: r.series,
    issue_number: r.issue_number,
    year: r.cover_year
  }));
}

export async function runCoverAgent(options: { batchSize?: number; maxComics?: number } = {}): Promise<void> {
  const { batchSize = 500, maxComics = 250000 } = options;
  
  if (stats.isRunning) {
    console.log('⚠️ Cover agent already running');
    return;
  }
  
  stats.isRunning = true;
  stats.startTime = Date.now();
  stats.totalProcessed = 0;
  stats.coversFound = 0;
  stats.coversMissing = 0;
  stats.errors = 0;
  Object.keys(stats.bySource).forEach(k => stats.bySource[k as CoverSource] = 0);
  
  console.log('🚀 GOLDEN AGE COVER AGENT STARTING');
  console.log(`   Batch size: ${batchSize}`);
  console.log(`   Max comics: ${maxComics}`);
  console.log(`   Sources: ${sourceFetchers.map(s => s.source).join(', ')}`);
  
  const limit = pLimit(20);
  let processed = 0;
  let batchNumber = 0;
  
  try {
    while (processed < maxComics) {
      const comics = await getComicsNeedingCovers(batchSize);
      if (comics.length === 0) {
        console.log('✅ No more comics needing covers');
        break;
      }
      
      batchNumber++;
      stats.currentBatch = batchNumber;
      stats.totalBatches = Math.ceil(maxComics / batchSize);
      
      console.log(`\n📦 BATCH ${batchNumber}: Processing ${comics.length} comics`);
      
      const batchStart = Date.now();
      
      const results = await Promise.all(
        comics.map(comic => limit(async () => {
          try {
            const result = await fetchCoverForComic(comic);
            stats.totalProcessed++;
            
            if (result) {
              await updateCoverUrl(comic.id, result.coverUrl, result.source);
              stats.coversFound++;
              return { success: true, source: result.source };
            } else {
              stats.coversMissing++;
              return { success: false, source: null };
            }
          } catch (err) {
            stats.errors++;
            return { success: false, source: null, error: true };
          }
        }))
      );
      
      const batchTime = (Date.now() - batchStart) / 1000;
      const successCount = results.filter(r => r.success).length;
      const rate = comics.length / batchTime;
      
      const remaining = maxComics - processed - comics.length;
      const etaSeconds = remaining / rate;
      const etaMinutes = Math.floor(etaSeconds / 60);
      const etaHours = Math.floor(etaMinutes / 60);
      stats.estimatedTimeRemaining = etaHours > 0 
        ? `${etaHours}h ${etaMinutes % 60}m` 
        : `${etaMinutes}m`;
      
      console.log(`   ✅ Found: ${successCount}/${comics.length} covers (${(successCount/comics.length*100).toFixed(1)}%)`);
      console.log(`   ⏱️ Time: ${batchTime.toFixed(1)}s (${rate.toFixed(1)} comics/sec)`);
      console.log(`   📊 By source: ${Object.entries(stats.bySource).filter(([,v]) => v > 0).map(([k,v]) => `${k}:${v}`).join(', ')}`);
      console.log(`   🎯 Total progress: ${stats.totalProcessed}/${maxComics} | ETA: ${stats.estimatedTimeRemaining}`);
      
      processed += comics.length;
      stats.lastUpdate = Date.now();
      
      await new Promise(r => setTimeout(r, 500));
    }
  } catch (err) {
    console.error('❌ Cover agent error:', err);
  } finally {
    stats.isRunning = false;
    const totalTime = (Date.now() - stats.startTime) / 1000 / 60;
    console.log('\n🏁 COVER AGENT COMPLETE');
    console.log(`   Total processed: ${stats.totalProcessed}`);
    console.log(`   Covers found: ${stats.coversFound} (${(stats.coversFound/stats.totalProcessed*100).toFixed(1)}%)`);
    console.log(`   Time: ${totalTime.toFixed(1)} minutes`);
    console.log(`   By source: ${JSON.stringify(stats.bySource)}`);
  }
}

export function getCoverAgentStats(): AgentStats & { sourceHealth: Record<CoverSource, { enabled: boolean; circuitOpen: boolean; hits: number; misses: number }> } {
  const sourceHealth: Record<CoverSource, { enabled: boolean; circuitOpen: boolean; hits: number; misses: number }> = {} as any;
  for (const [name, config] of Object.entries(sourceConfigs)) {
    sourceHealth[name as CoverSource] = {
      enabled: config.enabled,
      circuitOpen: config.circuitOpen,
      hits: config.totalHits,
      misses: config.totalMisses
    };
  }
  return { ...stats, sourceHealth };
}

export function stopCoverAgent(): void {
  stats.isRunning = false;
  console.log('🛑 Cover agent stop requested');
}

export function resetCircuitBreakers(): void {
  for (const config of Object.values(sourceConfigs)) {
    config.circuitOpen = false;
    config.consecutiveFailures = 0;
    config.circuitOpenUntil = 0;
  }
  console.log('🔄 All circuit breakers reset');
}

export const coverAgent = {
  run: runCoverAgent,
  getStats: getCoverAgentStats,
  stop: stopCoverAgent,
  resetCircuits: resetCircuitBreakers
};
