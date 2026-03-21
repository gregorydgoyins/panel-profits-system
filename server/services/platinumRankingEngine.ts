import pg from 'pg';
import { classifyRow, POOL_DEFINITIONS, LANE_DEFINITIONS, type PoolId, type RawAuctionRow } from './platinumMarketClassifier.js';
import { applyBandMultiplier, getBandMultiplier, getBandId, ALPHA, BAND_TABLE } from './platinumBandMultiplier.js';

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

export interface PoolARow {
  id: number;
  baseline_rank: number;
  price: number;
  series_title: string | null;
}

export interface PoolBRow {
  id: number;
  baseline_rank: number;
  adjusted_rank: number;
  baseline_price: number;
  adjusted_price: number;
  grade: number;
  band_id: string;
  multiplier: number;
  series_title: string | null;
  lane_id: 'lane2';
  lane_sub: 'calibrated' | 'entry';
}

export interface PoolCRow {
  id: number;
  baseline_rank: number;
  price: number;
  grade: number;
  series_title: string | null;
  trophy_flag: true;
}

export interface SubSpineRow {
  id: number;
  baseline_rank: number;
  price: number;
  series_title: string | null;
  lane_id: 'lane2_5';
}

export interface RankingResult {
  poolA: PoolARow[];
  poolB: PoolBRow[];
  poolC: PoolCRow[];
  subSpine: SubSpineRow[];
  poolSizes: Record<PoolId, number>;
  alpha: number;
  pool_definitions: Record<PoolId, string>;
  lane_definitions: typeof LANE_DEFINITIONS;
}

function sortDesc<T>(arr: T[], key: keyof T): T[] {
  return [...arr].sort((a, b) => (b[key] as number) - (a[key] as number));
}

function assignRanks<T extends object>(sorted: T[], rankField: string): T[] {
  return sorted.map((row, i) => ({ ...row, [rankField]: i + 1 }));
}

export async function rankAllPools(): Promise<RankingResult> {
  const client = await pool.connect();

  const { rows } = await client.query<{
    id: number;
    grade_numeric: string | null;
    realized_price_usd: string;
    series_title: string | null;
    grading_company: string | null;
  }>(`
    SELECT
      id,
      grade_numeric,
      realized_price_usd,
      series_title,
      grading_company
    FROM platinum_auction_realized
    WHERE realized_price_usd IS NOT NULL
    ORDER BY realized_price_usd DESC
  `);

  client.release();

  const buckets: {
    A: RawAuctionRow[];
    B: RawAuctionRow[];
    C: RawAuctionRow[];
    sub_spine: RawAuctionRow[];
  } = { A: [], B: [], C: [], sub_spine: [] };

  for (const r of rows) {
    const raw: RawAuctionRow = {
      id:                 r.id,
      grade_numeric:      r.grade_numeric !== null ? parseFloat(r.grade_numeric) : null,
      grading_company:    r.grading_company,
      realized_price_usd: parseFloat(r.realized_price_usd),
      series_title:       r.series_title,
    };
    const { pool: p } = classifyRow(raw);
    buckets[p].push(raw);
  }

  // ── Pool A ─────────────────────────────────────────────────────────────────

  const poolASorted = sortDesc(buckets.A, 'realized_price_usd');
  const poolA: PoolARow[] = poolASorted.map((r, i) => ({
    id:            r.id,
    baseline_rank: i + 1,
    price:         r.realized_price_usd,
    series_title:  r.series_title ?? null,
  }));

  // ── Pool B ─────────────────────────────────────────────────────────────────

  const poolBWithAdj = buckets.B.map(r => ({
    ...r,
    adjusted_price: applyBandMultiplier(r.realized_price_usd, r.grade_numeric!),
    band_id:        getBandId(r.grade_numeric!),
    multiplier:     getBandMultiplier(r.grade_numeric!),
  }));

  const poolBBaselineSorted = sortDesc(poolBWithAdj, 'realized_price_usd');
  const baselineRankMap: Record<number, number> = {};
  poolBBaselineSorted.forEach((r, i) => { baselineRankMap[r.id] = i + 1; });

  const poolBAdjSorted = sortDesc(poolBWithAdj, 'adjusted_price');
  const poolB: PoolBRow[] = poolBAdjSorted.map((r, i) => ({
    id:             r.id,
    baseline_rank:  baselineRankMap[r.id],
    adjusted_rank:  i + 1,
    baseline_price: r.realized_price_usd,
    adjusted_price: +r.adjusted_price.toFixed(2),
    grade:          r.grade_numeric!,
    band_id:        r.band_id,
    multiplier:     r.multiplier,
    series_title:   r.series_title ?? null,
    lane_id:        'lane2' as const,
    lane_sub:       (r.grade_numeric! < 6.0 ? 'entry' : 'calibrated') as 'calibrated' | 'entry',
  }));

  // ── Pool C ─────────────────────────────────────────────────────────────────

  const poolCSorted = sortDesc(buckets.C, 'realized_price_usd');
  const poolC: PoolCRow[] = poolCSorted.map((r, i) => ({
    id:            r.id,
    baseline_rank: i + 1,
    price:         r.realized_price_usd,
    grade:         r.grade_numeric!,
    series_title:  r.series_title ?? null,
    trophy_flag:   true,
  }));

  // ── Sub-spine ──────────────────────────────────────────────────────────────

  const subSpineSorted = sortDesc(buckets.sub_spine, 'realized_price_usd');
  const subSpine: SubSpineRow[] = subSpineSorted.map((r, i) => ({
    id:            r.id,
    baseline_rank: i + 1,
    price:         r.realized_price_usd,
    series_title:  r.series_title ?? null,
    lane_id:       'lane2_5' as const,
  }));

  return {
    poolA,
    poolB,
    poolC,
    subSpine,
    poolSizes: {
      A:         poolA.length,
      B:         poolB.length,
      C:         poolC.length,
      sub_spine: subSpine.length,
    },
    alpha:            ALPHA,
    pool_definitions: POOL_DEFINITIONS,
    lane_definitions: LANE_DEFINITIONS,
  };
}
