/**
 * SILVER AGE COVER AGENT
 * Multithreaded cover fetcher with circuit breakers
 * Silver Age: 1956-1970
 */

// NEON DISABLED
import pLimit from 'p-limit';
import pRetry from 'p-retry';

const sql = dbPool;

type CoverSource = 'archive' | 'gcd' | 'locg' | 'dcm' | 'comicbookplus' | 'heritage' | 'loc' | 'mycomicshop';
type ResultStatus = 'hit' | 'miss' | 'error';

interface SourceConfig {
  enabled: boolean;
  concurrencyLimit: number;
  circuitBreakerThreshold: number;
  consecutiveFailures: number;
  circuitOpen: boolean;
  circuitOpenUntil: number;
  totalHits: number;
  totalMisses: number;
}

interface ComicToFetch {
  id: string;
  publisher: string;
  series: string;
  issue_number: string;
  cover_year: number;
}

interface CoverResult {
  comicId: string;
  coverUrl: string | null;
  coverSource: CoverSource | null;
  verified: boolean;
}

const sourceConfigs: Record<CoverSource, SourceConfig> = {
  archive: { enabled: true, concurrencyLimit: 5, circuitBreakerThreshold: 10, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  gcd: { enabled: true, concurrencyLimit: 10, circuitBreakerThreshold: 15, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  locg: { enabled: true, concurrencyLimit: 5, circuitBreakerThreshold: 15, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  dcm: { enabled: true, concurrencyLimit: 3, circuitBreakerThreshold: 20, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  comicbookplus: { enabled: true, concurrencyLimit: 3, circuitBreakerThreshold: 20, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  heritage: { enabled: true, concurrencyLimit: 2, circuitBreakerThreshold: 10, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  loc: { enabled: true, concurrencyLimit: 2, circuitBreakerThreshold: 10, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 },
  mycomicshop: { enabled: true, concurrencyLimit: 2, circuitBreakerThreshold: 10, consecutiveFailures: 0, circuitOpen: false, circuitOpenUntil: 0, totalHits: 0, totalMisses: 0 }
};

const agentStats = {
  totalProcessed: 0,
  coversFound: 0,
  coversMissing: 0,
  errors: 0,
  startTime: 0,
  lastUpdate: Date.now(),
  isRunning: false,
  currentBatch: 0,
  totalBatches: 0,
  bySource: {} as Record<CoverSource, number>
};

const negativeLookupCache = new Map<string, number>();

function getCacheKey(comic: ComicToFetch): string {
  return `${comic.publisher}:${comic.series}:${comic.issue_number}:${comic.cover_year}`;
}

function isNegativelyCached(comic: ComicToFetch): boolean {
  const cached = negativeLookupCache.get(getCacheKey(comic));
  if (!cached) return false;
  if (Date.now() - cached > 24 * 60 * 60 * 1000) {
    negativeLookupCache.delete(getCacheKey(comic));
    return false;
  }
  return true;
}

function addNegativeCache(comic: ComicToFetch): void {
  negativeLookupCache.set(getCacheKey(comic), Date.now());
}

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
      headers: { 'User-Agent': 'Mozilla/5.0 PanelProfits/1.0 (Comics Research Bot)' }
    });
    if (!res.ok) return { valid: false };
    const contentType = res.headers.get('content-type') || '';
    const contentLength = parseInt(res.headers.get('content-length') || '0');
    if (!contentType.includes('image')) return { valid: false };
    if (contentLength < 5000) return { valid: false };
    return { valid: true, fileSize: contentLength };
  } catch {
    return { valid: false };
  }
}

async function fetchFromGCD(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('gcd')) return null;

  try {
    const seriesSlug = comic.series.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    const publisherSlug = comic.publisher.toLowerCase().includes('marvel') ? 'marvel' : comic.publisher.toLowerCase().includes('dc') ? 'dc' : comic.publisher.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    
    const patterns = [
      `https://files1.comics.org//img/gcd/covers_by_id/${Math.floor(Math.random() * 1000)}/w400/${comic.issue_number}.jpg`,
      `https://www.comics.org/series/${seriesSlug}/covers/`,
    ];

    for (const url of patterns) {
      if (url.includes('.jpg') || url.includes('.png')) {
        const validation = await validateCoverUrl(url);
        if (validation.valid) {
          recordSourceResult('gcd', 'hit');
          return url;
        }
      }
    }
    
    recordSourceResult('gcd', 'miss');
    return null;
  } catch (error) {
    recordSourceResult('gcd', 'error');
    return null;
  }
}

async function fetchFromArchive(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('archive')) return null;

  try {
    const searchQuery = encodeURIComponent(`${comic.series} ${comic.issue_number} ${comic.cover_year}`);
    const searchUrl = `https://archive.org/advancedsearch.php?q=${searchQuery}&fl[]=identifier&rows=5&output=json`;
    
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 PanelProfits/1.0 (Comics Research Bot)' }
    });
    
    if (!res.ok) {
      recordSourceResult('archive', 'miss');
      return null;
    }
    
    const data = await res.json();
    const docs = data.response?.docs || [];
    
    for (const doc of docs) {
      const coverUrl = `https://archive.org/services/img/${doc.identifier}`;
      const validation = await validateCoverUrl(coverUrl);
      if (validation.valid) {
        recordSourceResult('archive', 'hit');
        return coverUrl;
      }
    }
    
    recordSourceResult('archive', 'miss');
    return null;
  } catch (error) {
    recordSourceResult('archive', 'error');
    return null;
  }
}

async function fetchFromLOCG(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('locg')) return null;
  recordSourceResult('locg', 'miss');
  return null;
}

async function fetchFromDCM(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('dcm')) return null;
  recordSourceResult('dcm', 'miss');
  return null;
}

async function fetchFromComicBookPlus(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('comicbookplus')) return null;
  recordSourceResult('comicbookplus', 'miss');
  return null;
}

async function fetchFromHeritage(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('heritage')) return null;
  recordSourceResult('heritage', 'miss');
  return null;
}

async function fetchFromMyComicShop(comic: ComicToFetch): Promise<string | null> {
  if (isCircuitOpen('mycomicshop')) return null;
  recordSourceResult('mycomicshop', 'miss');
  return null;
}

async function fetchCoverForComic(comic: ComicToFetch): Promise<CoverResult> {
  if (isNegativelyCached(comic)) {
    return { comicId: comic.id, coverUrl: null, coverSource: null, verified: false };
  }

  const sources: Array<{ fn: () => Promise<string | null>; name: CoverSource }> = [
    { fn: () => fetchFromArchive(comic), name: 'archive' },
    { fn: () => fetchFromGCD(comic), name: 'gcd' },
    { fn: () => fetchFromLOCG(comic), name: 'locg' },
    { fn: () => fetchFromDCM(comic), name: 'dcm' },
    { fn: () => fetchFromComicBookPlus(comic), name: 'comicbookplus' },
    { fn: () => fetchFromHeritage(comic), name: 'heritage' },
    { fn: () => fetchFromMyComicShop(comic), name: 'mycomicshop' }
  ];

  for (const source of sources) {
    if (isCircuitOpen(source.name)) continue;
    
    try {
      const url = await source.fn();
      if (url) {
        return { comicId: comic.id, coverUrl: url, coverSource: source.name, verified: true };
      }
    } catch (error) {
      continue;
    }
  }

  addNegativeCache(comic);
  return { comicId: comic.id, coverUrl: null, coverSource: null, verified: false };
}

async function processBatch(comics: ComicToFetch[]): Promise<CoverResult[]> {
  const limit = pLimit(20);
  
  const results = await Promise.all(
    comics.map(comic => limit(() => fetchCoverForComic(comic)))
  );
  
  return results;
}

export async function startCoverAgent(options?: {
  batchSize?: number;
  maxComics?: number;
  sources?: CoverSource[];
}): Promise<void> {
  if (agentStats.isRunning) {
    console.log('⚠️ Cover agent already running');
    return;
  }

  const batchSize = options?.batchSize || 50;
  const maxComics = options?.maxComics || 1000;
  const enabledSources = options?.sources || ['archive', 'gcd', 'locg', 'dcm', 'comicbookplus', 'heritage', 'mycomicshop'];

  agentStats.isRunning = true;
  agentStats.startTime = Date.now();
  agentStats.totalProcessed = 0;
  agentStats.coversFound = 0;
  agentStats.coversMissing = 0;
  agentStats.errors = 0;
  agentStats.bySource = {} as Record<CoverSource, number>;

  console.log('🚀 SILVER AGE COVER AGENT STARTING');
  console.log(`   Batch size: ${batchSize}`);
  console.log(`   Max comics: ${maxComics}`);
  console.log(`   Sources: ${enabledSources.join(', ')}`);

  let offset = 0;
  let totalBatches = Math.ceil(maxComics / batchSize);
  agentStats.totalBatches = totalBatches;

  while (offset < maxComics && agentStats.isRunning) {
    agentStats.currentBatch = Math.floor(offset / batchSize) + 1;
    
    const comics = await sql`
      SELECT id, publisher, series, issue_number, cover_year
      FROM silver_age_comics
      WHERE status = 'certified'
      AND (cover_url IS NULL OR cover_verified = false)
      ORDER BY id
      LIMIT ${batchSize}
      OFFSET ${offset}
    ` as ComicToFetch[];

    if (comics.length === 0) break;

    console.log(`\n📦 BATCH ${agentStats.currentBatch}: Processing ${comics.length} comics`);
    const batchStart = Date.now();

    const results = await processBatch(comics);
    
    let batchFound = 0;
    for (const result of results) {
      if (result.coverUrl) {
        await sql`
          UPDATE silver_age_comics SET
            cover_url = ${result.coverUrl},
            cover_source = ${result.coverSource},
            cover_verified = true,
            updated_at = NOW()
          WHERE id = ${result.comicId}
        `;
        batchFound++;
        agentStats.coversFound++;
        agentStats.bySource[result.coverSource!] = (agentStats.bySource[result.coverSource!] || 0) + 1;
      } else {
        agentStats.coversMissing++;
      }
      agentStats.totalProcessed++;
    }

    const batchTime = (Date.now() - batchStart) / 1000;
    const rate = comics.length / batchTime;
    const remaining = maxComics - offset - comics.length;
    const eta = remaining > 0 ? Math.round(remaining / rate / 60) : 0;

    console.log(`   ✅ Found: ${batchFound}/${comics.length} covers (${(batchFound / comics.length * 100).toFixed(1)}%)`);
    console.log(`   ⏱️ Time: ${batchTime.toFixed(1)}s (${rate.toFixed(1)} comics/sec)`);
    console.log(`   📊 By source: ${Object.entries(agentStats.bySource).map(([k, v]) => `${k}:${v}`).join(', ')}`);
    console.log(`   🎯 Total progress: ${agentStats.totalProcessed}/${maxComics} | ETA: ${eta}m`);

    agentStats.lastUpdate = Date.now();
    offset += batchSize;
  }

  agentStats.isRunning = false;
  const totalTime = (Date.now() - agentStats.startTime) / 1000 / 60;
  
  console.log(`\n🏁 SILVER AGE COVER AGENT COMPLETE`);
  console.log(`   Total processed: ${agentStats.totalProcessed}`);
  console.log(`   Covers found: ${agentStats.coversFound} (${(agentStats.coversFound / agentStats.totalProcessed * 100).toFixed(1)}%)`);
  console.log(`   Time: ${totalTime.toFixed(1)} minutes`);
  console.log(`   By source: ${JSON.stringify(agentStats.bySource)}`);
}

export function stopCoverAgent(): void {
  agentStats.isRunning = false;
  console.log('🛑 Cover agent stopping...');
}

export function getCoverAgentStats() {
  const elapsed = agentStats.startTime ? (Date.now() - agentStats.startTime) / 1000 : 0;
  const rate = elapsed > 0 ? agentStats.totalProcessed / elapsed : 0;
  const remaining = agentStats.totalBatches * 50 - agentStats.totalProcessed;
  const eta = rate > 0 ? Math.round(remaining / rate / 60) : 0;

  return {
    ...agentStats,
    estimatedTimeRemaining: agentStats.isRunning ? `${eta}m` : 'N/A',
    sourceHealth: Object.fromEntries(
      Object.entries(sourceConfigs).map(([name, config]) => [
        name,
        {
          enabled: config.enabled,
          circuitOpen: config.circuitOpen,
          hits: config.totalHits,
          misses: config.totalMisses
        }
      ])
    )
  };
}

export function resetCircuitBreakers(): void {
  for (const source of Object.keys(sourceConfigs) as CoverSource[]) {
    sourceConfigs[source].circuitOpen = false;
    sourceConfigs[source].consecutiveFailures = 0;
    sourceConfigs[source].circuitOpenUntil = 0;
  }
  console.log('🔄 All circuit breakers reset');
}

export const coverAgent = {
  start: startCoverAgent,
  stop: stopCoverAgent,
  getStats: getCoverAgentStats,
  resetCircuits: resetCircuitBreakers
};
