/**
 * CANONICAL PRICE MATERIALIZER — Canon-Compliant
 * 
 * This materializer uses the Canon Equity Pricing Engine exclusively.
 * 
 * Formula: P = P₀ × Vp × Vs × Vd × Mg × Mm × Ns(g) × L × FX_friction
 * 
 * P₀ is derived: P₀ = P_raw ÷ Σ[Mg × Pr(g|raw)]
 * Era is NEVER a direct price multiplier.
 * Scarcity is census-based at grade ≥9.0 Universal.
 * 
 * All old multipliers (ERA_BASE 6x, GENRE_MOD, RARITY_MOD) are REMOVED.
 */

import pg from 'pg';
const { Pool } = pg;

import {
  computeCanonPrice,
  detectEra,
  classifyScarcityTier,
  estimateCensusAt9Plus,
  type Era,
  type NarrativeCategory,
  type CanonPriceOutput,
} from '../../shared/pricing/canonEngine.js';

const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';
const pool = new Pool({ connectionString: SUPABASE_URL, max: 5 });

const BATCH_SIZE = 200;

interface CoverWithPrices {
  cover_id: string;
  title: string;
  issue_number: string;
  publisher: string;
  year: number;
  grades: { grade: string; price: number; source: string }[];
}

const MEGA_KEY_ISSUES: Record<string, string[]> = {
  'action comics': ['1', '252', '1000'],
  'detective comics': ['27', '359', '880'],
  'amazing fantasy': ['15'],
  'amazing spider-man': ['1', '129', '194', '238', '252', '300', '361'],
  'x-men': ['1', '94', '266'],
  'incredible hulk': ['1', '181', '340'],
  'fantastic four': ['1', '5', '48', '52'],
  'tales of suspense': ['39', '52'],
  'journey into mystery': ['83'],
  'avengers': ['1', '4', '57'],
  'batman': ['1', '232', '251', '497'],
  'superman': ['1', '75', '233'],
  'new mutants': ['87', '98'],
  'giant-size x-men': ['1'],
  'marvel spotlight': ['5'],
  'spawn': ['1'],
  'walking dead': ['1', '100'],
  'teenage mutant ninja turtles': ['1'],
  'brave and the bold': ['28'],
  'flash': ['105'],
  'showcase': ['4', '22'],
  'marvel super-heroes': ['18'],
  'strange tales': ['110'],
  'iron fist': ['14'],
  'werewolf by night': ['32'],
  'hero for hire': ['1'],
  'ms. marvel': ['1'],
  'captain america': ['1', '100', '117'],
  'green lantern': ['76'],
};

function detectNarrativeCategories(title: string, issue: string): NarrativeCategory[] {
  const t = title.toLowerCase();
  const categories: NarrativeCategory[] = [];

  for (const [series, issues] of Object.entries(MEGA_KEY_ISSUES)) {
    if (t.includes(series) && issues.includes(issue)) {
      categories.push('major_key');
      if (issues.indexOf(issue) === 0) {
        categories.push('first_appearance');
      }
      break;
    }
  }

  if (issue === '1' && !categories.includes('major_key')) {
    categories.push('minor_key');
  }

  if (/first appearance|1st appearance/.test(t)) categories.push('first_appearance');
  if (/origin/.test(t)) categories.push('major_key');
  if (/death of/.test(t)) categories.push('death');
  if (/crossover/.test(t)) categories.push('crossover');
  if (/vs\.?\s|versus/.test(t)) categories.push('versus');

  return [...new Set(categories)];
}

function getRawPriceFromGrades(grades: { grade: string; price: number }[]): number {
  const rawEntry = grades.find(g => g.grade === 'RAW' || g.grade === 'raw');
  if (rawEntry && rawEntry.price > 0) return rawEntry.price;

  const validPrices = grades.filter(g => g.price > 0).map(g => g.price);
  if (validPrices.length === 0) return 0;
  return Math.min(...validPrices);
}

function computeSpread(era: Era, isKey: boolean, finalPrice: number): { bid: number; ask: number; spreadBps: number } {
  const VOLATILITY_BY_ERA: Record<string, number> = {
    golden: 0.08, silver: 0.12, bronze: 0.18, copper: 0.25, modern: 0.35, post_modern: 0.45
  };

  const baseVol = VOLATILITY_BY_ERA[era] || 0.25;
  const keyAdj = isKey ? 0.7 : 1.0;
  const liquidityAdj = finalPrice > 10000 ? 0.8 : finalPrice > 1000 ? 0.9 : 1.0;

  const halfSpread = baseVol * keyAdj * liquidityAdj * 0.15;
  const spreadPct = Math.max(0.005, Math.min(halfSpread, 0.10));

  const bid = finalPrice * (1 - spreadPct);
  const ask = finalPrice * (1 + spreadPct);
  const spreadBps = Math.round(spreadPct * 2 * 10000);

  return {
    bid: Math.round(bid * 100) / 100,
    ask: Math.round(ask * 100) / 100,
    spreadBps,
  };
}

interface P0AnchorEntry {
  equityKey: string;
  p0Value: number;
  confidence: number;
  confidenceLevel: 'high' | 'medium' | 'low' | 'speculative';
  sourceCount: number;
}

function buildEquityKey(title: string, issueNumber: string): string {
  const normalizedSeries = title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${normalizedSeries}:${issueNumber.trim()}`;
}

async function loadP0AnchorMap(): Promise<Map<string, P0AnchorEntry>> {
  const map = new Map<string, P0AnchorEntry>();
  try {
    const result = await pool.query(`
      SELECT equity_key, p0_value::float, confidence_score::float, confidence_level, source_count
      FROM p0_anchors
      WHERE is_current = true AND p0_value > 0
    `);
    for (const row of result.rows) {
      map.set(row.equity_key, {
        equityKey: row.equity_key,
        p0Value: row.p0_value,
        confidence: row.confidence_score,
        confidenceLevel: row.confidence_level || 'speculative',
        sourceCount: row.source_count || 1,
      });
    }
  } catch (err: any) {
    console.warn(`[CANON MATERIALIZER] Could not load P₀ anchors (table may not exist yet): ${err.message}`);
  }
  return map;
}

export async function materializeCanonicalPrices(): Promise<{ processed: number; updated: number; errors: number; anchored: number }> {
  let processed = 0;
  let updated = 0;
  let errors = 0;
  let anchored = 0;
  let offset = 0;

  const tableCheck = await pool.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'canonical_comic_prices'
    ) as exists
  `);
  if (!tableCheck.rows[0]?.exists) {
    console.log(`[CANON MATERIALIZER] Skipped: canonical_comic_prices table does not exist yet`);
    return { processed: 0, updated: 0, errors: 0, anchored: 0 };
  }

  const sourceCheck = await pool.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'legacy_comic_cover_registry'
    ) as exists
  `);
  if (!sourceCheck.rows[0]?.exists) {
    console.log(`[CANON MATERIALIZER] Skipped: legacy_comic_cover_registry table does not exist`);
    return { processed: 0, updated: 0, errors: 0, anchored: 0 };
  }

  const p0AnchorMap = await loadP0AnchorMap();
  console.log(`[CANON MATERIALIZER] Loaded ${p0AnchorMap.size} P₀ anchors from multi-source system`);

  while (true) {
    const coverBatch = await pool.query(`
      SELECT 
        c.id as cover_id, c.title, c.issue_number, c.publisher, c.year,
        json_agg(json_build_object('grade', p.grade, 'price', p.price::float, 'source', p.price_source)) as grades
      FROM legacy_comic_cover_registry c
      JOIN legacy_cover_pricing p ON p.cover_id = c.id
      WHERE p.price > 0
      GROUP BY c.id, c.title, c.issue_number, c.publisher, c.year
      HAVING COUNT(*) >= 2
      ORDER BY c.id
      LIMIT $1 OFFSET $2
    `, [BATCH_SIZE, offset]);

    if (coverBatch.rows.length === 0) break;

    console.log(`[CANON MATERIALIZER] Processing batch at offset ${offset}, ${coverBatch.rows.length} rows`);

    for (const row of coverBatch.rows) {
      try {
        const cover: CoverWithPrices = {
          cover_id: row.cover_id,
          title: row.title || '',
          issue_number: row.issue_number || '',
          publisher: row.publisher || '',
          year: row.year || 2000,
          grades: row.grades || [],
        };

        const era = detectEra(cover.year);
        const rawPrice = getRawPriceFromGrades(cover.grades);
        if (rawPrice <= 0) continue;

        const narrativeCategories = detectNarrativeCategories(cover.title, cover.issue_number);
        const isKey = narrativeCategories.length > 0;

        const decayYears = Math.max(0, new Date().getFullYear() - cover.year);

        const equityKey = buildEquityKey(cover.title, cover.issue_number);
        const anchor = p0AnchorMap.get(equityKey);

        const canonResult = computeCanonPrice({
          rawPrice,
          era,
          isGraded: false,
          volume: 1,
          narrativeCategories,
          narrativeDecayYears: decayYears,
          liquidityScore: 0.5,
          ...(anchor ? {
            p0Override: anchor.p0Value,
            p0Source: 'anchored' as const,
            p0Confidence: anchor.confidence,
            p0ConfidenceLevel: anchor.confidenceLevel,
          } : {}),
        });

        if (anchor) anchored++;

        if (canonResult.finalPrice <= 0) continue;

        const { bid, ask, spreadBps } = computeSpread(era, isKey, canonResult.finalPrice);

        const anchorGrades: Record<string, number> = {};
        for (const g of cover.grades) {
          anchorGrades[g.grade] = g.price;
        }

        await pool.query(`
          INSERT INTO canonical_comic_prices (
            cover_id, raw_price, anchor_grades, anchor_count,
            wav, tsp,
            p0, p0_derivation_method, raw_probability_weight,
            mg, mm, vp, vs, vd, ns, liquidity, fx_friction, company_weight,
            era, era_multiplier,
            genre, genre_multiplier,
            key_multiplier, scarcity_multiplier,
            float_ratio, float_multiplier,
            combined_multiplier,
            bid, ask, spread_bps,
            is_key_issue, key_types,
            rarity_tier, scarcity_confidence, estimated_census, survival_rate,
            publisher, title, issue_number, year,
            canon_version, traceability,
            computed_at
          ) VALUES (
            $1, $2, $3, $4,
            $5, $6,
            $7, $8, $9,
            $10, $11, $12, $13, $14, $15, $16, $17, $18,
            $19, $20,
            $21, $22,
            $23, $24,
            $25, $26,
            $27,
            $28, $29, $30,
            $31, $32,
            $33, $34, $35, $36,
            $37, $38, $39, $40,
            $41, $42,
            NOW()
          )
          ON CONFLICT (cover_id) DO UPDATE SET
            raw_price = EXCLUDED.raw_price,
            anchor_grades = EXCLUDED.anchor_grades,
            anchor_count = EXCLUDED.anchor_count,
            wav = EXCLUDED.wav,
            tsp = EXCLUDED.tsp,
            p0 = EXCLUDED.p0,
            p0_derivation_method = EXCLUDED.p0_derivation_method,
            raw_probability_weight = EXCLUDED.raw_probability_weight,
            mg = EXCLUDED.mg,
            mm = EXCLUDED.mm,
            vp = EXCLUDED.vp,
            vs = EXCLUDED.vs,
            vd = EXCLUDED.vd,
            ns = EXCLUDED.ns,
            liquidity = EXCLUDED.liquidity,
            fx_friction = EXCLUDED.fx_friction,
            company_weight = EXCLUDED.company_weight,
            era = EXCLUDED.era,
            era_multiplier = EXCLUDED.era_multiplier,
            genre = EXCLUDED.genre,
            genre_multiplier = EXCLUDED.genre_multiplier,
            key_multiplier = EXCLUDED.key_multiplier,
            scarcity_multiplier = EXCLUDED.scarcity_multiplier,
            float_ratio = EXCLUDED.float_ratio,
            float_multiplier = EXCLUDED.float_multiplier,
            combined_multiplier = EXCLUDED.combined_multiplier,
            bid = EXCLUDED.bid,
            ask = EXCLUDED.ask,
            spread_bps = EXCLUDED.spread_bps,
            is_key_issue = EXCLUDED.is_key_issue,
            key_types = EXCLUDED.key_types,
            rarity_tier = EXCLUDED.rarity_tier,
            scarcity_confidence = EXCLUDED.scarcity_confidence,
            estimated_census = EXCLUDED.estimated_census,
            survival_rate = EXCLUDED.survival_rate,
            publisher = EXCLUDED.publisher,
            title = EXCLUDED.title,
            issue_number = EXCLUDED.issue_number,
            year = EXCLUDED.year,
            canon_version = EXCLUDED.canon_version,
            traceability = EXCLUDED.traceability,
            computed_at = NOW()
        `, [
          cover.cover_id,
          rawPrice,
          JSON.stringify(anchorGrades),
          cover.grades.length,
          canonResult.finalPrice,
          canonResult.sharePrice,
          canonResult.p0,
          anchor ? 'multi_source_anchor' : 'raw_probability',
          canonResult.rawProbabilityWeight,
          canonResult.mg,
          canonResult.mm,
          canonResult.vp,
          canonResult.vs,
          canonResult.vd,
          canonResult.ns,
          canonResult.l,
          canonResult.fxFriction,
          canonResult.companyWeight,
          era,
          1.0,
          'equity',
          1.0,
          canonResult.ns,
          1.0,
          0,
          1.0,
          1.0,
          bid,
          ask,
          spreadBps,
          isKey,
          narrativeCategories.length > 0 ? narrativeCategories : ['non_key'],
          canonResult.scarcityTier,
          canonResult.scarcityConfidence,
          null,
          canonResult.traceability.rawPrice || 0,
          cover.publisher,
          cover.title,
          cover.issue_number,
          cover.year,
          anchor ? 'canon_v2.0_anchored' : 'canon_v1.0',
          JSON.stringify({
            ...canonResult.traceability,
            p0Source: canonResult.p0Source,
            p0Confidence: canonResult.p0Confidence,
            p0ConfidenceLevel: canonResult.p0ConfidenceLevel,
            ...(anchor ? { anchorEquityKey: equityKey, anchorSourceCount: anchor.sourceCount } : {}),
          }),
        ]);

        updated++;
      } catch (err: any) {
        errors++;
        if (errors <= 3) {
          console.error(`[CANON MATERIALIZER] Error processing ${row.cover_id}: ${err.message}`);
        }
      }

      processed++;
    }

    console.log(`[CANON MATERIALIZER] Batch done: processed=${processed}, updated=${updated}, anchored=${anchored}, errors=${errors}`);
    offset += BATCH_SIZE;
  }

  console.log(`[CANON MATERIALIZER] Complete: ${updated} materialized, ${anchored} using multi-source P₀ anchors, ${errors} errors`);
  return { processed, updated, errors, anchored };
}

export async function getCanonicalPriceStats(): Promise<{
  total: number;
  byEra: Record<string, number>;
  byRarity: Record<string, number>;
  avgWav: number;
  avgTsp: number;
  avgP0: number;
  topByWav: { title: string; wav: number; tsp: number; p0: number; era: string }[];
}> {
  const tableCheck = await pool.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'canonical_comic_prices'
    ) as exists
  `);
  if (!tableCheck.rows[0]?.exists) {
    return { total: 0, byEra: {}, byRarity: {}, avgWav: 0, avgTsp: 0, avgP0: 0, topByWav: [] };
  }

  const [totalRes, eraRes, rarityRes, avgRes, topRes] = await Promise.all([
    pool.query('SELECT COUNT(*) as total FROM canonical_comic_prices'),
    pool.query('SELECT era, COUNT(*) as cnt FROM canonical_comic_prices GROUP BY era'),
    pool.query('SELECT rarity_tier, COUNT(*) as cnt FROM canonical_comic_prices GROUP BY rarity_tier'),
    pool.query('SELECT ROUND(AVG(wav)::numeric, 2) as avg_wav, ROUND(AVG(tsp)::numeric, 2) as avg_tsp, ROUND(AVG(p0)::numeric, 2) as avg_p0 FROM canonical_comic_prices'),
    pool.query('SELECT title, issue_number, wav::float, tsp::float, COALESCE(p0::float, 0) as p0, era FROM canonical_comic_prices ORDER BY wav DESC LIMIT 10'),
  ]);

  const byEra: Record<string, number> = {};
  for (const r of eraRes.rows) byEra[r.era] = parseInt(r.cnt);

  const byRarity: Record<string, number> = {};
  for (const r of rarityRes.rows) byRarity[r.rarity_tier] = parseInt(r.cnt);

  return {
    total: parseInt(totalRes.rows[0]?.total || '0'),
    byEra,
    byRarity,
    avgWav: parseFloat(avgRes.rows[0]?.avg_wav || '0'),
    avgTsp: parseFloat(avgRes.rows[0]?.avg_tsp || '0'),
    avgP0: parseFloat(avgRes.rows[0]?.avg_p0 || '0'),
    topByWav: topRes.rows.map(r => ({
      title: `${r.title} #${r.issue_number}`,
      wav: r.wav,
      tsp: r.tsp,
      p0: r.p0,
      era: r.era,
    })),
  };
}
