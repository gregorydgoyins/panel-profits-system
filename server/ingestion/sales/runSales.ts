import { shieldSale } from './shieldSale';
import { commitSale } from './commitSale';
import { getMockSaleCandidates } from './ebay';
import { getDb, startRun, completeRun } from '../hammer';
import { ppArtifacts } from '../../../shared/ingestion-schema';
import type { SaleRecordCandidate } from '../../../shared/types/ingestion';

export interface SalesRunOptions {
  source: 'ebay' | 'crawlbase' | 'mock';
  grade?: string;
  limit?: number;
  dryRun?: boolean;
  searchQuery?: string;
}

export interface SalesRunResult {
  runId: string;
  candidatesConsidered: number;
  accepted: number;
  rejected: number;
  committed: number;
  errors: number;
  durationMs: number;
}

export async function runSalesIngestion(opts: SalesRunOptions): Promise<SalesRunResult> {
  const { source, grade, limit = 50, dryRun = false } = opts;
  const start = Date.now();

  const runId = await startRun({ source, grade, limit, dryRun, mode: 'sales' });

  console.log('\n' + '='.repeat(70));
  console.log('  PANEL PROFITS SALES INGESTION PIPELINE v1.0');
  console.log('  Pipeline: Candidates → ShieldSale → CommitSale → pf_sale_records');
  console.log(`  Mode: ${dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`  Source: ${source}`);
  if (grade) console.log(`  Grade filter: ${grade}`);
  if (opts.searchQuery) console.log(`  Query: ${opts.searchQuery}`);
  console.log(`  Limit: ${limit}`);
  console.log('='.repeat(70) + '\n');

  let candidates: SaleRecordCandidate[] = [];

  if (source === 'mock') {
    const db = getDb();
    const rows = await db
      .select({ id: ppArtifacts.id })
      .from(ppArtifacts)
      .limit(3);

    if (rows.length < 3) {
      throw new Error('Not enough variants in database to generate mock candidates');
    }

    candidates = getMockSaleCandidates(rows.map((r) => r.id));
    console.log(`[SALES-ORCH] Loaded ${candidates.length} mock candidates\n`);
  } else if (source === 'ebay') {
    const { fetchEbaySales } = await import('./ebay');
    candidates = await fetchEbaySales({ grade, limit });
    console.log(`[SALES-ORCH] Fetched ${candidates.length} candidates from eBay API\n`);
  } else if (source === 'crawlbase') {
    const { fetchEbaySalesCrawlbase } = await import('./crawlbase');
    const query = opts.searchQuery ?? (grade ? `CGC ${grade} comic` : 'CGC comic 9.8');
    candidates = await fetchEbaySalesCrawlbase({ searchQuery: query, limit });
    console.log(`[SALES-ORCH] Fetched ${candidates.length} candidates via Crawlbase\n`);
  }

  const stats = {
    candidatesConsidered: candidates.length,
    accepted: 0,
    rejected: 0,
    committed: 0,
    errors: 0,
  };

  for (const candidate of candidates) {
    const verdict = await shieldSale(candidate);

    if (!verdict.accepted) {
      stats.rejected++;
      continue;
    }

    stats.accepted++;

    try {
      await commitSale(candidate, dryRun);
      stats.committed++;
    } catch (err: any) {
      if (err.message?.startsWith('DUPLICATE_')) {
        console.log(`[SALES-ORCH:SKIP] ${err.message}`);
        stats.rejected++;
      } else {
        console.error(`[SALES-ORCH:ERROR] ${err.message}`);
        stats.errors++;
      }
    }
  }

  const durationMs = Date.now() - start;

  await completeRun(runId, {
    seriesProcessed: 0,
    issuesDiscovered: 0,
    variantsDiscovered: stats.candidatesConsidered,
    pricesCommitted: stats.committed,
    rejections: stats.rejected,
  });

  console.log('\n' + '='.repeat(70));
  console.log(`  Candidates: ${stats.candidatesConsidered}`);
  console.log(`  Accepted:   ${stats.accepted}`);
  console.log(`  Rejected:   ${stats.rejected}`);
  console.log(`  Committed:  ${stats.committed}${dryRun ? ' (dry run — no writes)' : ''}`);
  console.log(`  Errors:     ${stats.errors}`);
  console.log(`  Duration:   ${durationMs}ms`);
  console.log('='.repeat(70) + '\n');

  return { runId, durationMs, ...stats };
}
