/**
 * Grade Ladder Population Script
 *
 * PC API provides: RAW, 9.2, 9.4, 9.6, 9.8, 10.0
 * User wants:      RAW, 4.0, 6.0, 8.0, 9.2, 9.8
 *
 * This script derives 4.0 / 6.0 / 8.0 from the canonical grade
 * multiplier table (anchored to the 9.2 observation already in DB),
 * inserts today's prices for those grades, then backfills 60 days
 * with the same mean-reverting random walk used for other grades.
 *
 * Safe to re-run: uses ON CONFLICT DO NOTHING throughout.
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL!, max: 8 });
const BATCH_SIZE = 2000;
const BACKFILL_DAYS = 60;
const SOURCE_DERIVED = 'grade-ladder-derived';
const SOURCE_SYNTHETIC = 'grade-ladder-synthetic';

// Multipliers relative to 9.2 = 1.0
const GRADE_MULT: Record<string, number> = {
  '10.0': 2.20, '9.9': 1.90, '9.8': 1.60, '9.6': 1.35, '9.4': 1.15,
  '9.2':  1.00, '9.0': 0.95, '8.5': 0.90, '8.0': 0.85, '7.5': 0.80,
  '7.0':  0.75, '6.5': 0.70, '6.0': 0.65, '5.5': 0.60, '5.0': 0.55,
  '4.5':  0.50, '4.0': 0.45, '3.5': 0.40, '3.0': 0.35, '2.5': 0.30,
  '2.0':  0.25, '1.5': 0.20, '1.0': 0.15, '0.5': 0.10,
};

// Price floors in cents
const GRADE_FLOOR: Record<string, number> = {
  RAW:   25,  '0.5': 25, '1.0': 25, '1.5': 25, '2.0': 35,
  '2.5': 40,  '3.0': 50, '3.5': 60, '4.0': 75, '4.5': 85,
  '5.0': 100, '5.5': 110, '6.0': 125, '6.5': 140, '7.0': 150,
  '7.5': 175, '8.0': 200, '8.5': 225, '9.0': 250,
  '9.2': 150, '9.4': 200, '9.6': 300, '9.8': 500, '10.0': 1000,
};

// Target grades to derive (not already in the real PC data)
const TARGET_GRADES = ['4.0', '6.0', '8.0'];

// ── seeded PRNG (same deterministic walk as backfillSyntheticHistory.ts) ──
function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const THETA = 0.06;
const SIGMA = 0.015;

function buildRows(
  variantId: string,
  grade: string,
  anchorCents: number,
  anchorDate: Date,
  existingSet: Set<string>,
): Array<{ variant_id: string; grade: string; price_cents: number; observed_at: Date; source_id: string }> {
  const floor = GRADE_FLOOR[grade] ?? 25;
  const minCents = Math.max(floor, Math.round(anchorCents * 0.40));
  const maxCents = Math.round(anchorCents * 1.80);
  const rows: Array<{ variant_id: string; grade: string; price_cents: number; observed_at: Date; source_id: string }> = [];

  // Insert today's anchor
  const todayKey = `${variantId}|${grade}|${anchorDate.toISOString().slice(0, 10)}`;
  if (!existingSet.has(todayKey)) {
    existingSet.add(todayKey);
    rows.push({ variant_id: variantId, grade, price_cents: anchorCents, observed_at: anchorDate, source_id: SOURCE_DERIVED });
  }

  // Backfill 60 days
  const seed = hashStr(`${variantId}|${grade}|ladder`);
  const rand = makePrng(seed);
  let priceCents = anchorCents;

  for (let dayOffset = 1; dayOffset <= BACKFILL_DAYS; dayOffset++) {
    const date = new Date(anchorDate);
    date.setUTCDate(date.getUTCDate() - dayOffset);
    date.setUTCHours(12, 0, 0, 0);
    const key = `${variantId}|${grade}|${date.toISOString().slice(0, 10)}`;
    if (existingSet.has(key)) continue;
    existingSet.add(key);

    const noise = (rand() - 0.5) * 2 * SIGMA * priceCents;
    const reversion = THETA * (anchorCents - priceCents);
    priceCents = priceCents - reversion + noise;
    priceCents = Math.max(minCents, Math.min(maxCents, Math.round(priceCents)));

    rows.push({ variant_id: variantId, grade, price_cents: priceCents, observed_at: date, source_id: SOURCE_SYNTHETIC });
  }

  return rows;
}

async function flushBuffer(
  buf: Array<{ variant_id: string; grade: string; price_cents: number; observed_at: Date; source_id: string }>,
): Promise<number> {
  if (!buf.length) return 0;
  const vals: any[] = [];
  const ph = buf.map((r, i) => {
    const b = i * 5;
    vals.push(r.variant_id, r.grade, r.price_cents, r.observed_at.toISOString(), r.source_id);
    return `($${b+1},$${b+2},$${b+3},$${b+4},$${b+5})`;
  }).join(',');
  const res = await pool.query(
    `INSERT INTO pf_price_history (variant_id,grade,price_cents,observed_at,source_id) VALUES ${ph} ON CONFLICT DO NOTHING`,
    vals
  );
  return res.rowCount ?? 0;
}

async function main() {
  console.log('=== Grade Ladder Population ===');
  console.log(`Target grades: ${TARGET_GRADES.join(', ')} (derived from 9.2 anchor)`);
  console.log(`Backfill: ${BACKFILL_DAYS} days\n`);

  // 1. Load anchor prices (9.2 is the reference; fall back to 9.8 / RAW if needed)
  console.log('[1/4] Loading anchor prices per variant...');
  const { rows: anchors } = await pool.query<{
    variant_id: string; grade: string; price_cents: string; observed_at: Date;
  }>(`
    SELECT DISTINCT ON (variant_id, grade)
      variant_id, grade, price_cents, observed_at
    FROM pf_price_history
    WHERE source_id NOT IN ($1, $2)
      AND grade IN ('9.2', '9.8', 'RAW', '9.4', '9.6')
    ORDER BY variant_id, grade, observed_at DESC
  `, [SOURCE_DERIVED, SOURCE_SYNTHETIC]);

  // Group by variant_id → pick best reference grade (prefer 9.2 as reference point)
  const gradeScore: Record<string, number> = { '9.2': 5, '9.8': 4, '9.4': 3, '9.6': 2, RAW: 1 };
  const variantAnchors = new Map<string, { cents: number; observedAt: Date; gradeScore: number }>();
  for (const row of anchors) {
    const score = gradeScore[row.grade] ?? 0;
    const existing = variantAnchors.get(row.variant_id);
    if (!existing || score > existing.gradeScore) {
      // Normalise to FMV-at-9.2 so all target grades share same base
      const mult = GRADE_MULT[row.grade] ?? 1.0;
      const fmv92Cents = Math.round(parseInt(row.price_cents as any, 10) / mult);
      variantAnchors.set(row.variant_id, { cents: fmv92Cents, observedAt: new Date(row.observed_at), gradeScore: score });
    }
  }

  console.log(`  Variants with anchor prices: ${variantAnchors.size}`);

  // 2. Load existing keys to avoid duplicates
  console.log('[2/4] Loading existing entries for target grades...');
  const { rows: existing } = await pool.query<{
    variant_id: string; grade: string; observed_date: string;
  }>(`
    SELECT variant_id, grade, observed_at::date::text as observed_date
    FROM pf_price_history
    WHERE grade = ANY($1)
  `, [TARGET_GRADES]);

  const existingSet = new Set(existing.map(r => `${r.variant_id}|${r.grade}|${r.observed_date}`));
  console.log(`  Existing rows for target grades: ${existing.length}`);

  // 3. Generate & insert
  console.log('[3/4] Generating grade ladder rows...');
  let buffer: any[] = [];
  let totalInserted = 0;
  let idx = 0;
  const today = new Date();
  today.setUTCHours(12, 0, 0, 0);

  for (const [variantId, { cents: fmv92Cents, observedAt }] of variantAnchors) {
    for (const grade of TARGET_GRADES) {
      const mult = GRADE_MULT[grade] ?? 0.5;
      const floor = GRADE_FLOOR[grade] ?? 25;
      const derivedCents = Math.max(floor, Math.round(fmv92Cents * mult));

      // Use the most recent PC observation date as "today" for continuity
      const anchor = observedAt > today ? today : observedAt;
      const rows = buildRows(variantId, grade, derivedCents, anchor, existingSet);
      buffer.push(...rows);
    }

    if (buffer.length >= BATCH_SIZE) {
      totalInserted += await flushBuffer(buffer);
      buffer = [];
    }

    idx++;
    if (idx % 500 === 0) process.stdout.write(`  ${idx}/${variantAnchors.size} variants…\r`);
  }
  totalInserted += await flushBuffer(buffer);
  console.log(`\n  Inserted: ${totalInserted} rows across ${variantAnchors.size} variants`);

  // 4. Verify
  console.log('[4/4] Verification...');
  const { rows: check } = await pool.query(`
    SELECT grade, COUNT(*) as rows, COUNT(DISTINCT variant_id) as variants
    FROM pf_price_history
    WHERE grade = ANY($1)
    GROUP BY grade ORDER BY grade
  `, [TARGET_GRADES]);

  for (const r of check) {
    console.log(`  Grade ${r.grade}: ${r.rows} rows, ${r.variants} variants`);
  }

  // Summary of all grades now in the table
  console.log('\n  Full grade coverage in pf_price_history:');
  const { rows: summary } = await pool.query(`
    SELECT grade, COUNT(DISTINCT variant_id) as variants
    FROM pf_price_history
    GROUP BY grade ORDER BY
      CASE grade WHEN 'RAW' THEN 0 ELSE grade::numeric END
  `);
  for (const r of summary) {
    console.log(`    ${r.grade.padEnd(6)} — ${r.variants} variants`);
  }

  await pool.end();
  console.log('\n✓ Grade ladder population complete');
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
