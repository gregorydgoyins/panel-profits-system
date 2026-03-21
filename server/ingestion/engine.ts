import { CoverSource, CoverCandidate, IngestionResult } from './types.js';
import { downloadImage, uploadToStorage, persistCoverRecord, persistPricingBatch } from './supabaseUploader.js';
import { quickSizeCheck, verifyComicCover } from './coverVerifier.js';
import { recordSuccess, recordFailure, logIngestion } from './sourceHealth.js';
import { getActiveSources, selectSourcesForCycle } from './sourceRegistry.js';
import { correctMetadata } from './errorCorrection.js';
import { validatePricing } from './priceVerification.js';

const BATCH_SIZE = 60;
const SOURCES_PER_CYCLE = 999;
const PARALLEL_SOURCES = 24;
const PARALLEL_CANDIDATES = 14;
const MAX_RETRIES = 1;
const RETRY_DELAY = 1000;

const TRUSTED_SOURCE_PREFIXES = [
  'ia-', 'internet-archive', 'open-library', 'ol-',
  'pc-', 'pricecharting', 'comic-series', 'supa-',
  'marvel-cdn', 'wc-', 'wiki-commons',
];

const JUNK_TITLE_PATTERNS = [
  /\bpc\s*mag/i,
  /\bsports?\s+illustrated/i,
  /\bcalendar\b/i,
  /\btech[\s-]?rental/i,
  /\bmaclean/i,
  /\bwriter['']?s?\s+market/i,
  /\bmagazine\b.*\b(vol|january|february|march|april|may|june|july|august|september|october|november|december|\d{4}-\d{2})\b/i,
  /\blog\s*in\s+magazine/i,
  /\bcomptiq\b/i,
  /電撃|ログイン|ファミコン|ファミリー/,
  /\bfamily\s+computer\s+magazine/i,
  /\bgekkan\s+pc\b/i,
  /\bpc\s+engine\b/i,
  /\bauthorship\s+contract/i,
  /\bcontract\s+by\b/i,
  /\b(byte|infoworld|macworld|newsweek|time|life|people|rolling\s+stone|playboy|cosmopolitan|vogue|esquire|fortune|forbes|barron|wall\s+street|national\s+geographic|scientific\s+american|popular\s+(mechanics|science)|reader.*digest|tv\s+guide|good\s+housekeeping|better\s+homes)\b/i,
  /Весёлые\s+картинки/,
  /\btechnical\s+(manual|report|bulletin|journal)/i,
  /\bannual\s+report\b/i,
  /\bcatalog(ue)?\b/i,
  /\bnewsletter\b/i,
  /\bproceedings?\b/i,
  /\bhandbook\b/i,
  /\btextbook\b/i,
  /\bthesis\b/i,
  /\bdissertation\b/i,
  /\bLOGiN\b/,
  /\bMSX\s+magazine/i,
];

const seenImageUrls = new Set<string>();
const MAX_SEEN_URLS = 200_000;
let totalJunkFiltered = 0;
let totalDeduped = 0;

let totalCoversIngested = 0;
let totalPricesIngested = 0;
let totalErrors = 0;
let totalRetries = 0;
let totalSourcesRotated = 0;
let totalMetadataFixed = 0;
let totalPricesRejected = 0;
let cycleCount = 0;
let lastCycleDurationMs = 0;
let lastCycleCovers = 0;
const cycleTimes: number[] = [];

function isTrustedSource(sourceId: string): boolean {
  return TRUSTED_SOURCE_PREFIXES.some(p => sourceId.startsWith(p));
}

function isJunkTitle(title: string): boolean {
  return JUNK_TITLE_PATTERNS.some(p => p.test(title));
}

function markSeen(url: string): void {
  seenImageUrls.add(url);
  if (seenImageUrls.size > MAX_SEEN_URLS) {
    const iter = seenImageUrls.values();
    for (let i = 0; i < 50_000; i++) {
      const v = iter.next();
      if (v.done) break;
      seenImageUrls.delete(v.value);
    }
  }
}

export async function runIngestionCycle(): Promise<IngestionResult[]> {
  cycleCount++;
  const cycleStart = Date.now();
  const results: IngestionResult[] = [];
  const activeSources = await getActiveSources();

  if (activeSources.length === 0) {
    console.warn('[ENGINE] No active sources available');
    return results;
  }

  const selected = selectSourcesForCycle(activeSources, SOURCES_PER_CYCLE);
  totalSourcesRotated += selected.length;

  console.log(`[ENGINE] Cycle #${cycleCount} — ${selected.length}/${activeSources.length} sources selected (${PARALLEL_SOURCES} parallel)`);

  for (let i = 0; i < selected.length; i += PARALLEL_SOURCES) {
    const batch = selected.slice(i, i + PARALLEL_SOURCES);
    const batchResults = await Promise.allSettled(
      batch.map(source => processSource(source))
    );

    for (const r of batchResults) {
      if (r.status === 'fulfilled') {
        results.push(r.value);
      }
    }
  }

  const cycleDuration = Date.now() - cycleStart;
  lastCycleDurationMs = cycleDuration;
  lastCycleCovers = results.reduce((sum, r) => sum + r.coversAdded, 0);
  cycleTimes.push(cycleDuration);
  if (cycleTimes.length > 20) cycleTimes.shift();

  return results;
}

async function processSource(source: CoverSource): Promise<IngestionResult> {
  const startTime = Date.now();
  let coversAdded = 0;
  let pricesUpdated = 0;
  let errors = 0;

  try {
    const rawCandidates = await source.discover(BATCH_SIZE, 0);

    const candidates = rawCandidates.filter(c => {
      if (isJunkTitle(c.title)) {
        totalJunkFiltered++;
        return false;
      }

      if (seenImageUrls.has(c.imageUrl)) {
        totalDeduped++;
        return false;
      }

      return true;
    });

    if (candidates.length > 0) {
      console.log(`[ENGINE] ${source.getName()}: ${candidates.length} candidates${rawCandidates.length !== candidates.length ? ` (filtered ${rawCandidates.length - candidates.length} junk/dupes)` : ''}`);
    }

    for (let i = 0; i < candidates.length; i += PARALLEL_CANDIDATES) {
      const chunk = candidates.slice(i, i + PARALLEL_CANDIDATES);
      const chunkResults = await Promise.allSettled(
        chunk.map(c => processCandidateWithRetry(c, source.definition.id))
      );

      for (const r of chunkResults) {
        if (r.status === 'fulfilled' && r.value.success) {
          coversAdded += r.value.coversAdded;
          pricesUpdated += r.value.pricesAdded;
          totalCoversIngested += r.value.coversAdded;
          totalPricesIngested += r.value.pricesAdded;
        } else if (r.status === 'rejected') {
          errors++;
          totalErrors++;
        }
      }
    }

    const duration = Date.now() - startTime;
    await recordSuccess(source.definition.id, duration);

    if (coversAdded > 0 || errors > 0) {
      await logIngestion(
        source.definition.id, 'cycle',
        coversAdded > 0 ? 'success' : 'no-new',
        { candidates: candidates.length, cycle: cycleCount },
        coversAdded, pricesUpdated, errors, duration
      );
    }

    return {
      sourceId: source.definition.id,
      coversAdded, pricesUpdated, errors,
      durationMs: duration,
      details: { candidates: candidates.length },
    };
  } catch (err: any) {
    const duration = Date.now() - startTime;
    await recordFailure(source.definition.id, err.message);

    return {
      sourceId: source.definition.id,
      coversAdded: 0, pricesUpdated: 0, errors: 1,
      durationMs: duration,
      details: { error: err.message },
    };
  }
}

async function processCandidateWithRetry(
  candidate: CoverCandidate,
  sourceId: string
): Promise<{ success: boolean; coversAdded: number; pricesAdded: number }> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const result = await processCandidate(candidate, sourceId);
    if (result.success || result.permanent) {
      return result;
    }
    if (attempt < MAX_RETRIES) {
      totalRetries++;
      await sleep(RETRY_DELAY);
    }
  }
  return { success: false, coversAdded: 0, pricesAdded: 0 };
}

async function processCandidate(
  candidate: CoverCandidate,
  sourceId: string
): Promise<{ success: boolean; coversAdded: number; pricesAdded: number; permanent?: boolean }> {
  const { corrected, fixes } = correctMetadata(candidate);
  if (fixes > 0) totalMetadataFixed += fixes;

  const imageBuffer = await downloadImage(corrected.imageUrl);
  if (!imageBuffer) {
    markSeen(corrected.imageUrl);
    return { success: false, coversAdded: 0, pricesAdded: 0, permanent: true };
  }

  const validFormat = await quickSizeCheck(imageBuffer);
  if (!validFormat) {
    markSeen(corrected.imageUrl);
    return { success: false, coversAdded: 0, pricesAdded: 0, permanent: true };
  }

  const trusted = isTrustedSource(sourceId);
  if (trusted) {
    if (imageBuffer.length < 1500) {
      markSeen(corrected.imageUrl);
      return { success: false, coversAdded: 0, pricesAdded: 0, permanent: true };
    }
  } else {
    const verification = await verifyComicCover(
      imageBuffer, corrected.title, corrected.issueNumber
    );
    if (!verification.isRealCover) {
      markSeen(corrected.imageUrl);
      return { success: false, coversAdded: 0, pricesAdded: 0, permanent: true };
    }
  }

  const upload = await uploadToStorage(corrected, imageBuffer);
  if (!upload) {
    return { success: false, coversAdded: 0, pricesAdded: 0, permanent: true };
  }

  const coverId = await persistCoverRecord(corrected, upload);
  if (!coverId) {
    return { success: false, coversAdded: 0, pricesAdded: 0, permanent: false };
  }

  markSeen(corrected.imageUrl);

  let pricesAdded = 0;
  if (corrected.pricingData && corrected.pricingData.length > 0) {
    const { valid, rejected } = validatePricing(corrected.pricingData, corrected.title, corrected.year);
    totalPricesRejected += rejected;
    if (valid.length > 0) {
      pricesAdded = await persistPricingBatch(coverId, valid);
    }
  }

  return { success: true, coversAdded: 1, pricesAdded };
}

export function getStats(): {
  totalCovers: number;
  totalPrices: number;
  totalErrors: number;
  totalRetries: number;
  totalSourcesRotated: number;
  totalMetadataFixed: number;
  totalPricesRejected: number;
  totalJunkFiltered: number;
  totalDeduped: number;
  cycleCount: number;
  lastCycleDurationMs: number;
  lastCycleCovers: number;
  avgCycleDurationMs: number;
  coversPerMinute: number;
} {
  const avgCycle = cycleTimes.length > 0
    ? cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length
    : 0;
  const coversPerMinute = avgCycle > 0 && cycleCount > 0
    ? (totalCoversIngested / cycleCount) / (avgCycle / 60000)
    : 0;

  return {
    totalCovers: totalCoversIngested,
    totalPrices: totalPricesIngested,
    totalErrors,
    totalRetries,
    totalSourcesRotated,
    totalMetadataFixed,
    totalPricesRejected,
    totalJunkFiltered,
    totalDeduped,
    cycleCount,
    lastCycleDurationMs,
    lastCycleCovers,
    avgCycleDurationMs: Math.round(avgCycle),
    coversPerMinute: Math.round(coversPerMinute * 10) / 10,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
