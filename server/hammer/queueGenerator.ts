import { pool } from '../db.js';

const LOG = '[HAMMER]';

const QUEUE_SIZES: Record<string, number> = {
  EQUITY: 400,
  INDEX: 20,
  OPTIONS: 20,
  CREDIT: 10,
  VOLATILITY: 5,
  SWAPS: 5,
  RATES: 0,
};

interface EquityCandidate {
  variant_id: string;
  work_name: string;
  issue_number: string;
  variant_description: string | null;
  asset_class: string;
  ref_grade: string;
  price_cents: number;
  sales_volume: number | null;
  cover_image_url: string | null;
  all_grade_prices: number[];
  diversity_bucket: string;
}

interface InstrumentCandidate {
  id: string;
  symbol: string;
  instrument_type: string;
  display_name: string;
  parameters: any;
  current_value: number;
  diversity_bucket: string;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function enforceDiversity<T extends { diversity_bucket: string }>(
  candidates: T[],
  queueSize: number,
  minimums?: Record<string, number>,
  franchiseKey?: (item: T) => string,
  maxPerFranchise?: number,
): T[] {
  const hardCap = Math.ceil(0.5 * queueSize);
  const result: T[] = [];
  const bucketCounts: Record<string, number> = {};
  const franchiseCounts: Record<string, number> = {};

  if (minimums) {
    for (const [bucket, min] of Object.entries(minimums)) {
      const bucketItems = shuffle(candidates.filter(c => c.diversity_bucket === bucket));
      let added = 0;
      for (const item of bucketItems) {
        if (added >= min) break;
        if (franchiseKey && maxPerFranchise) {
          const fk = franchiseKey(item);
          if ((franchiseCounts[fk] || 0) >= maxPerFranchise) continue;
          franchiseCounts[fk] = (franchiseCounts[fk] || 0) + 1;
        }
        result.push(item);
        bucketCounts[bucket] = (bucketCounts[bucket] || 0) + 1;
        added++;
      }
    }
  }

  const remaining = shuffle(candidates.filter(c => !result.includes(c)));

  for (const item of remaining) {
    if (result.length >= queueSize) break;

    const bucket = item.diversity_bucket;
    if ((bucketCounts[bucket] || 0) >= hardCap) continue;

    if (franchiseKey && maxPerFranchise) {
      const fk = franchiseKey(item);
      if ((franchiseCounts[fk] || 0) >= maxPerFranchise) continue;
      franchiseCounts[fk] = (franchiseCounts[fk] || 0) + 1;
    }

    result.push(item);
    bucketCounts[bucket] = (bucketCounts[bucket] || 0) + 1;
  }

  return result;
}

export async function getCurrentTick(): Promise<number> {
  const res = await pool.query('SELECT current_tick FROM hammer_tick_state WHERE id = 1');
  return res.rows.length > 0 ? res.rows[0].current_tick : 0;
}

export async function advanceTick(): Promise<number> {
  const res = await pool.query(`
    UPDATE hammer_tick_state SET current_tick = current_tick + 1, last_advanced_at = NOW()
    WHERE id = 1 RETURNING current_tick
  `);
  if (res.rows.length === 0) {
    await pool.query('INSERT INTO hammer_tick_state (id, current_tick) VALUES (1, 1) ON CONFLICT (id) DO UPDATE SET current_tick = hammer_tick_state.current_tick + 1, last_advanced_at = NOW()');
    const r2 = await pool.query('SELECT current_tick FROM hammer_tick_state WHERE id = 1');
    return r2.rows[0].current_tick;
  }
  const newTick = res.rows[0].current_tick;
  console.log(`${LOG} Advanced tick to ${newTick}`);
  return newTick;
}

async function checkQueuesExist(tickId: number): Promise<boolean> {
  const res = await pool.query('SELECT COUNT(*) as cnt FROM hammer_market_queues WHERE tick_id = $1', [tickId]);
  return parseInt(res.rows[0].cnt) > 0;
}

async function fetchEquityCandidates(): Promise<EquityCandidate[]> {
  const mainRes = await pool.query(`
    WITH ref_grades AS (
      SELECT
        v.id AS variant_id,
        v.asset_class,
        CASE
          WHEN v.asset_class = 'SOV' THEN COALESCE(
            -- Use the actual sovereign_grade computed by the enricher (may be sub-9.8)
            (SELECT i.sovereign_grade::text FROM pp_issues i
             WHERE i.id = v.issue_id AND i.sovereign_grade IS NOT NULL LIMIT 1),
            -- Fallback: 9.8 if priced in comic_market_instrument_grade_prices
            (SELECT gp.grade FROM comic_market_instrument_grade_prices gp
             WHERE gp.variant_id = v.id AND gp.grade = '9.8' AND gp.price_cents > 0 LIMIT 1),
            -- Fallback: highest available grade (excluding UNICORN_CALL grades)
            (SELECT gp.grade FROM comic_market_instrument_grade_prices gp
             WHERE gp.variant_id = v.id AND gp.price_cents > 0 AND gp.grade ~ '^[0-9]'
               AND gp.grade NOT IN ('9.9', '10.0')
             ORDER BY gp.grade::numeric DESC LIMIT 1)
          )
          ELSE COALESCE(
            (SELECT gp.grade FROM comic_market_instrument_grade_prices gp
             WHERE gp.variant_id = v.id AND gp.grade = '9.8' AND gp.price_cents > 0 LIMIT 1),
            (SELECT gp.grade FROM comic_market_instrument_grade_prices gp
             WHERE gp.variant_id = v.id AND gp.price_cents > 0 AND gp.grade ~ '^[0-9]'
               AND gp.grade NOT IN ('9.9', '10.0')
             ORDER BY gp.grade::numeric DESC LIMIT 1)
          )
        END AS ref_grade
      FROM comic_instrument_market_artifacts v
      WHERE v.is_priceable = true
        AND v.asset_class NOT IN ('UNICORN_CALL')
    )
    SELECT
      v.id AS variant_id,
      w.name AS work_name,
      i.issue_number,
      v.variant_description,
      v.asset_class,
      rg.ref_grade,
      gp.price_cents,
      gp.sales_volume
    FROM ref_grades rg
    JOIN comic_instrument_market_artifacts v ON v.id = rg.variant_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = rg.ref_grade AND gp.price_cents > 0
    WHERE rg.ref_grade IS NOT NULL
    ORDER BY gp.price_cents DESC
  `);

  if (mainRes.rows.length === 0) return [];

  const variantIds = mainRes.rows.map((r: any) => r.variant_id);

  const coverRes = await pool.query(
    `SELECT variant_id, image_url FROM pf_cover_evidence WHERE variant_id = ANY($1)`,
    [variantIds]
  );
  const coverMap: Record<string, string> = {};
  for (const row of coverRes.rows) {
    coverMap[row.variant_id] = row.image_url;
  }

  const allGradesRes = await pool.query(
    `SELECT variant_id, price_cents FROM comic_market_instrument_grade_prices WHERE variant_id = ANY($1)`,
    [variantIds]
  );
  const gradeMap: Record<string, number[]> = {};
  for (const row of allGradesRes.rows) {
    if (!gradeMap[row.variant_id]) gradeMap[row.variant_id] = [];
    gradeMap[row.variant_id].push(row.price_cents);
  }

  const topCount = Math.ceil(mainRes.rows.length * 0.2);

  return mainRes.rows.map((r: any, idx: number) => {
    let bucket = 'primary';
    if (idx < topCount) {
      bucket = 'key_issue';
    } else if (r.variant_description && r.variant_description.trim() !== '') {
      bucket = 'variant';
    } else if (r.sales_volume && r.sales_volume > 0) {
      bucket = 'high_liquidity';
    }

    return {
      variant_id: r.variant_id,
      work_name: r.work_name,
      issue_number: r.issue_number,
      variant_description: r.variant_description,
      asset_class: r.asset_class,
      ref_grade: r.ref_grade,
      price_cents: r.price_cents,
      sales_volume: r.sales_volume,
      cover_image_url: coverMap[r.variant_id] || null,
      all_grade_prices: gradeMap[r.variant_id] || [r.price_cents],
      diversity_bucket: bucket,
    };
  });
}

function buildEquitySnapshots(c: EquityCandidate) {
  const prices = c.all_grade_prices;
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const variance = prices.length > 1
    ? prices.reduce((s, p) => s + Math.pow(p - mean, 2), 0) / prices.length
    : 0;
  const stdDev = Math.sqrt(variance);
  const gradeUncertainty = mean > 0 ? Math.round((stdDev / mean) * 100) / 100 : 0;

  const volume = c.sales_volume || 0;
  const liquidityScore = volume > 10 ? 1.0 : volume > 0 ? 0.5 : 0.1;

  return {
    pricing: {
      fmv_cents: c.price_cents,
      grade: c.ref_grade,
      asset_class: c.asset_class,
      delta_30: 0,
      delta_90: 0,
    },
    risk: {
      liquidity_score: liquidityScore,
      grade_uncertainty: gradeUncertainty,
      census_volatility: Math.round(gradeUncertainty * 100) / 100,
    },
    liquidity: {
      score: liquidityScore,
      volume_24h: volume,
      bid_ask_spread: gradeUncertainty > 0 ? Math.round(gradeUncertainty * 500) : 50,
    },
  };
}

async function generateEquityQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const candidates = await fetchEquityCandidates();
  console.log(`${LOG} EQUITY: ${candidates.length} eligible candidates`);

  if (candidates.length === 0) {
    const qRes = await pool.query(
      `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('EQUITY', $1, 0, 0) RETURNING queue_id`,
      [tickId]
    );
    return { queueId: qRes.rows[0].queue_id, count: 0, eligible: 0 };
  }

  const selected = enforceDiversity(
    candidates,
    QUEUE_SIZES.EQUITY,
    undefined,
    (c) => c.work_name,
    25,
  );

  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('EQUITY', $1, $2, $3) RETURNING queue_id`,
    [tickId, candidates.length, selected.length]
  );
  const queueId = qRes.rows[0].queue_id;

  for (let i = 0; i < selected.length; i++) {
    const c = selected[i];
    const snaps = buildEquitySnapshots(c);
    await pool.query(
      `INSERT INTO hammer_queue_entries (queue_id, asset_id, asset_type, display_rank, diversity_bucket, pricing_snapshot, risk_snapshot, liquidity_snapshot, cover_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        queueId,
        c.variant_id,
        'comic_equity',
        i + 1,
        c.diversity_bucket,
        JSON.stringify(snaps.pricing),
        JSON.stringify(snaps.risk),
        JSON.stringify(snaps.liquidity),
        c.cover_image_url,
      ]
    );
  }

  return { queueId, count: selected.length, eligible: candidates.length };
}

function classifyIndex(symbol: string): string {
  if (symbol.includes('SPIDEY') || symbol.includes('HULK') || symbol.includes('AVENGERS') || symbol.includes('THOR')) {
    return 'character_index';
  }
  if (symbol.includes('GOLDEN') || symbol.includes('SILVER')) {
    return 'era_index';
  }
  return 'market_index';
}

async function generateIndexQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const res = await pool.query(
    `SELECT id, symbol, instrument_type, display_name, parameters, current_value FROM derived_instruments WHERE instrument_type = 'INDEX' AND is_active = true`
  );

  const candidates: InstrumentCandidate[] = res.rows.map((r: any) => ({
    id: r.id,
    symbol: r.symbol,
    instrument_type: r.instrument_type,
    display_name: r.display_name,
    parameters: typeof r.parameters === 'string' ? JSON.parse(r.parameters) : r.parameters,
    current_value: r.current_value,
    diversity_bucket: classifyIndex(r.symbol),
  }));

  console.log(`${LOG} INDEX: ${candidates.length} eligible candidates`);

  const selected = enforceDiversity(candidates, QUEUE_SIZES.INDEX);

  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('INDEX', $1, $2, $3) RETURNING queue_id`,
    [tickId, candidates.length, selected.length]
  );
  const queueId = qRes.rows[0].queue_id;

  for (let i = 0; i < selected.length; i++) {
    const c = selected[i];
    await pool.query(
      `INSERT INTO hammer_queue_entries (queue_id, asset_id, asset_type, display_rank, diversity_bucket, pricing_snapshot, risk_snapshot, liquidity_snapshot, cover_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        queueId,
        c.id,
        'index',
        i + 1,
        c.diversity_bucket,
        JSON.stringify({ level: c.current_value, delta_pct: 0 }),
        JSON.stringify({ tracking_error: 0, rebalance_risk: 0 }),
        JSON.stringify({ score: 1.0, volume_24h: 0, bid_ask_spread: 0 }),
        null,
      ]
    );
  }

  return { queueId, count: selected.length, eligible: candidates.length };
}

async function generateOptionsQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const res = await pool.query(
    `SELECT id, symbol, instrument_type, display_name, parameters, current_value FROM derived_instruments WHERE instrument_type = 'OPTION' AND is_active = true`
  );

  const candidates: InstrumentCandidate[] = res.rows.map((r: any) => {
    const params = typeof r.parameters === 'string' ? JSON.parse(r.parameters) : r.parameters;
    const optType = (params.option_type || '').toUpperCase();
    let bucket = 'spread';
    if (optType === 'CALL') bucket = 'call';
    else if (optType === 'PUT') bucket = 'put';
    return {
      id: r.id,
      symbol: r.symbol,
      instrument_type: r.instrument_type,
      display_name: r.display_name,
      parameters: params,
      current_value: r.current_value,
      diversity_bucket: bucket,
    };
  });

  console.log(`${LOG} OPTIONS: ${candidates.length} eligible candidates`);

  const selected = enforceDiversity(
    candidates,
    QUEUE_SIZES.OPTIONS,
    { call: 1, put: 1 },
  );

  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('OPTIONS', $1, $2, $3) RETURNING queue_id`,
    [tickId, candidates.length, selected.length]
  );
  const queueId = qRes.rows[0].queue_id;

  for (let i = 0; i < selected.length; i++) {
    const c = selected[i];
    const p = c.parameters;
    await pool.query(
      `INSERT INTO hammer_queue_entries (queue_id, asset_id, asset_type, display_rank, diversity_bucket, pricing_snapshot, risk_snapshot, liquidity_snapshot, cover_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        queueId,
        c.id,
        'option',
        i + 1,
        c.diversity_bucket,
        JSON.stringify({ premium_cents: c.current_value, strike: p.strike || 0, iv: p.iv || 0.3, expiry_tick: p.expiry || 0 }),
        JSON.stringify({ delta: 0, gamma: 0, theta: 0, vega: 0 }),
        JSON.stringify({ score: 0.5, volume_24h: 0, bid_ask_spread: 0 }),
        null,
      ]
    );
  }

  return { queueId, count: selected.length, eligible: candidates.length };
}

function classifyBond(symbol: string, params: any): string {
  const sym = symbol.toUpperCase();
  if (sym.includes('MUNI')) return 'municipal';
  if (sym.includes('TRUST')) return 'trust';
  return 'corporate';
}

async function generateCreditQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const res = await pool.query(
    `SELECT id, symbol, instrument_type, display_name, parameters, current_value FROM derived_instruments WHERE instrument_type = 'BOND' AND is_active = true`
  );

  const candidates: InstrumentCandidate[] = res.rows.map((r: any) => {
    const params = typeof r.parameters === 'string' ? JSON.parse(r.parameters) : r.parameters;
    return {
      id: r.id,
      symbol: r.symbol,
      instrument_type: r.instrument_type,
      display_name: r.display_name,
      parameters: params,
      current_value: r.current_value,
      diversity_bucket: classifyBond(r.symbol, params),
    };
  });

  console.log(`${LOG} CREDIT: ${candidates.length} eligible candidates`);

  const buckets = Array.from(new Set(candidates.map(c => c.diversity_bucket)));
  const minimums: Record<string, number> = {};
  for (const b of buckets) minimums[b] = 1;

  const selected = enforceDiversity(candidates, QUEUE_SIZES.CREDIT, minimums);

  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('CREDIT', $1, $2, $3) RETURNING queue_id`,
    [tickId, candidates.length, selected.length]
  );
  const queueId = qRes.rows[0].queue_id;

  for (let i = 0; i < selected.length; i++) {
    const c = selected[i];
    const p = c.parameters;
    await pool.query(
      `INSERT INTO hammer_queue_entries (queue_id, asset_id, asset_type, display_rank, diversity_bucket, pricing_snapshot, risk_snapshot, liquidity_snapshot, cover_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        queueId,
        c.id,
        'bond',
        i + 1,
        c.diversity_bucket,
        JSON.stringify({
          price_pct: c.current_value / 100,
          coupon: p.coupon_rate || 0,
          yield: p.yield_rate || 0,
          maturity_tick: p.maturity_tick || 0,
          credit_rating: p.rating || 'NR',
        }),
        JSON.stringify({ default_probability: 0, spread_risk: p.spread_bps || 0, duration_risk: p.duration_factor || 0 }),
        JSON.stringify({ score: 0.5, volume_24h: 0, bid_ask_spread: 0 }),
        null,
      ]
    );
  }

  return { queueId, count: selected.length, eligible: candidates.length };
}

async function generateVolatilityQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const res = await pool.query(
    `SELECT id, symbol, instrument_type, display_name, parameters, current_value FROM derived_instruments WHERE instrument_type = 'VOLATILITY' AND is_active = true`
  );

  const candidates: InstrumentCandidate[] = res.rows.map((r: any) => ({
    id: r.id,
    symbol: r.symbol,
    instrument_type: r.instrument_type,
    display_name: r.display_name,
    parameters: typeof r.parameters === 'string' ? JSON.parse(r.parameters) : r.parameters,
    current_value: r.current_value,
    diversity_bucket: 'volatility',
  }));

  console.log(`${LOG} VOLATILITY: ${candidates.length} eligible candidates`);

  const selected = enforceDiversity(candidates, QUEUE_SIZES.VOLATILITY);

  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('VOLATILITY', $1, $2, $3) RETURNING queue_id`,
    [tickId, candidates.length, selected.length]
  );
  const queueId = qRes.rows[0].queue_id;

  for (let i = 0; i < selected.length; i++) {
    const c = selected[i];
    await pool.query(
      `INSERT INTO hammer_queue_entries (queue_id, asset_id, asset_type, display_rank, diversity_bucket, pricing_snapshot, risk_snapshot, liquidity_snapshot, cover_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        queueId,
        c.id,
        'volatility',
        i + 1,
        c.diversity_bucket,
        JSON.stringify({ level: c.current_value, delta: 0, lookback_ticks: 0 }),
        JSON.stringify({ regime_risk: 0, mean_reversion_speed: 0 }),
        JSON.stringify({ score: 0.5, volume_24h: 0, bid_ask_spread: 0 }),
        null,
      ]
    );
  }

  return { queueId, count: selected.length, eligible: candidates.length };
}

async function generateSwapsQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const res = await pool.query(
    `SELECT id, symbol, instrument_type, display_name, parameters, current_value FROM derived_instruments WHERE instrument_type = 'SWAP' AND is_active = true`
  );

  const candidates: InstrumentCandidate[] = res.rows.map((r: any) => {
    const params = typeof r.parameters === 'string' ? JSON.parse(r.parameters) : r.parameters;
    const swapType = (params.swap_type || '').toUpperCase();
    let bucket = 'total_return';
    if (swapType === 'VARIANCE') bucket = 'variance';
    return {
      id: r.id,
      symbol: r.symbol,
      instrument_type: r.instrument_type,
      display_name: r.display_name,
      parameters: params,
      current_value: r.current_value,
      diversity_bucket: bucket,
    };
  });

  console.log(`${LOG} SWAPS: ${candidates.length} eligible candidates`);

  const selected = enforceDiversity(candidates, QUEUE_SIZES.SWAPS);

  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('SWAPS', $1, $2, $3) RETURNING queue_id`,
    [tickId, candidates.length, selected.length]
  );
  const queueId = qRes.rows[0].queue_id;

  for (let i = 0; i < selected.length; i++) {
    const c = selected[i];
    const p = c.parameters;
    await pool.query(
      `INSERT INTO hammer_queue_entries (queue_id, asset_id, asset_type, display_rank, diversity_bucket, pricing_snapshot, risk_snapshot, liquidity_snapshot, cover_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        queueId,
        c.id,
        'swap',
        i + 1,
        c.diversity_bucket,
        JSON.stringify({
          notional_cents: p.notional || 0,
          net_exposure_cents: c.current_value,
          margin_required_cents: Math.round((p.notional || 0) * 0.1),
        }),
        JSON.stringify({ counterparty_risk: 0, mark_to_market: c.current_value }),
        JSON.stringify({ score: 0.3, volume_24h: 0, bid_ask_spread: 0 }),
        null,
      ]
    );
  }

  return { queueId, count: selected.length, eligible: candidates.length };
}

async function generateRatesQueue(tickId: number): Promise<{ queueId: string; count: number; eligible: number }> {
  const qRes = await pool.query(
    `INSERT INTO hammer_market_queues (surface_type, tick_id, total_eligible, queue_size) VALUES ('RATES', $1, 0, 0) RETURNING queue_id`,
    [tickId]
  );
  return { queueId: qRes.rows[0].queue_id, count: 0, eligible: 0 };
}

export async function generateHammerQueues(): Promise<{ tickId: number; surfaces: Record<string, number> }> {
  const tickId = await getCurrentTick();
  console.log(`${LOG} Generating queues for tick ${tickId}...`);

  const alreadyExists = await checkQueuesExist(tickId);
  if (alreadyExists) {
    console.log(`${LOG} Queues already exist for tick ${tickId}, skipping (idempotent)`);
    const existing = await pool.query(
      `SELECT surface_type, queue_size FROM hammer_market_queues WHERE tick_id = $1`,
      [tickId]
    );
    const surfaces: Record<string, number> = {};
    for (const row of existing.rows) {
      surfaces[row.surface_type] = row.queue_size;
    }
    return { tickId, surfaces };
  }

  const surfaces: Record<string, number> = {};

  const equity = await generateEquityQueue(tickId);
  surfaces.EQUITY = equity.count;
  console.log(`${LOG} EQUITY queue: ${equity.count}/${equity.eligible} items`);

  const index = await generateIndexQueue(tickId);
  surfaces.INDEX = index.count;
  console.log(`${LOG} INDEX queue: ${index.count}/${index.eligible} items`);

  const options = await generateOptionsQueue(tickId);
  surfaces.OPTIONS = options.count;
  console.log(`${LOG} OPTIONS queue: ${options.count}/${options.eligible} items`);

  const credit = await generateCreditQueue(tickId);
  surfaces.CREDIT = credit.count;
  console.log(`${LOG} CREDIT queue: ${credit.count}/${credit.eligible} items`);

  const volatility = await generateVolatilityQueue(tickId);
  surfaces.VOLATILITY = volatility.count;
  console.log(`${LOG} VOLATILITY queue: ${volatility.count}/${volatility.eligible} items`);

  const swaps = await generateSwapsQueue(tickId);
  surfaces.SWAPS = swaps.count;
  console.log(`${LOG} SWAPS queue: ${swaps.count}/${swaps.eligible} items`);

  const rates = await generateRatesQueue(tickId);
  surfaces.RATES = rates.count;
  console.log(`${LOG} RATES queue: ${rates.count} items (placeholder)`);

  console.log(`${LOG} Queue generation complete for tick ${tickId}:`, surfaces);
  return { tickId, surfaces };
}
