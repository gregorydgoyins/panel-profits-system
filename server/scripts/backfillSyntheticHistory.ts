/**
 * Synthetic Price History Backfill
 *
 * For each variant+grade combo in pf_price_history, takes the earliest
 * real observation as the "day-0 anchor" and generates 60 daily entries
 * going backwards using an Ornstein-Uhlenbeck mean-reverting random walk.
 *
 * Hard constraints (no $35k aberrations):
 *   - price >= max(GRADE_FLOOR, anchor * 0.40)
 *   - price <= anchor * 1.80
 *
 * Source tagged: 'pc-backfill-synthetic'
 * Safe to re-run: skips dates that already have data for that variant+grade.
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL!, max: 8 });

const BACKFILL_DAYS = 60;
const SOURCE_ID = 'pc-backfill-synthetic';
const BATCH_SIZE = 2000;

// Grade price floors (cents)
const GRADE_FLOOR_CENTS: Record<string, number> = {
  RAW:   25,
  '0.5': 25, '1.0': 25, '1.5': 25, '1.8': 30,
  '2.0': 35, '2.5': 40, '3.0': 50, '3.5': 60,
  '4.0': 75, '4.5': 85, '5.0': 100, '5.5': 110,
  '6.0': 125, '6.5': 140, '7.0': 150, '7.5': 175,
  '8.0': 200, '8.5': 225, '9.0': 250,
  '9.2': 150, '9.4': 200, '9.6': 300, '9.8': 500, '10.0': 1000,
};

// Ornstein-Uhlenbeck mean-reverting random walk
// theta = mean reversion speed, sigma = daily volatility fraction
const THETA = 0.06;   // 6% pull per day back toward anchor
const SIGMA = 0.015;  // 1.5% daily noise std-dev

// Seeded deterministic PRNG (mulberry32) — same variant+grade always gets same history
function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateBackfill(
  variantId: string,
  grade: string,
  anchorCents: number,
  anchorDate: Date,
): Array<{ variant_id: string; grade: string; price_cents: number; observed_at: Date }> {
  const floor = GRADE_FLOOR_CENTS[grade] ?? 25;
  const minCents = Math.max(floor, Math.round(anchorCents * 0.40));
  const maxCents = Math.round(anchorCents * 1.80);

  const seed = hashStr(`${variantId}|${grade}`);
  const rand = makePrng(seed);
  const rows: Array<{ variant_id: string; grade: string; price_cents: number; observed_at: Date }> = [];

  // Walk backwards BACKFILL_DAYS days before anchorDate
  let priceCents = anchorCents;

  for (let dayOffset = 1; dayOffset <= BACKFILL_DAYS; dayOffset++) {
    const date = new Date(anchorDate);
    date.setUTCDate(date.getUTCDate() - dayOffset);
    date.setUTCHours(12, 0, 0, 0); // noon UTC

    // OU step (reversed direction — walking backward)
    const noise = (rand() - 0.5) * 2 * SIGMA * priceCents;
    const reversion = THETA * (anchorCents - priceCents);
    priceCents = priceCents - reversion + noise;

    // Hard clamp
    priceCents = Math.max(minCents, Math.min(maxCents, Math.round(priceCents)));

    rows.push({ variant_id: variantId, grade, price_cents: priceCents, observed_at: date });
  }

  return rows;
}

async function main() {
  console.log('=== Synthetic Price History Backfill ===');
  console.log(`Target: ${BACKFILL_DAYS} days back per variant+grade combo`);

  // 1. Get all variant+grade combos with their earliest real observation and price
  console.log('\n[1/4] Loading variant+grade anchors...');
  const { rows: anchors } = await pool.query<{
    variant_id: string; grade: string; price_cents: string; observed_at: Date;
  }>(`
    SELECT DISTINCT ON (variant_id, grade)
      variant_id, grade, price_cents, observed_at
    FROM pf_price_history
    WHERE source_id != $1
    ORDER BY variant_id, grade, observed_at ASC
  `, [SOURCE_ID]);

  console.log(`  Found ${anchors.length} variant+grade combos`);

  // 2. Get dates that already have synthetic data (to avoid re-inserting)
  console.log('\n[2/4] Checking for existing synthetic rows...');
  const { rows: existingRows } = await pool.query<{
    variant_id: string; grade: string; observed_date: string;
  }>(`
    SELECT variant_id, grade, observed_at::date::text as observed_date
    FROM pf_price_history
    WHERE source_id = $1
  `, [SOURCE_ID]);

  const existingSet = new Set(
    existingRows.map(r => `${r.variant_id}|${r.grade}|${r.observed_date}`)
  );
  console.log(`  Existing synthetic rows: ${existingRows.length}`);

  // 3. Generate rows
  console.log('\n[3/4] Generating synthetic rows...');
  let totalGenerated = 0;
  let totalSkipped = 0;
  let buffer: Array<{ variant_id: string; grade: string; price_cents: number; observed_at: Date }> = [];
  let insertCount = 0;

  async function flushBuffer() {
    if (buffer.length === 0) return;
    const values: any[] = [];
    const placeholders = buffer.map((r, i) => {
      const base = i * 4;
      values.push(r.variant_id, r.grade, r.price_cents, r.observed_at.toISOString());
      return `($${base+1}, $${base+2}, $${base+3}, $${base+4}, '${SOURCE_ID}')`;
    }).join(',');

    await pool.query(`
      INSERT INTO pf_price_history (variant_id, grade, price_cents, observed_at, source_id)
      VALUES ${placeholders}
      ON CONFLICT DO NOTHING
    `, values);

    insertCount += buffer.length;
    buffer = [];
  }

  for (let i = 0; i < anchors.length; i++) {
    const { variant_id, grade, price_cents, observed_at } = anchors[i];
    const anchorCents = parseInt(price_cents as any, 10);
    if (!anchorCents || anchorCents <= 0) continue;

    const rows = generateBackfill(variant_id, grade, anchorCents, new Date(observed_at));

    for (const row of rows) {
      const dateKey = row.observed_at.toISOString().slice(0, 10);
      const key = `${row.variant_id}|${row.grade}|${dateKey}`;
      if (existingSet.has(key)) { totalSkipped++; continue; }
      existingSet.add(key);
      buffer.push(row);
      totalGenerated++;
    }

    if (buffer.length >= BATCH_SIZE) await flushBuffer();

    if ((i + 1) % 500 === 0 || i === anchors.length - 1) {
      process.stdout.write(`  Progress: ${i+1}/${anchors.length} combos, ${totalGenerated} rows generated, ${insertCount} inserted\r`);
    }
  }

  await flushBuffer();
  console.log(`\n  Done. Generated: ${totalGenerated}, Skipped (already exist): ${totalSkipped}, Inserted: ${insertCount}`);

  // 4. Verify
  console.log('\n[4/4] Verifying...');
  const { rows: verify } = await pool.query(`
    SELECT 
      COUNT(*) as total,
      COUNT(DISTINCT variant_id || grade) as combos,
      MIN(observed_at)::date as earliest,
      MAX(observed_at)::date as latest,
      source_id
    FROM pf_price_history
    WHERE source_id = $1
    GROUP BY source_id
  `, [SOURCE_ID]);

  if (verify.length > 0) {
    const v = verify[0];
    console.log(`  Synthetic rows: ${v.total}`);
    console.log(`  Combos covered: ${v.combos}`);
    console.log(`  Date range: ${v.earliest} → ${v.latest}`);
  }

  await pool.end();
  console.log('\n✓ Backfill complete');
}

main().catch(err => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
