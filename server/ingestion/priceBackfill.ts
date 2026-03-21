import pg from 'pg';
const { Pool } = pg;

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';

const pool = new Pool({ connectionString: SUPABASE_URL, max: 5 });

const BATCH_SIZE = 80;
const API_DELAY_MS = 1000;
const CYCLE_PAUSE_MS = 2000;
const PARALLEL_WORKERS = 4;

interface CoverRow {
  id: string;
  title: string;
  issue_number: string;
  publisher: string;
  year: number;
}

interface PriceEntry {
  grade: string;
  price: number;
  source: string;
  salesVolume?: number;
}

const GRADE_MAP: [string, string][] = [
  ['loose-price', 'RAW'],
  ['cib-price', '9.2'],
  ['new-price', '9.4'],
  ['graded-price', '9.6'],
  ['manual-only-price', '9.8'],
  ['bgs-10-price', '10.0'],
];

const VALID_GRADES = new Set([
  'RAW', '0.5', '1.0', '1.5', '1.8', '2.0', '2.5', '3.0', '3.5',
  '4.0', '4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5',
  '8.0', '8.5', '9.0', '9.2', '9.4', '9.6', '9.8', '10.0',
]);

const PRICE_FLOORS: Record<string, number> = {
  'RAW': 0.25, '0.5': 0.25, '1.0': 0.25, '1.5': 0.25, '1.8': 0.30,
  '2.0': 0.35, '2.5': 0.40, '3.0': 0.50, '3.5': 0.60, '4.0': 0.75,
  '4.5': 0.85, '5.0': 1.00, '5.5': 1.10, '6.0': 1.25, '6.5': 1.40,
  '7.0': 1.50, '7.5': 1.75, '8.0': 2.00, '8.5': 2.25, '9.0': 2.50,
  '9.2': 1.50, '9.4': 2.00, '9.6': 3.00, '9.8': 5.00, '10.0': 10.00,
};

const CANONICAL_GRADE_MULTIPLIERS: Record<string, number> = {
  '10.0': 2.2, '9.9': 1.9, '9.8': 1.6, '9.6': 1.35, '9.4': 1.15, '9.2': 1.0,
  '9.0': 0.95, '8.5': 0.90, '8.0': 0.85, '7.5': 0.80, '7.0': 0.75,
  '6.5': 0.70, '6.0': 0.65, '5.5': 0.60, '5.0': 0.55, '4.5': 0.50,
  '4.0': 0.45, '3.5': 0.40, '3.0': 0.35, '2.5': 0.30, '2.0': 0.25,
  '1.8': 0.22, '1.5': 0.20, '1.0': 0.15, '0.5': 0.10,
};

const ALL_NUMERIC_GRADES = [
  0.5, 1.0, 1.5, 1.8, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5,
  5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0, 9.2, 9.4, 9.6, 9.8, 10.0
];

const KEY_ISSUE_CURVE_STEEPNESS = 1.25;
const NON_KEY_CURVE_STEEPNESS = 0.85;

const ERA_CURVE_ADJUSTMENTS: Record<string, number> = {
  golden: 1.40,
  silver: 1.20,
  bronze: 1.05,
  copper: 0.95,
  modern: 0.85,
  postmodern: 0.75,
};

function detectEra(year: number): string {
  if (year < 1956) return 'golden';
  if (year < 1971) return 'silver';
  if (year < 1986) return 'bronze';
  if (year < 1992) return 'copper';
  if (year < 2011) return 'modern';
  return 'postmodern';
}

function isLikelyKeyIssue(title: string, issueNum: string): boolean {
  const t = title.toLowerCase();
  if (issueNum === '1') return true;
  const keyPatterns = [
    'first appearance', '1st appearance', 'origin', 'death of',
    'wedding', 'vs.', 'versus', 'annual #1',
  ];
  if (keyPatterns.some(p => t.includes(p))) return true;
  const highDemandIssues: Record<string, string[]> = {
    'action comics': ['1', '252', '1000'],
    'detective comics': ['27', '359', '880'],
    'amazing fantasy': ['15'],
    'amazing spider-man': ['1', '129', '194', '238', '252', '300', '361'],
    'x-men': ['1', '94', '266'],
    'incredible hulk': ['1', '181', '340'],
    'fantastic four': ['1', '5', '48', '52'],
    'tales of suspense': ['39', '52'],
    'journey into mystery': ['83'],
    'avengers': ['1', '4', '57'],
    'batman': ['1', '232', '251', '497'],
    'superman': ['1', '75', '233'],
    'new mutants': ['87', '98'],
    'giant-size x-men': ['1'],
    'marvel spotlight': ['5'],
    'spawn': ['1'],
    'walking dead': ['1', '100'],
    'teenage mutant ninja turtles': ['1'],
  };
  for (const [series, issues] of Object.entries(highDemandIssues)) {
    if (t.includes(series) && issues.includes(issueNum)) return true;
  }
  return false;
}

function extrapolateFullLattice(
  anchors: PriceEntry[],
  cover: CoverRow
): PriceEntry[] {
  const numericAnchors = anchors
    .filter(a => a.grade !== 'RAW')
    .map(a => ({ grade: parseFloat(a.grade), price: a.price }))
    .sort((a, b) => a.grade - b.grade);

  const rawAnchor = anchors.find(a => a.grade === 'RAW');

  if (numericAnchors.length === 0 && !rawAnchor) return [];
  if (numericAnchors.length === 0 && rawAnchor) {
    numericAnchors.push({ grade: 4.0, price: rawAnchor.price });
  }

  const bestAnchor = numericAnchors[numericAnchors.length - 1];
  const bestMult = CANONICAL_GRADE_MULTIPLIERS[bestAnchor.grade.toFixed(1)] || 1.0;
  const fmv = bestAnchor.price / bestMult;

  let calibration = 1.0;
  if (numericAnchors.length >= 2) {
    const low = numericAnchors[0];
    const high = numericAnchors[numericAnchors.length - 1];
    const expectedRatio = (CANONICAL_GRADE_MULTIPLIERS[high.grade.toFixed(1)] || 1.0) /
                          (CANONICAL_GRADE_MULTIPLIERS[low.grade.toFixed(1)] || 0.5);
    const actualRatio = high.price / Math.max(low.price, 0.01);
    if (expectedRatio > 0) {
      calibration = Math.sqrt(actualRatio / expectedRatio);
      calibration = Math.max(0.5, Math.min(2.5, calibration));
    }
  }

  const era = detectEra(cover.year || 2000);
  const eraMod = ERA_CURVE_ADJUSTMENTS[era] || 1.0;
  const isKey = isLikelyKeyIssue(cover.title, cover.issue_number || '');
  const keySteep = isKey ? KEY_ISSUE_CURVE_STEEPNESS : NON_KEY_CURVE_STEEPNESS;

  const existingGrades = new Set(anchors.map(a => a.grade));
  const extrapolated: PriceEntry[] = [];

  for (const g of ALL_NUMERIC_GRADES) {
    const gradeStr = g.toFixed(1);
    if (existingGrades.has(gradeStr)) continue;

    const baseMult = CANONICAL_GRADE_MULTIPLIERS[gradeStr] || 0.5;
    const refMult = CANONICAL_GRADE_MULTIPLIERS['9.2'] || 1.0;
    const normalizedMult = baseMult / refMult;

    const adjustedMult = Math.pow(normalizedMult, keySteep * eraMod) * calibration;
    let price = Math.round(fmv * adjustedMult * 100) / 100;

    const floor = PRICE_FLOORS[gradeStr] || 0.10;
    if (price < floor) price = floor;

    if (rawAnchor && g <= 4.0) {
      const rawBlend = rawAnchor.price * (1 + (g - 0.5) * 0.08);
      price = Math.round((price * 0.6 + rawBlend * 0.4) * 100) / 100;
    }

    if (price > bestAnchor.price * 3 && g < bestAnchor.grade) {
      price = Math.round(bestAnchor.price * 0.95 * 100) / 100;
    }

    extrapolated.push({
      grade: gradeStr,
      price,
      source: `extrapolated-${numericAnchors.length}pt-${era}-${isKey ? 'key' : 'std'}`,
    });
  }

  if (rawAnchor && !existingGrades.has('RAW')) {
    extrapolated.push({
      grade: 'RAW',
      price: rawAnchor.price,
      source: 'pricecharting-backfill',
    });
  }

  return extrapolated;
}

let totalExtrapolated = 0;

let totalPriced = 0;
let totalSkipped = 0;
let totalErrors = 0;
let totalCoversProcessed = 0;
let totalRetries = 0;
let startTime = Date.now();

const failedTitles = new Map<string, number>();
const FAIL_COOLDOWN_MS = 30 * 60 * 1000;

async function ensureBackfillTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS backfill_attempts (
      cover_id UUID PRIMARY KEY,
      attempted_at TIMESTAMPTZ DEFAULT NOW(),
      status TEXT DEFAULT 'failed',
      attempts INT DEFAULT 1
    )
  `);
}

async function fetchUnpricedCovers(limit: number): Promise<CoverRow[]> {
  const result = await pool.query(`
    SELECT c.id, c.title, c.issue_number, c.publisher, c.year
    FROM comic_cover_registry c
    LEFT JOIN cover_pricing p ON c.id = p.cover_id
    LEFT JOIN backfill_attempts ba ON c.id = ba.cover_id
    WHERE p.id IS NULL
      AND c.publisher NOT IN ('Manga', 'Public Domain')
      AND c.title IS NOT NULL
      AND c.title != ''
      AND (ba.cover_id IS NULL OR (ba.status = 'failed' AND ba.attempts < 3 AND ba.attempted_at < NOW() - INTERVAL '2 hours'))
    ORDER BY 
      CASE 
        WHEN c.publisher = 'Marvel' THEN 1
        WHEN c.publisher = 'DC Comics' THEN 2
        WHEN c.publisher = 'Image Comics' THEN 3
        WHEN c.publisher = 'Dark Horse' THEN 4
        WHEN c.publisher = 'EC Comics' THEN 5
        WHEN c.publisher = 'Valiant' THEN 6
        WHEN c.publisher = 'Archie' THEN 7
        ELSE 8
      END,
      c.year ASC
    LIMIT $1
  `, [limit]);
  return result.rows;
}

async function markBackfillAttempt(coverId: string, status: 'found' | 'failed'): Promise<void> {
  try {
    await pool.query(`
      INSERT INTO backfill_attempts (cover_id, status, attempts, attempted_at)
      VALUES ($1, $2, 1, NOW())
      ON CONFLICT (cover_id) DO UPDATE SET
        status = $2,
        attempts = backfill_attempts.attempts + 1,
        attempted_at = NOW()
    `, [coverId, status]);
  } catch {}
}

function buildSearchQueries(cover: CoverRow): string[] {
  const queries: string[] = [];
  const cleanTitle = cover.title.replace(/[^\w\s#\-']/g, '').trim();
  
  if (!cleanTitle || cleanTitle.length < 2) return queries;

  if (cover.issue_number && cover.issue_number !== '1' && cover.issue_number !== '0') {
    queries.push(`${cleanTitle} #${cover.issue_number}`);
  }

  queries.push(cleanTitle);

  const simplified = cleanTitle
    .replace(/\b(the|a|an|of|and|in|on|at|to|for|by|with|from)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (simplified !== cleanTitle && simplified.length >= 3) {
    queries.push(simplified);
  }

  const noYear = cleanTitle.replace(/\b(19|20)\d{2}\b/g, '').trim();
  if (noYear !== cleanTitle && noYear.length >= 3) {
    queries.push(noYear);
  }

  const words = cleanTitle.split(/\s+/);
  if (words.length > 3) {
    queries.push(words.slice(0, 3).join(' '));
  }

  return [...new Set(queries)];
}

async function searchPriceCharting(query: string): Promise<any[]> {
  const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&type=comic-books`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'PanelProfits-Backfill/3.0', Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) return [];
    const data = await response.json();
    return data.products || [];
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

function extractPricing(product: any): PriceEntry[] {
  const entries: PriceEntry[] = [];
  for (const [key, grade] of GRADE_MAP) {
    const val = product[key];
    if (val && val > 0) {
      const price = val / 100;
      const floor = PRICE_FLOORS[grade] || 0.10;
      if (price >= floor) {
        entries.push({
          grade,
          price: Math.round(price * 100) / 100,
          source: 'pricecharting-backfill',
          salesVolume: product['sales-volume'] ? parseInt(product['sales-volume']) : undefined,
        });
      }
    }
  }
  return entries;
}

function matchScore(product: any, cover: CoverRow): number {
  const productName = (product['product-name'] || '').toLowerCase();
  const consoleName = (product['console-name'] || '').toLowerCase();
  const coverTitle = cover.title.toLowerCase();

  let score = 0;

  if (productName.includes(coverTitle) || consoleName.includes(coverTitle)) {
    score += 50;
  } else {
    const words = coverTitle.split(/\s+/);
    const matched = words.filter(w => w.length > 2 && (productName.includes(w) || consoleName.includes(w)));
    score += (matched.length / Math.max(words.length, 1)) * 30;
  }

  if (cover.issue_number) {
    const issuePattern = new RegExp(`#${cover.issue_number}\\b`);
    if (issuePattern.test(productName)) {
      score += 30;
    }
  }

  if (cover.year > 0) {
    const yearPattern = new RegExp(`\\(${cover.year}\\)`);
    if (yearPattern.test(productName)) {
      score += 20;
    }
  }

  return score;
}

async function persistPrices(coverId: string, prices: PriceEntry[]): Promise<number> {
  if (!prices.length) return 0;

  const values: string[] = [];
  const params: any[] = [];
  let idx = 1;

  for (const p of prices) {
    values.push(`($${idx}, $${idx + 1}, $${idx + 2}, $${idx + 3}, $${idx + 4})`);
    params.push(coverId, p.grade, p.price, p.source, p.salesVolume || null);
    idx += 5;
  }

  try {
    const result = await pool.query(
      `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume)
       VALUES ${values.join(', ')}
       ON CONFLICT DO NOTHING`,
      params
    );
    return result.rowCount || 0;
  } catch (err: any) {
    let count = 0;
    for (const p of prices) {
      try {
        await pool.query(
          `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
          [coverId, p.grade, p.price, p.source, p.salesVolume || null]
        );
        count++;
      } catch { }
    }
    return count;
  }
}

async function processCoverMultiStrategy(cover: CoverRow): Promise<boolean> {
  const titleKey = `${cover.title}|${cover.publisher}`.toLowerCase();
  const lastFailed = failedTitles.get(titleKey);
  if (lastFailed && Date.now() - lastFailed < FAIL_COOLDOWN_MS) {
    totalSkipped++;
    totalCoversProcessed++;
    return false;
  }

  const queries = buildSearchQueries(cover);
  if (queries.length === 0) {
    totalSkipped++;
    totalCoversProcessed++;
    await markBackfillAttempt(cover.id, 'failed');
    return false;
  }

  for (const query of queries) {
    try {
      const products = await searchPriceCharting(query);
      
      if (products.length > 0) {
        let bestProduct = null;
        let bestScore = 0;

        for (const product of products.slice(0, 8)) {
          const score = matchScore(product, cover);
          if (score > bestScore) {
            bestScore = score;
            bestProduct = product;
          }
        }

        if (bestProduct && bestScore >= 25) {
          const prices = extractPricing(bestProduct);
          if (prices.length > 0) {
            const inserted = await persistPrices(cover.id, prices);
            totalPriced += inserted;

            if (prices.length >= 2) {
              const extrapolated = extrapolateFullLattice(prices, cover);
              if (extrapolated.length > 0) {
                const extraInserted = await persistPrices(cover.id, extrapolated);
                totalExtrapolated += extraInserted;
                totalPriced += extraInserted;
              }
            }

            totalCoversProcessed++;
            await markBackfillAttempt(cover.id, 'found');
            return true;
          }
        }
      }

      totalRetries++;
      await sleep(API_DELAY_MS);
    } catch {
      totalErrors++;
    }
  }

  failedTitles.set(titleKey, Date.now());
  if (failedTitles.size > 5000) {
    const now = Date.now();
    for (const [key, ts] of failedTitles) {
      if (now - ts > FAIL_COOLDOWN_MS) failedTitles.delete(key);
    }
  }

  totalSkipped++;
  totalCoversProcessed++;
  await markBackfillAttempt(cover.id, 'failed');
  return false;
}

async function processCoversParallel(covers: CoverRow[]): Promise<void> {
  const chunks: CoverRow[][] = [];
  for (let i = 0; i < covers.length; i += PARALLEL_WORKERS) {
    chunks.push(covers.slice(i, i + PARALLEL_WORKERS));
  }

  for (const chunk of chunks) {
    await Promise.allSettled(
      chunk.map(async (cover, idx) => {
        if (idx > 0) await sleep(API_DELAY_MS * idx * 0.3);
        return processCoverMultiStrategy(cover);
      })
    );
    await sleep(API_DELAY_MS);
  }
}

function printStatus(): void {
  const elapsed = Math.round((Date.now() - startTime) / 1000);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const rate = totalCoversProcessed > 0 ? (totalPriced / totalCoversProcessed * 100).toFixed(1) : '0';

  console.log(`\n${'='.concat('='.repeat(59))}`);
  console.log(`  PRICE BACKFILL AGENT v3.0 — PARALLEL SWARM`);
  console.log(`${'='.concat('='.repeat(59))}`);
  console.log(`  Runtime:             ${mins}m ${secs}s`);
  console.log(`  Workers:             ${PARALLEL_WORKERS} parallel`);
  console.log(`  Covers Checked:      ${totalCoversProcessed.toLocaleString()}`);
  console.log(`  Prices Added:        ${totalPriced.toLocaleString()}`);
  console.log(`  ├─ Direct (PC):      ${(totalPriced - totalExtrapolated).toLocaleString()}`);
  console.log(`  └─ Extrapolated:     ${totalExtrapolated.toLocaleString()}`);
  console.log(`  No Match/No Price:   ${totalSkipped.toLocaleString()}`);
  console.log(`  Retry Queries:       ${totalRetries.toLocaleString()}`);
  console.log(`  Errors:              ${totalErrors}`);
  console.log(`  Hit Rate:            ${rate}%`);
  console.log(`  Prices/Min:          ${elapsed > 0 ? (totalPriced / (elapsed / 60)).toFixed(1) : '0'}`);
  console.log(`  Failed Title Cache:  ${failedTitles.size}`);
  console.log(`${'='.concat('='.repeat(59))}\n`);
}

async function getRemainingCount(): Promise<number> {
  const result = await pool.query(`
    SELECT COUNT(*) as remaining
    FROM comic_cover_registry c
    LEFT JOIN cover_pricing p ON c.id = p.cover_id
    LEFT JOIN backfill_attempts ba ON c.id = ba.cover_id
    WHERE p.id IS NULL
      AND c.publisher NOT IN ('Manga', 'Public Domain')
      AND c.title IS NOT NULL AND c.title != ''
      AND (ba.cover_id IS NULL OR (ba.status = 'failed' AND ba.attempts < 3 AND ba.attempted_at < NOW() - INTERVAL '2 hours'))
  `);
  return parseInt(result.rows[0].remaining);
}

async function run(): Promise<void> {
  console.log('[BACKFILL] Price Backfill Agent v3.0 starting — Parallel Swarm Mode...');

  if (!API_TOKEN) {
    console.error('[BACKFILL] No PRICECHARTING_API_TOKEN set, exiting');
    process.exit(1);
  }

  await ensureBackfillTable();

  const remaining = await getRemainingCount();
  console.log(`[BACKFILL] ${remaining.toLocaleString()} covers eligible for pricing (excluding exhausted, Manga & Public Domain)`);

  let statusInterval = setInterval(printStatus, 60_000);
  let cycle = 0;

  try {
    while (true) {
      cycle++;
      const covers = await fetchUnpricedCovers(BATCH_SIZE);

      if (covers.length === 0) {
        console.log('[BACKFILL] All eligible covers processed! Sleeping 10 minutes before retry...');
        await sleep(600_000);
        continue;
      }

      console.log(`[BACKFILL] Cycle ${cycle}: processing ${covers.length} covers in ${PARALLEL_WORKERS}-worker swarm (${covers[0].publisher} — ${covers[0].title})`);
      await processCoversParallel(covers);
      console.log(`[BACKFILL] Cycle ${cycle} done: +${totalPriced} total prices added so far`);

      await sleep(CYCLE_PAUSE_MS);
    }
  } finally {
    clearInterval(statusInterval);
    await pool.end();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

run().catch(err => {
  console.error('[BACKFILL] Fatal error:', err);
  process.exit(1);
});
