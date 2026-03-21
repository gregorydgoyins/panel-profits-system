import pg from 'pg';
const { Pool } = pg;
import { collectGradedPricesForEquity, type EquityIdentifier } from './gradedPriceCollector.js';
import { computeP0ForEquity, getCurrentP0 } from './p0ComputationEngine.js';

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

const BATCH_SIZE = 5;
const CYCLE_DELAY_MS = 60_000;
const STALE_THRESHOLD_DAYS = 7;
const DEVIATION_THRESHOLD = 0.15;
const CUMULATIVE_REPORT_INTERVAL = 10;

interface CycleStats {
  checked: number;
  refreshed: number;
  deviations: number;
  errors: number;
  collectErrors: number;
  computeErrors: number;
}

interface CumulativeStats {
  totalCycles: number;
  totalChecked: number;
  totalRefreshed: number;
  totalDeviations: number;
  totalErrors: number;
  startTime: number;
}

let running = true;
let cumulativeStats: CumulativeStats = {
  totalCycles: 0,
  totalChecked: 0,
  totalRefreshed: 0,
  totalDeviations: 0,
  totalErrors: 0,
  startTime: Date.now(),
};

function buildEquityKey(series: string, issueNumber: string, variant?: string): string {
  const normalizedSeries = series.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const variantSuffix = variant && variant !== 'standard' ? `-${variant.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
  return `${normalizedSeries}:${issueNumber}${variantSuffix}`;
}

async function getSystemState(): Promise<{
  totalEquities: number;
  anchoredEquities: number;
  staleEquities: number;
}> {
  try {
    const totalResult = await pool.query(`
      SELECT COUNT(DISTINCT LOWER(REPLACE(c.title, ' ', '-')) || ':' || c.issue_number) as count
      FROM comic_cover_registry c
      WHERE c.title IS NOT NULL AND c.issue_number IS NOT NULL
    `);

    const anchoredResult = await pool.query(`
      SELECT COUNT(DISTINCT equity_key) as count
      FROM p0_anchors
      WHERE is_current = true
    `);

    const staleResult = await pool.query(`
      SELECT COUNT(DISTINCT equity_key) as count
      FROM p0_anchors
      WHERE is_current = true
        AND (NOW() - computed_at) > INTERVAL '${STALE_THRESHOLD_DAYS} days'
    `);

    return {
      totalEquities: parseInt(totalResult.rows[0]?.count || '0'),
      anchoredEquities: parseInt(anchoredResult.rows[0]?.count || '0'),
      staleEquities: parseInt(staleResult.rows[0]?.count || '0'),
    };
  } catch (err: any) {
    console.error(`[P0-REFRESH] Error fetching system state: ${err.message}`);
    return { totalEquities: 0, anchoredEquities: 0, staleEquities: 0 };
  }
}

async function findEquitiesNeedingRefresh(): Promise<EquityIdentifier[]> {
  try {
    // Query: Get equities with their current anchor status and freshness
    // We'll do the priority sorting in TypeScript using buildEquityKey()
    const result = await pool.query(`
      SELECT DISTINCT ON (c.title, c.issue_number)
        c.title as series,
        c.issue_number,
        c.publisher,
        c.year,
        c.variant_description as variant_key,
        COALESCE(MAX(p.price::float), 0) as max_price,
        pa.id as anchor_id,
        pa.p0_value,
        pa.computed_at
      FROM comic_cover_registry c
      LEFT JOIN cover_pricing p ON p.cover_id = c.id AND p.price > 0
      LEFT JOIN p0_anchors pa ON pa.series = c.title 
        AND pa.issue_number = c.issue_number
        AND pa.is_current = true
      WHERE c.title IS NOT NULL AND c.issue_number IS NOT NULL
      GROUP BY c.title, c.issue_number, c.publisher, c.year, c.variant_description, 
               pa.id, pa.p0_value, pa.computed_at
      ORDER BY c.title, c.issue_number, max_price DESC
    `);

    const now = Date.now();
    const staleCutoff = now - STALE_THRESHOLD_DAYS * 86400000;

    // Separate equities into no-anchor and stale
    const noAnchorEquities: (EquityIdentifier & { maxPrice: number })[] = [];
    const staleEquities: (EquityIdentifier & { maxPrice: number })[] = [];

    for (const row of result.rows) {
      const eq: EquityIdentifier & { maxPrice: number } = {
        series: row.series,
        issueNumber: row.issue_number,
        publisher: row.publisher || undefined,
        year: row.year || undefined,
        variantKey: row.variant_key || 'standard',
        maxPrice: row.max_price,
      };

      if (!row.anchor_id) {
        // No anchor exists
        noAnchorEquities.push(eq);
      } else if (row.computed_at && new Date(row.computed_at).getTime() < staleCutoff) {
        // Anchor is stale
        staleEquities.push(eq);
      }
    }

    // Sort by price descending
    noAnchorEquities.sort((a, b) => b.maxPrice - a.maxPrice);
    staleEquities.sort((a, b) => b.maxPrice - a.maxPrice);

    // Combine: no-anchors first (higher priority), then stale
    const equities: EquityIdentifier[] = [];
    const maxNoAnchor = BATCH_SIZE;
    const maxStale = BATCH_SIZE - noAnchorEquities.slice(0, maxNoAnchor).length;

    equities.push(
      ...noAnchorEquities.slice(0, maxNoAnchor).map(e => ({
        series: e.series,
        issueNumber: e.issueNumber,
        publisher: e.publisher,
        year: e.year,
        variantKey: e.variantKey,
      }))
    );

    equities.push(
      ...staleEquities.slice(0, maxStale).map(e => ({
        series: e.series,
        issueNumber: e.issueNumber,
        publisher: e.publisher,
        year: e.year,
        variantKey: e.variantKey,
      }))
    );

    return equities;
  } catch (err: any) {
    console.error(`[P0-REFRESH] Error finding equities needing refresh: ${err.message}`);
    return [];
  }
}

function computeDeviation(oldP0: number, newP0: number): number {
  if (oldP0 === 0) return 0;
  return Math.abs((newP0 - oldP0) / oldP0);
}

async function processEquity(eq: EquityIdentifier): Promise<{ refreshed: boolean; deviation: boolean; error?: string }> {
  const equityKey = buildEquityKey(eq.series, eq.issueNumber, eq.variantKey);

  try {
    // Get current P₀ if exists
    const currentP0 = await getCurrentP0(equityKey);

    // Collect graded prices
    let collectionResult;
    try {
      collectionResult = await collectGradedPricesForEquity(eq);
    } catch (err: any) {
      return { refreshed: false, deviation: false, error: `Collection failed: ${err.message}` };
    }

    // Skip if no prices were collected
    if (collectionResult.totalCollected === 0) {
      return { refreshed: false, deviation: false };
    }

    // Compute new P₀
    let computeResult;
    try {
      computeResult = await computeP0ForEquity(equityKey);
    } catch (err: any) {
      return { refreshed: false, deviation: false, error: `Computation failed: ${err.message}` };
    }

    // Check for deviation
    let hasDeviation = false;
    if (currentP0 !== null) {
      const deviation = computeDeviation(currentP0, computeResult.p0Value);
      if (deviation > DEVIATION_THRESHOLD) {
        hasDeviation = true;
        const percentChange = ((deviation * 100).toFixed(2));
        const direction = computeResult.p0Value > currentP0 ? '↑' : '↓';
        console.log(
          `[P0-DEVIATION] ${equityKey}: P₀ changed ${percentChange}% ${direction} ` +
          `(${currentP0} → ${computeResult.p0Value}) ` +
          `[${computeResult.derivationMethod}, confidence=${computeResult.confidenceLevel}]`
        );
      }
    }

    console.log(
      `[P0-REFRESH] ✓ ${equityKey} → P₀=$${computeResult.p0Value} ` +
      `(collected=${collectionResult.totalCollected}, confidence=${computeResult.confidenceLevel})`
    );

    return { refreshed: true, deviation: hasDeviation };
  } catch (err: any) {
    return { refreshed: false, deviation: false, error: `Unexpected error: ${err.message}` };
  }
}

async function runCycle(): Promise<CycleStats> {
  const stats: CycleStats = {
    checked: 0,
    refreshed: 0,
    deviations: 0,
    errors: 0,
    collectErrors: 0,
    computeErrors: 0,
  };

  const equities = await findEquitiesNeedingRefresh();
  stats.checked = equities.length;

  if (equities.length === 0) {
    console.log('[P0-REFRESH] No equities needing refresh this cycle');
    return stats;
  }

  console.log(`[P0-REFRESH] Processing ${equities.length} equities this cycle`);

  for (const eq of equities) {
    const result = await processEquity(eq);

    if (result.error) {
      stats.errors++;
      if (result.error.includes('Collection')) {
        stats.collectErrors++;
      } else if (result.error.includes('Computation')) {
        stats.computeErrors++;
      }
      console.error(`[P0-REFRESH] Error for ${buildEquityKey(eq.series, eq.issueNumber, eq.variantKey)}: ${result.error}`);
    } else {
      if (result.refreshed) {
        stats.refreshed++;
      }
      if (result.deviation) {
        stats.deviations++;
      }
    }
  }

  return stats;
}

function logCycleStats(cycle: number, stats: CycleStats): void {
  console.log(
    `[P0-REFRESH] Cycle ${cycle}: checked=${stats.checked}, ` +
    `refreshed=${stats.refreshed}, deviations=${stats.deviations}, ` +
    `errors=${stats.errors} (collect=${stats.collectErrors}, compute=${stats.computeErrors})`
  );
}

function logCumulativeStats(cycle: number): void {
  const elapsed = ((Date.now() - cumulativeStats.startTime) / 1000 / 60).toFixed(1); // minutes
  const avgPerCycle = cumulativeStats.totalCycles > 0 
    ? (cumulativeStats.totalRefreshed / cumulativeStats.totalCycles).toFixed(1)
    : '—';

  console.log('\n[P0-REFRESH] ═══════════════════════════════════════════════════════');
  console.log(`[P0-REFRESH] CUMULATIVE SUMMARY (${cumulativeStats.totalCycles} cycles, ${elapsed}m elapsed)`);
  console.log(`[P0-REFRESH] Total Checked:    ${cumulativeStats.totalChecked}`);
  console.log(`[P0-REFRESH] Total Refreshed:  ${cumulativeStats.totalRefreshed} (${avgPerCycle}/cycle avg)`);
  console.log(`[P0-REFRESH] Total Deviations: ${cumulativeStats.totalDeviations}`);
  console.log(`[P0-REFRESH] Total Errors:     ${cumulativeStats.totalErrors}`);
  console.log('[P0-REFRESH] ═══════════════════════════════════════════════════════\n');
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  console.log('\n' + '='.repeat(70));
  console.log('  P₀ REFRESH WORKFLOW v1.0');
  console.log('  Periodically re-scrapes graded prices and recomputes P₀ anchors');
  console.log(`  Batch size: ${BATCH_SIZE}/cycle | Cycle delay: ${CYCLE_DELAY_MS / 1000}s`);
  console.log(`  Stale threshold: ${STALE_THRESHOLD_DAYS} days | Deviation threshold: ${(DEVIATION_THRESHOLD * 100).toFixed(0)}%`);
  console.log('='.repeat(70) + '\n');

  // Log initial system state
  console.log('[P0-REFRESH] Fetching system state...');
  const initialState = await getSystemState();
  console.log(`[P0-REFRESH] System state: ${initialState.totalEquities} total equities`);
  console.log(`[P0-REFRESH]   ├─ ${initialState.anchoredEquities} with current P₀ anchors`);
  console.log(`[P0-REFRESH]   └─ ${initialState.staleEquities} with stale anchors`);
  console.log(`[P0-REFRESH] Ready to begin refresh cycles...\n`);

  let cycle = 0;

  while (running) {
    cycle++;
    console.log(`[P0-REFRESH] ⏱ Starting cycle ${cycle}...`);

    try {
      const stats = await runCycle();

      logCycleStats(cycle, stats);

      cumulativeStats.totalCycles++;
      cumulativeStats.totalChecked += stats.checked;
      cumulativeStats.totalRefreshed += stats.refreshed;
      cumulativeStats.totalDeviations += stats.deviations;
      cumulativeStats.totalErrors += stats.errors;

      if (cycle % CUMULATIVE_REPORT_INTERVAL === 0) {
        logCumulativeStats(cycle);
      }
    } catch (err: any) {
      console.error(`[P0-REFRESH] Cycle ${cycle} failed: ${err.message}`);
      cumulativeStats.totalErrors++;
    }

    if (!running) break;

    console.log(`[P0-REFRESH] Sleeping for ${CYCLE_DELAY_MS / 1000}s before next cycle...`);
    await sleep(CYCLE_DELAY_MS);
  }

  console.log('[P0-REFRESH] Workflow shutting down...');
  logCumulativeStats(cycle);
  process.exit(0);
}

// Graceful shutdown handlers
process.on('SIGINT', () => {
  console.log('\n[P0-REFRESH] Received SIGINT, initiating graceful shutdown...');
  running = false;
});

process.on('SIGTERM', () => {
  console.log('\n[P0-REFRESH] Received SIGTERM, initiating graceful shutdown...');
  running = false;
});

main().catch((err) => {
  console.error('[P0-REFRESH] Fatal error:', err);
  process.exit(1);
});
