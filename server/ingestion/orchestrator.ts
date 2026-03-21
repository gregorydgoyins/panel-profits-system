import {
  listSeries,
  discoverSeriesProducts,
  buildGradeLattice,
  searchProducts,
} from './adapters/pricechartingV2';
import {
  validateCandidate,
  extractVariantKey,
} from './shield';
import {
  commitVariant,
  ensureWork,
  ensureIssue,
  recordRejection,
  updateSourceHealth,
  startRun,
  completeRun,
  getDb,
} from './hammer';
import type { IngestionCandidate, ShieldVerdict } from '../../shared/types/ingestion';
import { IngestionError, SourceUnavailableError, RateLimitError } from './errors';

export interface IngestionRunResult {
  runId: string;
  seriesProcessed: number;
  issuesDiscovered: number;
  variantsDiscovered: number;
  pricesCommitted: number;
  rejections: number;
  errors: number;
  durationMs: number;
  priceCoverageRatio: number;
}

const BATCH_SIZE = 5;
const INTER_SERIES_DELAY_MS = 2000;
const INTER_BATCH_DELAY_MS = 500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseIssueNumber(productName: string): string {
  const match = productName.match(/#(\d+[\w]*)/);
  return match ? match[1] : '0';
}

function parseYear(productName: string): number | undefined {
  const match = productName.match(/\((\d{4})\)/);
  return match ? parseInt(match[1]) : undefined;
}

export async function runIngestion(options?: {
  dryRun?: boolean;
  seriesLimit?: number;
  concurrency?: number;
}): Promise<IngestionRunResult> {
  const startTime = Date.now();
  const dryRun = options?.dryRun ?? false;
  const seriesLimit = options?.seriesLimit ?? Infinity;
  const db = getDb();

  const stats = {
    seriesProcessed: 0,
    issuesDiscovered: 0,
    variantsDiscovered: 0,
    pricesCommitted: 0,
    rejections: 0,
    errors: 0,
  };

  console.log(`[ORCH] Starting ingestion pipeline`);
  console.log(`[ORCH] Options: dryRun=${dryRun}, seriesLimit=${seriesLimit === Infinity ? 'ALL' : seriesLimit}`);

  let runId = '';
  if (!dryRun) {
    runId = await startRun(
      { dryRun, seriesLimit: seriesLimit === Infinity ? null : seriesLimit },
      db,
    );
  } else {
    runId = `dry-run-${Date.now()}`;
  }

  const allSeries = listSeries();
  const seriesToProcess = allSeries.slice(0, seriesLimit === Infinity ? undefined : seriesLimit);

  console.log(`[ORCH] Loaded ${allSeries.length} series, processing ${seriesToProcess.length}`);

  for (let i = 0; i < seriesToProcess.length; i++) {
    const series = seriesToProcess[i];
    const seriesStart = Date.now();

    console.log(
      `[ORCH] [${i + 1}/${seriesToProcess.length}] Processing series: ${series.name} (${series.publisher})`,
    );

    let discovery: Awaited<ReturnType<typeof discoverSeriesProducts>>;
    const crawlStart = Date.now();

    try {
      discovery = await discoverSeriesProducts(series.name, series.slug);
      await updateSourceHealth('pricecharting-api', true, Date.now() - crawlStart, undefined, db);
    } catch (err: any) {
      stats.errors++;
      console.error(`[ORCH] Failed to discover series ${series.slug}: ${err.message}`);
      await updateSourceHealth('pricecharting-api', false, Date.now() - crawlStart, err.message, db);

      if (err instanceof RateLimitError) {
        console.log(`[ORCH] Rate limited, pausing for 30s`);
        await sleep(30000);
      }
      continue;
    }

    const { products: pcProducts, lattices } = discovery;

    if (pcProducts.length === 0) {
      console.log(`[ORCH] No products found for series ${series.slug}`);
      stats.seriesProcessed++;
      continue;
    }

    let workId = '';
    if (!dryRun) {
      workId = await ensureWork(series.slug, series.name, series.publisher, db);
    }

    const comicProducts = pcProducts.filter(p => {
      const consoleName = (p as any)['console-name'] || '';
      return consoleName.toLowerCase().includes('comic');
    });

    for (let batchStart = 0; batchStart < comicProducts.length; batchStart += BATCH_SIZE) {
      const batch = comicProducts.slice(batchStart, batchStart + BATCH_SIZE);

      const results = await Promise.allSettled(
        batch.map(async (pcProduct) => {
          const productName = (pcProduct as any)['product-name'] || '';
          const productId = String(pcProduct.id);
          const issueNumber = parseIssueNumber(productName);
          const year = parseYear(productName);
          const variantKey = extractVariantKey(productName);

          stats.issuesDiscovered++;

          try {
            const lattice = lattices.get(productId) || buildGradeLattice(pcProduct);

            const candidate: IngestionCandidate = {
              workSlug: series.slug,
              issueNumber,
              variantKey,
              productName,
              priceChartingId: productId,
              grades: lattice.grades,
            };

            stats.variantsDiscovered++;

            const verdict: ShieldVerdict = validateCandidate(candidate);

            if (!verdict.accepted) {
              stats.rejections++;
              if (!dryRun) {
                await recordRejection(
                  'candidate',
                  productName,
                  'SHIELD_REJECTED',
                  verdict.reason,
                  db,
                );
              }
              return;
            }

            if (dryRun) {
              const pricedGrades = lattice.grades.filter((g) => g.priceCents > 0).length;
              console.log(`[ORCH:DRY] Would commit: ${productName} (${pricedGrades} grades)`);
              stats.pricesCommitted += pricedGrades;
              return;
            }

            const issueId = await ensureIssue(
              workId,
              issueNumber,
              year,
              productId,
              productName,
              db,
            );

            const commit = await commitVariant(candidate, workId, issueId, db);
            stats.pricesCommitted += commit.gradesCommitted;
          } catch (err: any) {
            if (err instanceof RateLimitError) {
              throw err;
            }

            stats.errors++;
            if (err instanceof IngestionError) {
              stats.rejections++;
              if (!dryRun) {
                await recordRejection(
                  'product',
                  productName,
                  err.code,
                  err.message,
                  db,
                );
              }
            } else {
              console.error(`[ORCH] Unexpected error for ${productName}: ${err.message}`);
              if (!dryRun) {
                await recordRejection(
                  'product',
                  productName,
                  'UNEXPECTED_ERROR',
                  err.message,
                  db,
                );
              }
            }
          }
        }),
      );

      for (const result of results) {
        if (result.status === 'rejected' && result.reason instanceof RateLimitError) {
          console.log(`[ORCH] Rate limited during batch, pausing for 30s`);
          await sleep(30000);
        }
      }

      if (batchStart + BATCH_SIZE < comicProducts.length) {
        await sleep(INTER_BATCH_DELAY_MS);
      }
    }

    stats.seriesProcessed++;
    const seriesElapsed = ((Date.now() - seriesStart) / 1000).toFixed(1);
    console.log(
      `[ORCH] Completed series: ${series.name} (${comicProducts.length} products, ${seriesElapsed}s)`,
    );

    if (stats.seriesProcessed % 10 === 0) {
      console.log(`[ORCH] Progress: ${stats.seriesProcessed}/${seriesToProcess.length} series | ` +
        `${stats.pricesCommitted} prices | ${stats.rejections} rejections | ${stats.errors} errors`);
    }

    if (i < seriesToProcess.length - 1) {
      await sleep(INTER_SERIES_DELAY_MS);
    }
  }

  if (!dryRun && runId) {
    await completeRun(runId, stats, db);
  }

  const durationMs = Date.now() - startTime;
  const totalCandidates = stats.variantsDiscovered;
  const priceCoverageRatio = totalCandidates > 0
    ? (totalCandidates - stats.rejections) / totalCandidates
    : 0;

  const result: IngestionRunResult = {
    runId,
    ...stats,
    durationMs,
    priceCoverageRatio,
  };

  console.log(`\n[ORCH] ═══════════════════════════════════════════════`);
  console.log(`[ORCH] INGESTION RUN COMPLETE`);
  console.log(`[ORCH] ───────────────────────────────────────────────`);
  console.log(`[ORCH] Run ID:            ${result.runId}`);
  console.log(`[ORCH] Duration:          ${(durationMs / 1000).toFixed(1)}s`);
  console.log(`[ORCH] Series processed:  ${result.seriesProcessed}`);
  console.log(`[ORCH] Issues discovered: ${result.issuesDiscovered}`);
  console.log(`[ORCH] Variants found:    ${result.variantsDiscovered}`);
  console.log(`[ORCH] Prices committed:  ${result.pricesCommitted}`);
  console.log(`[ORCH] Rejections:        ${result.rejections}`);
  console.log(`[ORCH] Errors:            ${result.errors}`);
  console.log(`[ORCH] Coverage ratio:    ${(result.priceCoverageRatio * 100).toFixed(1)}%`);
  console.log(`[ORCH] ═══════════════════════════════════════════════\n`);

  return result;
}
