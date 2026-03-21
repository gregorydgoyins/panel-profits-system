/**
 * Canonical Loader — Archive A Bulk Ingestion
 *
 * Phase 1: Reads canon_bulk.ndjson (Archive A — 12,135 priceable records
 *           extracted from Linode CSV files). Zero API calls.
 *
 * Phase 2: For canonical IDs not covered by Archive A, falls back to the
 *           PriceCharting product API. Rate-limited to 55 req/min.
 *
 * Resume-safe on restart — skips IDs already in comic_instrument_market_artifacts.
 */

import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { sql, eq } from 'drizzle-orm';
import {
  ppSeries,
  ppIssues,
  ppArtifacts,
  ppGradePrices,
  pfPriceHistory,
  pfDeadLetters,
} from '../../shared/ingestion-schema';
import { fetchProductById } from '../ingestion/adapters/pricechartingV2';
import { extractVariantKey } from '../ingestion/shield';
import type { GradePricePair } from '../../shared/types/ingestion';
import { RateLimitError } from '../ingestion/errors';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

const CANONICAL_IDS_PATH   = path.join(__dirname, '../../canon/ingestion/canonical_ids_full.txt');
const ARCHIVE_A_NDJSON     = path.join(__dirname, '../../canon/ingestion/canon_bulk.ndjson');
const PROGRESS_INTERVAL    = 250;
const RESUME_CHECK_INTERVAL = 5000;
const RATE_LIMIT_BACKOFF_MS = 90_000;
const MIN_PRICED_GRADES    = 2;

const GRADE_FIELDS: Record<string, string> = {
  'loose-price':        'RAW',
  'condition-17-price': '4.0',
  'condition-18-price': '6.0',
  'condition-19-price': '8.0',
  'condition-20-price': '9.2',
  'condition-21-price': '9.8',
};

interface LocalProduct {
  id: string;
  product_name: string;
  console_name: string;
  grades: Record<string, number>;
}

function getDb() {
  if (!process.env.SUPABASE_DIRECT_URL && !process.env.SUPABASE_POOLER_URL) throw new Error('SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL not set');
  const pool = new Pool({
    connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL,
    ssl: { rejectUnauthorized: false }
      ? false
      : { rejectUnauthorized: false },
    max: 5,
  });
  return drizzle(pool);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function workSlugFromName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function extractWorkName(consoleName: string): string {
  return consoleName.replace(/^Comic Books?\s+/i, '').trim();
}

function extractIssueNumber(productName: string): string | null {
  const m = productName.match(/#(\d+[\w]*)/);
  return m ? m[1] : null;
}

function extractYear(productName: string): number | undefined {
  const m = productName.match(/\((\d{4})\)/);
  return m ? parseInt(m[1]) : undefined;
}

async function loadArchiveA(): Promise<Map<string, LocalProduct>> {
  const map = new Map<string, LocalProduct>();
  if (!fs.existsSync(ARCHIVE_A_NDJSON)) return map;

  const rl = readline.createInterface({ input: fs.createReadStream(ARCHIVE_A_NDJSON) });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const rec = JSON.parse(line) as LocalProduct;
      if (rec.id) map.set(rec.id, rec);
    } catch {}
  }
  return map;
}

async function loadExistingIds(db: ReturnType<typeof getDb>): Promise<Set<string>> {
  const rows = await db
    .select({ id: ppArtifacts.pricechartingId })
    .from(ppArtifacts)
    .where(sql`${ppArtifacts.pricechartingId} IS NOT NULL`);
  return new Set(rows.map((r) => r.id!));
}

async function canonicalEnsureWork(db: ReturnType<typeof getDb>, name: string): Promise<string> {
  const slug = workSlugFromName(name);
  const existing = await db.select({ id: ppSeries.id }).from(ppSeries).where(eq(ppSeries.slug, slug)).limit(1);
  if (existing.length > 0) return existing[0].id;
  const [created] = await db
    .insert(ppSeries)
    .values({ slug, name, publisher: 'Unknown', status: 'discovered' })
    .onConflictDoUpdate({ target: ppSeries.slug, set: { updatedAt: new Date() } })
    .returning({ id: ppSeries.id });
  return created.id;
}

async function canonicalEnsureIssue(
  db: ReturnType<typeof getDb>,
  workId: string, issueNumber: string, year: number | undefined, pcId: string, productName: string,
): Promise<string> {
  const [issue] = await db
    .insert(ppIssues)
    .values({ workId, issueNumber, year: year ?? null, pricechartingId: pcId, productName, status: 'discovered' })
    .onConflictDoUpdate({
      target: [ppIssues.workId, ppIssues.issueNumber],
      set: { pricechartingId: pcId, productName, updatedAt: new Date() },
    })
    .returning({ id: ppIssues.id });
  return issue.id;
}

async function canonicalCommit(
  db: ReturnType<typeof getDb>,
  workId: string, issueId: string,
  pcId: string, productName: string, variantKey: string,
  gradePairs: GradePricePair[],
): Promise<void> {
  const pricedGrades = gradePairs.filter((g) => g.priceCents > 0);

  const [variant] = await db
    .insert(ppArtifacts)
    .values({ issueId, variantKey, pricechartingId: pcId, productName, isPriceable: true })
    .onConflictDoUpdate({
      target: [ppArtifacts.issueId, ppArtifacts.variantKey],
      set: { pricechartingId: pcId, productName, isPriceable: true, updatedAt: new Date() },
    })
    .returning({ id: ppArtifacts.id });

  const variantId = variant.id;
  await db.delete(ppGradePrices).where(eq(ppGradePrices.variantId, variantId));

  for (const gp of pricedGrades) {
    await db.insert(ppGradePrices).values({ variantId, grade: gp.grade, priceCents: gp.priceCents, sourceId: 'pricecharting-archive-a' });
    await db.insert(pfPriceHistory).values({ variantId, grade: gp.grade, priceCents: gp.priceCents, sourceId: 'pricecharting-archive-a' });
  }

  await db.update(ppIssues)
    .set({ totalGradesPriced: pricedGrades.length, isPriceable: true, updatedAt: new Date() })
    .where(eq(ppIssues.id, issueId));

  await db.update(ppSeries)
    .set({ totalPriced: sql`${ppSeries.totalPriced} + 1`, updatedAt: new Date() })
    .where(eq(ppSeries.id, workId));
}

async function processProduct(
  db: ReturnType<typeof getDb>,
  pcId: string, productName: string, consoleName: string, gradePairs: GradePricePair[],
): Promise<boolean> {
  const workName = extractWorkName(consoleName);
  const issueNumber = extractIssueNumber(productName);
  if (!issueNumber) return false;
  if (gradePairs.filter((g) => g.priceCents > 0).length < MIN_PRICED_GRADES) return false;

  const variantKey = extractVariantKey(productName);
  const year = extractYear(productName);

  const workId = await canonicalEnsureWork(db, workName);
  const issueId = await canonicalEnsureIssue(db, workId, issueNumber, year, pcId, productName);
  await canonicalCommit(db, workId, issueId, pcId, productName, variantKey, gradePairs);
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const skipApi = args.includes('--archive-only');
  const limitArg = args.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? parseInt(limitArg.split('=')[1]) : Infinity;

  console.log('\n' + '='.repeat(70));
  console.log('  PANEL PROFITS CANONICAL LOADER — ARCHIVE A + API FALLBACK');
  console.log(`  Mode: ${dryRun ? 'DRY RUN' : 'LIVE'} | ${skipApi ? 'Archive only' : 'Archive + API fallback'} | Limit: ${isFinite(limit) ? limit : 'ALL'}`);
  console.log('='.repeat(70) + '\n');

  const db = getDb();

  // ── PHASE 1: Archive A (local NDJSON — zero API calls) ──────────────────
  console.log('[CANON] Phase 1: Loading Archive A from local file...');
  const archiveA = await loadArchiveA();
  console.log(`[CANON] Archive A: ${archiveA.size} records loaded`);

  let existingIds = await loadExistingIds(db);
  console.log(`[CANON] ${existingIds.size} already in DB`);

  const stats = { archiveCommitted: 0, archiveSkipped: 0, apiCommitted: 0, apiSkipped: 0, apiErrors: 0 };
  let processed = 0;

  for (const [pcId, rec] of archiveA) {
    if (existingIds.has(pcId)) { stats.archiveSkipped++; continue; }
    if (processed >= limit) break;
    processed++;

    const gradePairs: GradePricePair[] = Object.entries(rec.grades).map(([grade, cents]) => ({ grade, priceCents: cents }));

    if (dryRun) {
      console.log(`[DRY-A] ${rec.product_name}`);
      stats.archiveCommitted++;
    } else {
      try {
        const ok = await processProduct(db, pcId, rec.product_name, rec.console_name, gradePairs);
        if (ok) stats.archiveCommitted++; else stats.archiveSkipped++;
      } catch (err: any) {
        console.error(`[CANON] Archive error ${pcId}: ${err.message}`);
        stats.archiveSkipped++;
      }
    }

    if (processed % PROGRESS_INTERVAL === 0) {
      console.log(`[CANON] Archive A: ${processed} processed | ${stats.archiveCommitted} committed | ${stats.archiveSkipped} skipped`);
    }
  }

  console.log(`\n[CANON] Phase 1 complete: ${stats.archiveCommitted} committed from Archive A\n`);

  if (skipApi) {
    printSummary(stats);
    process.exit(0);
  }

  // ── PHASE 2: API fallback for IDs not in Archive A ───────────────────────
  if (!fs.existsSync(CANONICAL_IDS_PATH)) {
    console.log('[CANON] No canonical_ids_full.txt found, skipping Phase 2');
    printSummary(stats);
    process.exit(0);
  }

  console.log('[CANON] Phase 2: API fallback for remaining IDs...');
  existingIds = await loadExistingIds(db);
  const archiveIds = new Set(archiveA.keys());

  const allIds = fs.readFileSync(CANONICAL_IDS_PATH, 'utf-8').split('\n').map((l) => l.trim()).filter(Boolean);
  const apiIds = allIds.filter((id) => !archiveIds.has(id) && !existingIds.has(id));
  console.log(`[CANON] Phase 2: ${apiIds.length} IDs not in Archive A or DB — fetching from API`);

  let apiProcessed = 0;

  for (const pcId of apiIds) {
    if (processed >= limit) break;
    if (apiProcessed % RESUME_CHECK_INTERVAL === 0 && apiProcessed > 0) {
      existingIds = await loadExistingIds(db);
    }
    if (existingIds.has(pcId)) continue;

    processed++;
    apiProcessed++;

    let product: Awaited<ReturnType<typeof fetchProductById>>;
    try {
      product = await fetchProductById(pcId);
    } catch (err: any) {
      if (err instanceof RateLimitError) {
        console.warn(`[CANON] Rate limited — pausing ${RATE_LIMIT_BACKOFF_MS / 1000}s`);
        await sleep(RATE_LIMIT_BACKOFF_MS);
        try { product = await fetchProductById(pcId); } catch { stats.apiErrors++; continue; }
      } else {
        stats.apiErrors++;
        continue;
      }
    }

    const consoleName = product!['console-name'] || '';
    const productName = product!['product-name'] || '';

    if (!consoleName.toLowerCase().includes('comic')) { stats.apiSkipped++; continue; }

    const gradePairs: GradePricePair[] = Object.entries(GRADE_FIELDS)
      .map(([field, grade]) => ({ grade, priceCents: (product as any)[field] ?? 0 }))
      .filter((g) => g.priceCents > 0);

    if (dryRun) {
      console.log(`[DRY-API] ${productName}`);
      stats.apiCommitted++;
    } else {
      try {
        const ok = await processProduct(db, pcId, productName, consoleName, gradePairs);
        if (ok) stats.apiCommitted++; else stats.apiSkipped++;
      } catch (err: any) {
        console.error(`[CANON] API commit error ${pcId}: ${err.message}`);
        stats.apiErrors++;
      }
    }

    if (apiProcessed % PROGRESS_INTERVAL === 0) {
      const elapsed = Math.max(process.uptime(), 0.01);
      const rate = (apiProcessed / elapsed) * 60;
      console.log(`[CANON] API Phase: ${apiProcessed} fetched | ${stats.apiCommitted} committed | ${stats.apiSkipped} skipped | ${rate.toFixed(0)}/min`);
    }
  }

  printSummary(stats);
  process.exit(0);
}

function printSummary(stats: Record<string, number>) {
  console.log('\n' + '='.repeat(70));
  console.log('  CANONICAL LOADER COMPLETE');
  console.log(`  Archive A committed: ${stats.archiveCommitted}`);
  console.log(`  Archive A skipped:   ${stats.archiveSkipped}`);
  console.log(`  API committed:       ${stats.apiCommitted}`);
  console.log(`  API skipped:         ${stats.apiSkipped}`);
  console.log(`  API errors:          ${stats.apiErrors}`);
  console.log('='.repeat(70) + '\n');
}

main().catch((err) => {
  console.error('[CANON] Fatal:', err);
  process.exit(1);
});
