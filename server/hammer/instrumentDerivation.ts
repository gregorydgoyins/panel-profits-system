import { pool } from '../db.js';

const LOG = '[INSTRUMENT-ENGINE]';

interface VariantRow {
  variant_id: string;
  work_name: string;
  issue_year: number | null;
  price_cents: number;
}

interface InstrumentRow {
  instrument_type: string;
  symbol: string;
  display_name: string;
  description: string;
  underlying_ids: any;
  parameters: any;
  current_value: number;
  value_unit: string;
  tick_updated: number;
  is_active: boolean;
}

async function getCurrentTick(): Promise<number> {
  const res = await pool.query('SELECT current_tick FROM hammer_tick_state WHERE id = 1');
  return res.rows.length > 0 ? res.rows[0].current_tick : 0;
}

async function fetchPriceableVariants(): Promise<VariantRow[]> {
  const res = await pool.query(`
    SELECT v.id AS variant_id, w.name AS work_name, i.year AS issue_year, gp.price_cents
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
    WHERE v.is_priceable = true AND gp.grade = '9.8'
    ORDER BY gp.price_cents DESC
  `);
  return res.rows;
}

function groupByFranchise(rows: VariantRow[]): Record<string, VariantRow[]> {
  const groups: Record<string, VariantRow[]> = {};
  for (const row of rows) {
    const name = row.work_name;
    let franchise: string;
    if (name === 'Amazing Spider-Man' || name === 'Spider-Man') {
      franchise = 'SPIDEY';
    } else if (name === 'Hulk' || name === 'Incredible Hulk') {
      franchise = 'HULK';
    } else if (name === 'Avengers') {
      franchise = 'AVENGERS';
    } else if (name === 'Thor') {
      franchise = 'THOR';
    } else {
      franchise = name.toUpperCase().replace(/\s+/g, '-');
    }
    if (!groups[franchise]) groups[franchise] = [];
    groups[franchise].push(row);
  }
  return groups;
}

function computeIndexLevel(prices: number[]): number {
  if (prices.length === 0) return 0;
  const sum = prices.reduce((a, b) => a + b, 0);
  const divisor = sum / 1000;
  return Math.round(sum / divisor);
}

function computeIndexLevelFromPrices(prices: number[]): { level: number; divisor: number } {
  if (prices.length === 0) return { level: 0, divisor: 1 };
  const sum = prices.reduce((a, b) => a + b, 0);
  const divisor = sum / 1000;
  return { level: Math.round(sum / divisor), divisor };
}

function computeVolatilityFromPrices(prices: number[]): number {
  if (prices.length < 2) return 0;
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  return Math.round(cv * 100 * 20);
}

function generateIndices(allVariants: VariantRow[], groups: Record<string, VariantRow[]>): InstrumentRow[] {
  const instruments: InstrumentRow[] = [];
  const tick = 0;

  const franchiseConfigs: Array<{ symbol: string; name: string; desc: string; key: string }> = [
    { symbol: 'PP-SPIDEY', name: 'Spider-Man Index', desc: 'Weighted average of all Spider-Man/Amazing Spider-Man variant 9.8 prices', key: 'SPIDEY' },
    { symbol: 'PP-HULK', name: 'Hulk Index', desc: 'Weighted average of all Hulk/Incredible Hulk variant 9.8 prices', key: 'HULK' },
    { symbol: 'PP-AVENGERS', name: 'Avengers Index', desc: 'Weighted average of all Avengers variant 9.8 prices', key: 'AVENGERS' },
    { symbol: 'PP-THOR', name: 'Thor Index', desc: 'Weighted average of all Thor variant 9.8 prices', key: 'THOR' },
  ];

  for (const cfg of franchiseConfigs) {
    const variants = groups[cfg.key] || [];
    const prices = variants.map(v => v.price_cents);
    const { level, divisor } = computeIndexLevelFromPrices(prices);
    instruments.push({
      instrument_type: 'INDEX',
      symbol: cfg.symbol,
      display_name: cfg.name,
      description: cfg.desc,
      underlying_ids: variants.map(v => v.variant_id),
      parameters: { constituents: prices.length, divisor, base: 1000, franchise: cfg.key },
      current_value: level,
      value_unit: 'INDEX',
      tick_updated: tick,
      is_active: true,
    });
  }

  const top50 = allVariants.slice(0, 50);
  const top50Prices = top50.map(v => v.price_cents);
  const { level: marvel50Level, divisor: marvel50Divisor } = computeIndexLevelFromPrices(top50Prices);
  instruments.push({
    instrument_type: 'INDEX',
    symbol: 'PP-MARVEL50',
    display_name: 'Top 50 Marvel Index',
    description: 'Top 50 priceable variants by 9.8 price, equal weighted',
    underlying_ids: top50.map(v => v.variant_id),
    parameters: { constituents: top50.length, divisor: marvel50Divisor, base: 1000, method: 'equal_weighted' },
    current_value: marvel50Level,
    value_unit: 'INDEX',
    tick_updated: tick,
    is_active: true,
  });

  const goldenAge = allVariants.filter(v => v.issue_year !== null && v.issue_year <= 1956);
  const goldenPrices = goldenAge.map(v => v.price_cents);
  if (goldenPrices.length > 0) {
    const { level: goldenLevel, divisor: goldenDivisor } = computeIndexLevelFromPrices(goldenPrices);
    instruments.push({
      instrument_type: 'INDEX',
      symbol: 'PP-GOLDEN',
      display_name: 'Golden Age Index',
      description: 'Variants with year <= 1956',
      underlying_ids: goldenAge.map(v => v.variant_id),
      parameters: { constituents: goldenPrices.length, divisor: goldenDivisor, base: 1000, era: 'golden' },
      current_value: goldenLevel,
      value_unit: 'INDEX',
      tick_updated: tick,
      is_active: true,
    });
  } else {
    instruments.push({
      instrument_type: 'INDEX',
      symbol: 'PP-GOLDEN',
      display_name: 'Golden Age Index',
      description: 'Variants with year <= 1956 (awaiting data)',
      underlying_ids: [],
      parameters: { constituents: 0, divisor: 1, base: 1000, era: 'golden', status: 'no_constituents' },
      current_value: 0,
      value_unit: 'INDEX',
      tick_updated: tick,
      is_active: false,
    });
  }

  const silverAge = allVariants.filter(v => v.issue_year !== null && v.issue_year >= 1956 && v.issue_year <= 1970);
  const silverPrices = silverAge.map(v => v.price_cents);
  if (silverPrices.length > 0) {
    const { level: silverLevel, divisor: silverDivisor } = computeIndexLevelFromPrices(silverPrices);
    instruments.push({
      instrument_type: 'INDEX',
      symbol: 'PP-SILVER',
      display_name: 'Silver Age Index',
      description: 'Variants with year 1956-1970',
      underlying_ids: silverAge.map(v => v.variant_id),
      parameters: { constituents: silverPrices.length, divisor: silverDivisor, base: 1000, era: 'silver' },
      current_value: silverLevel,
      value_unit: 'INDEX',
      tick_updated: tick,
      is_active: true,
    });
  } else {
    instruments.push({
      instrument_type: 'INDEX',
      symbol: 'PP-SILVER',
      display_name: 'Silver Age Index',
      description: 'Variants with year 1956-1970 (awaiting data)',
      underlying_ids: [],
      parameters: { constituents: 0, divisor: 1, base: 1000, era: 'silver', status: 'no_constituents' },
      current_value: 0,
      value_unit: 'INDEX',
      tick_updated: tick,
      is_active: false,
    });
  }

  const top20 = allVariants.slice(0, 20);
  const top20Prices = top20.map(v => v.price_cents);
  const { level: keysLevel, divisor: keysDivisor } = computeIndexLevelFromPrices(top20Prices);
  instruments.push({
    instrument_type: 'INDEX',
    symbol: 'PP-KEYS',
    display_name: 'Key Issues Index',
    description: 'Top 20 highest-valued variants',
    underlying_ids: top20.map(v => v.variant_id),
    parameters: { constituents: top20.length, divisor: keysDivisor, base: 1000, method: 'top_value' },
    current_value: keysLevel,
    value_unit: 'INDEX',
    tick_updated: tick,
    is_active: true,
  });

  const allPrices = allVariants.map(v => v.price_cents);
  const volLevel = computeVolatilityFromPrices(allPrices);
  instruments.push({
    instrument_type: 'INDEX',
    symbol: 'PP-VOL',
    display_name: 'Market Volatility Index',
    description: 'Computed from price dispersion across all variants',
    underlying_ids: [],
    parameters: { constituents: allPrices.length, method: 'coefficient_of_variation', base_scale: 20 },
    current_value: volLevel,
    value_unit: 'INDEX',
    tick_updated: tick,
    is_active: true,
  });

  return instruments;
}

function generateOptions(indices: InstrumentRow[], currentTick: number): InstrumentRow[] {
  const instruments: InstrumentRow[] = [];
  const optionableIndices = ['PP-SPIDEY', 'PP-HULK', 'PP-AVENGERS', 'PP-THOR', 'PP-MARVEL50', 'PP-KEYS'];
  const IV = 0.30;
  const ticksRemaining = 30;
  const expiry = currentTick + ticksRemaining;

  for (const idx of indices) {
    if (!optionableIndices.includes(idx.symbol) || idx.current_value <= 0) continue;

    const level = idx.current_value;
    const callStrike = Math.round(level * 1.05);
    const putStrike = Math.round(level * 0.95);
    const timeValue = (t: number) => Math.round(0.05 * t * Math.sqrt(ticksRemaining / 252));

    const callIntrinsic = Math.max(0, level - callStrike);
    const callPremium = callIntrinsic + timeValue(callStrike);
    const callSymbol = `${idx.symbol}-C-${callStrike}-T${ticksRemaining}`;

    instruments.push({
      instrument_type: 'OPTION',
      symbol: callSymbol,
      display_name: `${idx.display_name} Call ${callStrike}`,
      description: `Call option on ${idx.symbol}, strike ${callStrike}, expiry tick ${expiry}`,
      underlying_ids: [idx.symbol],
      parameters: { underlying: idx.symbol, option_type: 'CALL', strike: callStrike, expiry, iv: IV, ticks_remaining: ticksRemaining },
      current_value: callPremium,
      value_unit: 'USD',
      tick_updated: currentTick,
      is_active: true,
    });

    const putIntrinsic = Math.max(0, putStrike - level);
    const putPremium = putIntrinsic + timeValue(putStrike);
    const putSymbol = `${idx.symbol}-P-${putStrike}-T${ticksRemaining}`;

    instruments.push({
      instrument_type: 'OPTION',
      symbol: putSymbol,
      display_name: `${idx.display_name} Put ${putStrike}`,
      description: `Put option on ${idx.symbol}, strike ${putStrike}, expiry tick ${expiry}`,
      underlying_ids: [idx.symbol],
      parameters: { underlying: idx.symbol, option_type: 'PUT', strike: putStrike, expiry, iv: IV, ticks_remaining: ticksRemaining },
      current_value: putPremium,
      value_unit: 'USD',
      tick_updated: currentTick,
      is_active: true,
    });
  }

  return instruments;
}

function generateBonds(allVariants: VariantRow[], currentTick: number): InstrumentRow[] {
  const allPrices = allVariants.map(v => v.price_cents);
  const avgPrice = allPrices.reduce((a, b) => a + b, 0) / allPrices.length;
  const priceStdDev = Math.sqrt(allPrices.reduce((s, p) => s + Math.pow(p - avgPrice, 2), 0) / allPrices.length);
  const marketVol = priceStdDev / avgPrice;

  const baseYield = 0.05 + marketVol * 0.1;

  const bondConfigs = [
    { symbol: 'MARVEL-CORP-5Y', name: 'Marvel Corporate Bond 5Y', desc: 'Marvel Corporate Bond, 5.25% coupon, 120 tick maturity, AA rated', coupon: 0.0525, maturity: 120, rating: 'AA', spreadBps: 50 },
    { symbol: 'MARVEL-CORP-10Y', name: 'Marvel Corporate Bond 10Y', desc: 'Marvel Corporate Bond, 5.75% coupon, 240 tick maturity, AA rated', coupon: 0.0575, maturity: 240, rating: 'AA', spreadBps: 75 },
    { symbol: 'SPIDEY-TRUST-3Y', name: 'Spider-Man IP Trust Bond 3Y', desc: 'Spider-Man IP Trust Bond, 6.00% coupon, 72 tick maturity, A rated', coupon: 0.06, maturity: 72, rating: 'A', spreadBps: 100 },
    { symbol: 'HULK-TRUST-3Y', name: 'Hulk IP Trust Bond 3Y', desc: 'Hulk IP Trust Bond, 6.50% coupon, 72 tick maturity, A- rated', coupon: 0.065, maturity: 72, rating: 'A-', spreadBps: 125 },
    { symbol: 'AVENGERS-MUNI', name: 'Avengers Municipal Bond', desc: 'Avengers Municipal Bond, 4.00% coupon, 180 tick maturity, AAA rated', coupon: 0.04, maturity: 180, rating: 'AAA', spreadBps: 20 },
    { symbol: 'GOTHAM-MUNI', name: 'Gotham City Municipal Bond', desc: 'Gotham City Municipal (placeholder for DC expansion), 7.00% coupon, 360 tick maturity, BBB rated', coupon: 0.07, maturity: 360, rating: 'BBB', spreadBps: 200 },
  ];

  return bondConfigs.map(cfg => {
    const yieldRate = baseYield + cfg.spreadBps / 10000;
    const durationFactor = cfg.maturity / 24;
    let pricePct = 100 - (yieldRate - cfg.coupon) * durationFactor * 100;
    pricePct = Math.max(85, Math.min(115, pricePct));
    const priceValue = Math.round(pricePct * 100);

    return {
      instrument_type: 'BOND',
      symbol: cfg.symbol,
      display_name: cfg.name,
      description: cfg.desc,
      underlying_ids: [],
      parameters: {
        coupon_rate: cfg.coupon,
        yield_rate: Math.round(yieldRate * 10000) / 10000,
        maturity_ticks: cfg.maturity,
        maturity_tick: currentTick + cfg.maturity,
        rating: cfg.rating,
        spread_bps: cfg.spreadBps,
        duration_factor: Math.round(durationFactor * 100) / 100,
        par: 10000,
      },
      current_value: priceValue,
      value_unit: 'PERCENT',
      tick_updated: currentTick,
      is_active: true,
    };
  });
}

function generateSwaps(indices: InstrumentRow[], allVariants: VariantRow[], currentTick: number): InstrumentRow[] {
  const instruments: InstrumentRow[] = [];
  const spideyIndex = indices.find(i => i.symbol === 'PP-SPIDEY');
  const marvel50Index = indices.find(i => i.symbol === 'PP-MARVEL50');
  const volIndex = indices.find(i => i.symbol === 'PP-VOL');

  if (spideyIndex && spideyIndex.current_value > 0) {
    const spideyReturn = spideyIndex.current_value;
    const financingRate = 0.05;
    const notional = 100000;
    const netValue = Math.round(notional * (spideyReturn / 1000 - 1) - notional * financingRate / 12);

    instruments.push({
      instrument_type: 'SWAP',
      symbol: 'PP-SPIDEY-TRS',
      display_name: 'Spider-Man Total Return Swap',
      description: 'Receive Spider-Man index return, pay 5% financing',
      underlying_ids: ['PP-SPIDEY'],
      parameters: { underlying: 'PP-SPIDEY', swap_type: 'TRS', financing_rate: financingRate, notional, index_level: spideyReturn },
      current_value: netValue,
      value_unit: 'USD',
      tick_updated: currentTick,
      is_active: true,
    });
  }

  if (marvel50Index && marvel50Index.current_value > 0) {
    const marvelReturn = marvel50Index.current_value;
    const financingRate = 0.045;
    const notional = 100000;
    const netValue = Math.round(notional * (marvelReturn / 1000 - 1) - notional * financingRate / 12);

    instruments.push({
      instrument_type: 'SWAP',
      symbol: 'PP-MARVEL-TRS',
      display_name: 'Marvel Total Return Swap',
      description: 'Receive Marvel50 index return, pay 4.5% financing',
      underlying_ids: ['PP-MARVEL50'],
      parameters: { underlying: 'PP-MARVEL50', swap_type: 'TRS', financing_rate: financingRate, notional, index_level: marvelReturn },
      current_value: netValue,
      value_unit: 'USD',
      tick_updated: currentTick,
      is_active: true,
    });
  }

  const allPrices = allVariants.map(v => v.price_cents);
  const mean = allPrices.reduce((a, b) => a + b, 0) / allPrices.length;
  const realizedVar = allPrices.reduce((s, p) => s + Math.pow(p / mean - 1, 2), 0) / allPrices.length;
  const impliedVar = 0.30 * 0.30;
  const varNotional = 1000000;
  const varSwapValue = Math.round(varNotional * (realizedVar - impliedVar));

  instruments.push({
    instrument_type: 'SWAP',
    symbol: 'PP-VAR-SWAP',
    display_name: 'Market Variance Swap',
    description: 'Bet on realized vs implied volatility, notional $10,000',
    underlying_ids: [],
    parameters: { swap_type: 'VARIANCE', realized_variance: Math.round(realizedVar * 10000) / 10000, implied_variance: impliedVar, notional: varNotional },
    current_value: varSwapValue,
    value_unit: 'USD',
    tick_updated: currentTick,
    is_active: true,
  });

  return instruments;
}

function generateVolatility(allVariants: VariantRow[], options: InstrumentRow[], currentTick: number): InstrumentRow[] {
  const instruments: InstrumentRow[] = [];

  const top50 = allVariants.slice(0, 50);
  const prices = top50.map(v => v.price_cents);
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const variance = prices.reduce((s, p) => s + Math.pow(p - mean, 2), 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  const vixLevel = Math.round(cv * 100 * 20);

  instruments.push({
    instrument_type: 'VOLATILITY',
    symbol: 'PP-VIX',
    display_name: 'Panel Profits Volatility Index',
    description: 'Derived from price dispersion across top 50 equities, normalized to base 20',
    underlying_ids: top50.map(v => v.variant_id),
    parameters: { constituents: prices.length, coefficient_of_variation: Math.round(cv * 10000) / 10000, std_dev: Math.round(stdDev), mean: Math.round(mean), base: 20 },
    current_value: vixLevel,
    value_unit: 'INDEX',
    tick_updated: currentTick,
    is_active: true,
  });

  let totalCallPremium = 0;
  let callCount = 0;
  let totalPutPremium = 0;
  let putCount = 0;

  for (const opt of options) {
    if (opt.parameters.option_type === 'CALL') {
      totalCallPremium += opt.current_value;
      callCount++;
    } else if (opt.parameters.option_type === 'PUT') {
      totalPutPremium += opt.current_value;
      putCount++;
    }
  }

  const avgCall = callCount > 0 ? totalCallPremium / callCount : 0;
  const avgPut = putCount > 0 ? totalPutPremium / putCount : 0;
  const skewRaw = avgCall > 0 ? (avgPut - avgCall) / avgCall : 0;
  const skewLevel = Math.round(100 + skewRaw * 100);

  instruments.push({
    instrument_type: 'VOLATILITY',
    symbol: 'PP-SKEW',
    display_name: 'Panel Profits Skew Index',
    description: 'Measures put-call premium differential',
    underlying_ids: [],
    parameters: { avg_call_premium: Math.round(avgCall), avg_put_premium: Math.round(avgPut), skew_raw: Math.round(skewRaw * 10000) / 10000, base: 100 },
    current_value: skewLevel,
    value_unit: 'INDEX',
    tick_updated: currentTick,
    is_active: true,
  });

  return instruments;
}

const INT4_MAX = 2_147_483_647;
const INT4_MIN = -2_147_483_648;

function clampInt4(value: number): number {
  return Math.max(INT4_MIN, Math.min(INT4_MAX, Math.round(value)));
}

async function upsertInstruments(instruments: InstrumentRow[]): Promise<number> {
  let count = 0;
  for (const inst of instruments) {
    await pool.query(`
      INSERT INTO derived_instruments (instrument_type, symbol, display_name, description, underlying_ids, parameters, current_value, value_unit, tick_updated, is_active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      ON CONFLICT (symbol) DO UPDATE SET
        instrument_type = EXCLUDED.instrument_type,
        display_name = EXCLUDED.display_name,
        description = EXCLUDED.description,
        underlying_ids = EXCLUDED.underlying_ids,
        parameters = EXCLUDED.parameters,
        current_value = EXCLUDED.current_value,
        value_unit = EXCLUDED.value_unit,
        tick_updated = EXCLUDED.tick_updated,
        is_active = EXCLUDED.is_active,
        updated_at = NOW()
    `, [
      inst.instrument_type,
      inst.symbol,
      inst.display_name,
      inst.description,
      JSON.stringify(inst.underlying_ids),
      JSON.stringify(inst.parameters),
      clampInt4(inst.current_value),
      inst.value_unit,
      inst.tick_updated,
      inst.is_active,
    ]);
    count++;
  }
  return count;
}

export async function generateDerivedInstruments(): Promise<number> {
  console.log(`${LOG} Starting instrument derivation engine...`);

  const currentTick = await getCurrentTick();
  console.log(`${LOG} Current tick: ${currentTick}`);

  console.log(`${LOG} Fetching priceable variants with 9.8 grade prices...`);
  const allVariants = await fetchPriceableVariants();
  console.log(`${LOG} Found ${allVariants.length} priceable variants with 9.8 prices`);

  if (allVariants.length === 0) {
    console.log(`${LOG} No priceable variants found. Aborting.`);
    return 0;
  }

  const groups = groupByFranchise(allVariants);
  console.log(`${LOG} Franchise groups: ${Object.keys(groups).join(', ')} (${Object.entries(groups).map(([k, v]) => `${k}:${v.length}`).join(', ')})`);

  console.log(`${LOG} Generating indices...`);
  const indices = generateIndices(allVariants, groups);
  console.log(`${LOG} Generated ${indices.length} indices`);

  console.log(`${LOG} Generating options...`);
  const options = generateOptions(indices, currentTick);
  console.log(`${LOG} Generated ${options.length} options`);

  console.log(`${LOG} Generating bonds...`);
  const bonds = generateBonds(allVariants, currentTick);
  console.log(`${LOG} Generated ${bonds.length} bonds`);

  console.log(`${LOG} Generating swaps...`);
  const swaps = generateSwaps(indices, allVariants, currentTick);
  console.log(`${LOG} Generated ${swaps.length} swaps`);

  console.log(`${LOG} Generating volatility metrics...`);
  const volatility = generateVolatility(allVariants, options, currentTick);
  console.log(`${LOG} Generated ${volatility.length} volatility instruments`);

  const allInstruments = [...indices, ...options, ...bonds, ...swaps, ...volatility];
  console.log(`${LOG} Total instruments to upsert: ${allInstruments.length}`);

  console.log(`${LOG} Upserting instruments into derived_instruments...`);
  const count = await upsertInstruments(allInstruments);
  console.log(`${LOG} Successfully upserted ${count} derived instruments`);

  for (const inst of allInstruments) {
    console.log(`${LOG}   ${inst.instrument_type.padEnd(10)} ${inst.symbol.padEnd(30)} value=${inst.current_value} ${inst.value_unit}`);
  }

  return count;
}
