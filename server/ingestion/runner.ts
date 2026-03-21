import { runIngestion } from './orchestrator';
import { runSalesIngestion } from './sales/runSales';

let shuttingDown = false;

function parseArgs(): {
  mode: 'pricing' | 'sales';
  source: 'ebay' | 'mock';
  grade?: string;
  limit?: number;
  dryRun: boolean;
  seriesLimit: number | undefined;
  concurrency: number | undefined;
} {
  const args = process.argv.slice(2);
  let mode: 'pricing' | 'sales' = 'pricing';
  let source: 'ebay' | 'mock' = 'mock';
  let grade: string | undefined;
  let limit: number | undefined;
  let dryRun = false;
  let seriesLimit: number | undefined;
  let concurrency: number | undefined;

  for (const arg of args) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--mode=pricing') {
      mode = 'pricing';
    } else if (arg === '--mode=sales') {
      mode = 'sales';
    } else if (arg === '--source=ebay') {
      source = 'ebay';
    } else if (arg === '--source=mock') {
      source = 'mock';
    } else if (arg.startsWith('--grade=')) {
      grade = arg.split('=')[1];
    } else if (arg.startsWith('--limit=')) {
      const val = parseInt(arg.split('=')[1], 10);
      if (!isNaN(val) && val > 0) limit = val;
    } else if (arg.startsWith('--series-limit=')) {
      const val = parseInt(arg.split('=')[1], 10);
      if (!isNaN(val) && val > 0) seriesLimit = val;
    } else if (arg.startsWith('--concurrency=')) {
      const val = parseInt(arg.split('=')[1], 10);
      if (!isNaN(val) && val > 0) concurrency = val;
    }
  }

  return { mode, source, grade, limit, dryRun, seriesLimit, concurrency };
}

async function main(): Promise<void> {
  const { mode, source, grade, limit, dryRun, seriesLimit, concurrency } = parseArgs();

  if (mode === 'sales') {
    console.log('\n' + '='.repeat(70));
    console.log('  PANEL PROFITS SALES INGESTION ENGINE v1.0');
    console.log(`  Mode: ${dryRun ? 'DRY RUN' : 'LIVE'} | Source: ${source}`);
    if (grade) console.log(`  Grade: ${grade}`);
    if (limit) console.log(`  Limit: ${limit}`);
    console.log('='.repeat(70) + '\n');

    const result = await runSalesIngestion({ source, grade, limit, dryRun });

    if (result.errors > 0 && result.committed === 0) {
      console.error('[RUNNER] Sales run completed with errors and no commits');
      process.exit(1);
    }

    console.log('[RUNNER] Sales run completed successfully');
    process.exit(0);
  }

  console.log('\n' + '='.repeat(70));
  console.log('  PANEL PROFITS PRICE-FIRST INGESTION ENGINE v5.0');
  console.log('  Constitution: PRICE_FIRST_CONSTITUTION v1.0');
  console.log('  Pipeline: Allowlist → Crawl → Extract → Shield → Hammer');
  console.log(`  Mode: ${dryRun ? 'DRY RUN' : 'LIVE'}`);
  if (seriesLimit) console.log(`  Series limit: ${seriesLimit}`);
  if (concurrency) console.log(`  Concurrency: ${concurrency}`);
  console.log('='.repeat(70) + '\n');

  const result = await runIngestion({ dryRun, seriesLimit, concurrency });

  if (result.errors > 0 && result.pricesCommitted === 0) {
    console.error('[RUNNER] Run completed with errors and no prices committed');
    process.exit(1);
  }

  console.log('[RUNNER] Run completed successfully');
  process.exit(0);
}

process.on('SIGINT', () => {
  if (shuttingDown) {
    console.log('\n[RUNNER] Forced shutdown');
    process.exit(1);
  }
  shuttingDown = true;
  console.log('\n[RUNNER] Received SIGINT, finishing current work...');
});

process.on('SIGTERM', () => {
  if (shuttingDown) {
    console.log('\n[RUNNER] Forced shutdown');
    process.exit(1);
  }
  shuttingDown = true;
  console.log('\n[RUNNER] Received SIGTERM, finishing current work...');
});

main().catch((err) => {
  console.error('[RUNNER] Fatal error:', err);
  process.exit(1);
});
