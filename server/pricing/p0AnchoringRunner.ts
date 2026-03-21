import pg from 'pg';
const { Pool } = pg;
import { collectGradedPricesForEquity, type EquityIdentifier } from './gradedPriceCollector.js';
import { computeP0ForEquity } from './p0ComputationEngine.js';

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

const BATCH_SIZE = 20;
const STATUS_REPORT_INTERVAL = 10;

interface RunnerStats {
  totalEquities: number;
  processed: number;
  collected: number;
  computed: number;
  errors: number;
  skipped: number;
  startTime: number;
}

function buildEquityKey(series: string, issueNumber: string, variant?: string): string {
  const normalizedSeries = series.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const variantSuffix = variant && variant !== 'standard' ? `-${variant.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
  return `${normalizedSeries}:${issueNumber}${variantSuffix}`;
}

async function identifyEquities(): Promise<EquityIdentifier[]> {
  const result = await pool.query(`
    SELECT DISTINCT ON (c.title, c.issue_number)
      c.title as series,
      c.issue_number,
      c.publisher,
      c.year,
      c.variant_description as variant_key,
      COALESCE(MAX(p.price::float), 0) as max_price
    FROM comic_cover_registry c
    LEFT JOIN cover_pricing p ON p.cover_id = c.id AND p.price > 0
    GROUP BY c.title, c.issue_number, c.publisher, c.year, c.variant_description
    ORDER BY c.title, c.issue_number, max_price DESC
  `);

  const equities: EquityIdentifier[] = result.rows.map(r => ({
    series: r.series,
    issueNumber: r.issue_number,
    publisher: r.publisher || undefined,
    year: r.year || undefined,
    variantKey: r.variant_key || 'standard',
  }));

  equities.sort((a, b) => {
    const priceA = result.rows.find(r => r.series === a.series && r.issue_number === a.issueNumber)?.max_price || 0;
    const priceB = result.rows.find(r => r.series === b.series && r.issue_number === b.issueNumber)?.max_price || 0;
    return priceB - priceA;
  });

  return equities;
}

function printStatusReport(stats: RunnerStats): void {
  const elapsed = (Date.now() - stats.startTime) / 1000;
  const rate = stats.processed > 0 ? (elapsed / stats.processed).toFixed(1) : '—';
  const remaining = stats.totalEquities - stats.processed;
  const eta = stats.processed > 0 ? Math.round((remaining * elapsed) / stats.processed) : 0;

  console.log(`\n[P0-RUNNER] ═══════════════════════════════════════`);
  console.log(`[P0-RUNNER] Progress: ${stats.processed}/${stats.totalEquities} (${Math.round((stats.processed / stats.totalEquities) * 100)}%)`);
  console.log(`[P0-RUNNER] Collected: ${stats.collected} graded prices`);
  console.log(`[P0-RUNNER] Computed:  ${stats.computed} P₀ anchors`);
  console.log(`[P0-RUNNER] Errors:    ${stats.errors} | Skipped: ${stats.skipped}`);
  console.log(`[P0-RUNNER] Rate:      ${rate}s/equity | ETA: ${eta}s`);
  console.log(`[P0-RUNNER] ═══════════════════════════════════════\n`);
}

export async function runP0Anchoring(): Promise<RunnerStats> {
  console.log('[P0-RUNNER] Starting P₀ Anchoring Runner...');

  const equities = await identifyEquities();
  console.log(`[P0-RUNNER] Identified ${equities.length} equities for processing`);

  if (equities.length === 0) {
    console.log('[P0-RUNNER] No equities found. Exiting.');
    return { totalEquities: 0, processed: 0, collected: 0, computed: 0, errors: 0, skipped: 0, startTime: Date.now() };
  }

  const stats: RunnerStats = {
    totalEquities: equities.length,
    processed: 0,
    collected: 0,
    computed: 0,
    errors: 0,
    skipped: 0,
    startTime: Date.now(),
  };

  for (let i = 0; i < equities.length; i += BATCH_SIZE) {
    const batch = equities.slice(i, i + BATCH_SIZE);

    for (const eq of batch) {
      const equityKey = buildEquityKey(eq.series, eq.issueNumber, eq.variantKey);

      try {
        const collectionResult = await collectGradedPricesForEquity(eq);
        stats.collected += collectionResult.totalCollected;

        if (collectionResult.totalCollected === 0) {
          stats.skipped++;
          stats.processed++;
          continue;
        }

        try {
          const p0Result = await computeP0ForEquity(equityKey);
          stats.computed++;
          console.log(
            `[P0-RUNNER] ✓ ${equityKey} → P₀=$${p0Result.p0Value} ` +
            `(${p0Result.confidenceLevel}, ${p0Result.sourceCount} sources)`
          );
        } catch (err: any) {
          stats.errors++;
          console.error(`[P0-RUNNER] P₀ computation failed for ${equityKey}: ${err.message}`);
        }
      } catch (err: any) {
        stats.errors++;
        console.error(`[P0-RUNNER] Collection failed for ${equityKey}: ${err.message}`);
      }

      stats.processed++;

      if (stats.processed % STATUS_REPORT_INTERVAL === 0) {
        printStatusReport(stats);
      }
    }
  }

  printStatusReport(stats);
  console.log('[P0-RUNNER] P₀ Anchoring Runner complete.');
  return stats;
}

async function main() {
  try {
    const stats = await runP0Anchoring();
    console.log(`[P0-RUNNER] Final: ${stats.computed} P₀ anchors computed from ${stats.collected} graded prices`);
    process.exit(0);
  } catch (err: any) {
    console.error(`[P0-RUNNER] Fatal error: ${err.message}`);
    process.exit(1);
  }
}

main();
