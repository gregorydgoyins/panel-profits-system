import pg from 'pg';
import { execSync } from 'child_process';
import { createRequire } from 'module';
import OpenAI from 'openai';
const openrouter = new OpenAI({ baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1', apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '' });
const _require = createRequire(import.meta.url);
const { resolveProductionAge } = _require('../canonical/era_definitions_cjs.cjs');
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL, max: 20 });

// ── Canonical sovereign grade selection ─────────────────────────────────────
// Single source of truth for "highest available clean grade ≤ 9.8".
// Mirrors the SQL logic in sovereignGradeEnricher.cjs exactly.
const SOV_GRADE_ORDER = ['9.8', '9.6', '9.4', '9.2', '8.0', '6.0', '4.0'];
function pickSovGrade(grades) {
  // grades: [{grade, priceCents|price_cents, ...}] — any positive-price entry wins
  for (const g of SOV_GRADE_ORDER) {
    const e = grades.find(p => p.grade === g && ((p.priceCents ?? p.price_cents ?? 0) > 0));
    if (e) return e;
  }
  return null;
}

// 60-second in-memory cache for equity detail responses
const detailCache = new Map();
const DETAIL_CACHE_TTL = 60_000;
function getDetailCache(key) {
  const entry = detailCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > DETAIL_CACHE_TTL) { detailCache.delete(key); return null; }
  return entry.data;
}
function setDetailCache(key, data) { detailCache.set(key, { ts: Date.now(), data }); }

/**
 * Return the Crawlbase static token, correcting the known Replit secrets UI
 * character ambiguity where capital I (eye) is stored as lowercase l (el).
 * The token OIg1-... is consistently read back as Olg1-... from the secrets store.
 */
function getCrawlbaseToken() {
  const raw = process.env.CRAWLBASE_API_TOKEN || '';
  if (raw.startsWith('Olg1-')) return raw.replace(/^Olg1-/, 'OIg1-');
  return raw;
}

const EQUITY_TIER_DEPTH = { free: 400, pro: 400, prime: 400, institutional: 400 };
const ASSET_TIER_DEPTH = { free: 200, pro: 200, prime: 200, institutional: 200 };

function deriveEra(year) {
  if (year === null) return 'unknown';
  return resolveProductionAge(year);
}

async function resolveCreatorImages(names) {
  if (!names.length) return {};
  const imageMap = {};
  try {
    const placeholders = names.map((_, i) => `$${i + 1}`).join(', ');
    const res = await pool.query(
      `SELECT name, image_url FROM comic_creators WHERE name IN (${placeholders})`,
      names
    );
    for (const row of res.rows) {
      if (row.image_url) imageMap[row.name] = row.image_url;
    }
  } catch (_) {}

  const missing = names.filter(n => !imageMap[n]);
  await Promise.all(missing.map(async (name) => {
    try {
      const slug = encodeURIComponent(name.replace(/ /g, '_'));
      const wikiRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
        headers: { 'User-Agent': 'PanelProfits/1.0 (comic-market-platform)' },
        signal: AbortSignal.timeout(6000),
      });
      if (!wikiRes.ok) return;
      const wikiData = await wikiRes.json();
      const url = wikiData?.thumbnail?.source || wikiData?.originalimage?.source || null;
      if (url) {
        imageMap[name] = url;
        pool.query(
          `INSERT INTO comic_creators (name, image_url) VALUES ($1, $2)
           ON CONFLICT (name) DO UPDATE SET image_url = EXCLUDED.image_url`,
          [name, url]
        ).catch(() => {});
      }
    } catch (_) {}
  }));

  return imageMap;
}

function deriveScarcityTier(priceCents) {
  if (priceCents >= 5000000) return 'mythic';
  if (priceCents >= 1000000) return 'legendary';
  if (priceCents >= 500000) return 'epic';
  if (priceCents >= 100000) return 'rare';
  if (priceCents >= 10000) return 'uncommon';
  return 'common';
}

// Census-based scarcity — real CGC population thresholds
// Calibrated against 195k rows: median=8 copies, P75=30, P90=94, max=40k
function deriveCensusScarcityTier(totalGraded) {
  if (totalGraded === null || totalGraded === undefined) return null;
  const n = parseInt(totalGraded, 10);
  if (isNaN(n) || n <= 0) return 'mythic';
  if (n <= 10)   return 'mythic';
  if (n <= 50)   return 'legendary';
  if (n <= 200)  return 'epic';
  if (n <= 1000) return 'rare';
  if (n <= 5000) return 'uncommon';
  return 'common';
}

function abbreviateWork(name) {
  const abbrevs = {
    'amazing spider-man': 'ASM', 'spider-man': 'SM', 'incredible hulk': 'IH',
    'hulk': 'HULK', 'avengers': 'AVG', 'thor': 'THOR', 'star wars': 'SW'
  };
  return abbrevs[name.toLowerCase()] || name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 6);
}

function parseTier(raw) {
  const val = typeof raw === 'string' ? raw.toLowerCase() : 'free';
  if (['free', 'pro', 'prime', 'institutional'].includes(val)) return val;
  return 'free';
}

const PROXY_ALLOWED_HOSTS = new Set([
  'static.wikia.nocookie.net',
  'storage.googleapis.com',
  'images.pricecharting.com',
  'upload.wikimedia.org',
]);

export function registerHammerTickerRoutes(app) {

  app.get('/api/cover-proxy', async (req, res) => {
    const { url } = req.query;
    if (!url || typeof url !== 'string') return res.status(400).end();
    let parsed;
    try { parsed = new URL(url); } catch { return res.status(400).end(); }
    if (!PROXY_ALLOWED_HOSTS.has(parsed.hostname)) return res.status(403).end();
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*,*/*' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return res.status(response.status).end();
      const ct = response.headers.get('content-type') || 'image/jpeg';
      res.set({
        'Content-Type': ct,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      });
      const buf = await response.arrayBuffer();
      res.send(Buffer.from(buf));
    } catch (err) {
      res.status(502).end();
    }
  });

  app.get('/api/hammer/tick', async (_req, res) => {
    try {
      const result = await pool.query('SELECT current_tick, last_advanced_at FROM hammer_tick_state WHERE id = 1');
      if (result.rows.length === 0) return res.json({ tickId: 0, lastAdvancedAt: null });
      res.json({ tickId: result.rows[0].current_tick, lastAdvancedAt: result.rows[0].last_advanced_at });
    } catch (err) {
      console.error('[HAMMER-API] tick error:', err.message);
      res.status(500).json({ error: 'Failed to get tick state' });
    }
  });

  app.get('/api/hammer/equity-ticker', async (req, res) => {
    try {
      const tier = parseTier(req.query.tier);
      const depth = EQUITY_TIER_DEPTH[tier] || 6;

      const tickRes = await pool.query('SELECT current_tick FROM hammer_tick_state WHERE id = 1');
      const tickId = tickRes.rows.length > 0 ? tickRes.rows[0].current_tick : 0;

      const queueRes = await pool.query(
        `SELECT queue_id, total_eligible, queue_size FROM hammer_market_queues 
         WHERE surface_type = 'EQUITY' AND tick_id = $1`, [tickId]
      );

      if (queueRes.rows.length === 0) {
        return res.json({ surface: 'EQUITY', tickId, showing: 0, totalEligible: 0, totalInQueue: 0, items: [] });
      }

      const queue = queueRes.rows[0];

      const entriesRes = await pool.query(
        `SELECT e.entry_id, e.asset_id, e.asset_type, e.display_rank, e.diversity_bucket,
                e.pricing_snapshot, e.risk_snapshot, e.liquidity_snapshot,
                COALESCE(ce.image_url, e.cover_image_url) AS cover_image_url,
                v.product_name, v.variant_description, v.pricecharting_id, v.pricecharting_slug,
                v.asset_class, v.market_lane,
                i.issue_number, i.year, i.publication_era, i.anchor_grade, i.anchor_price_cents, i.sovereign_grade,
                w.name as work_name, w.publisher, w.origin_era,
                (SELECT ics.total_graded
                 FROM issue_census_snapshots ics
                 WHERE ics.pf_issue_id = i.id AND ics.is_variant_row = false
                 ORDER BY ics.snapshot_date DESC LIMIT 1) AS census_total_graded,
                (SELECT COUNT(*)
                 FROM comic_market_instrument_grade_prices gp
                 WHERE gp.variant_id = v.id
                   AND gp.source_id != 'grade-ladder-derived') AS confirmed_price_sources,
                -- Live grade/price override from comic_market_instrument_grade_prices (corrects stale pricing_snapshot)
                -- SOV: 9.8 if available, else highest numeric grade
                -- STD/OTC: always highest numeric grade available
                live_gp.live_grade,
                live_gp.live_price_cents
         FROM hammer_queue_entries e
         LEFT JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
         LEFT JOIN pp_issues i ON i.id = v.issue_id
         LEFT JOIN pp_series w ON w.id = i.work_id
         LEFT JOIN pf_cover_evidence ce ON ce.variant_id = e.asset_id
         LEFT JOIN LATERAL (
           SELECT
             CASE
               WHEN v.asset_class = 'SOV' THEN
                 COALESCE(
                   -- Sovereign grade from enricher (may be sub-9.8)
                   (SELECT i2.sovereign_grade::text FROM pp_issues i2
                    WHERE i2.id = v.issue_id AND i2.sovereign_grade IS NOT NULL LIMIT 1),
                   -- Fallback: 9.8 if priced
                   (SELECT grade FROM comic_market_instrument_grade_prices WHERE variant_id = v.id AND grade = '9.8' AND price_cents > 0 LIMIT 1),
                   -- Fallback: highest available (by value, not grade number)
                   (SELECT grade FROM comic_market_instrument_grade_prices WHERE variant_id = v.id AND grade ~ '^[0-9]' AND grade NOT IN ('9.9','10.0') AND price_cents > 0 ORDER BY price_cents DESC LIMIT 1)
                 )
               ELSE
                 (SELECT grade FROM comic_market_instrument_grade_prices WHERE variant_id = v.id AND grade ~ '^[0-9]' AND grade NOT IN ('9.9','10.0') AND price_cents > 0 ORDER BY price_cents DESC LIMIT 1)
             END AS live_grade,
             CASE
               WHEN v.asset_class = 'SOV' THEN
                 COALESCE(
                   -- Sovereign price from enricher (paired with sovereign_grade)
                   (SELECT i2.sovereign_price_cents FROM pp_issues i2
                    WHERE i2.id = v.issue_id AND i2.sovereign_price_cents IS NOT NULL LIMIT 1),
                   -- Fallback: 9.8 price
                   (SELECT price_cents FROM comic_market_instrument_grade_prices WHERE variant_id = v.id AND grade = '9.8' AND price_cents > 0 LIMIT 1),
                   -- Fallback: highest available (by value, not grade number)
                   (SELECT price_cents FROM comic_market_instrument_grade_prices WHERE variant_id = v.id AND grade ~ '^[0-9]' AND grade NOT IN ('9.9','10.0') AND price_cents > 0 ORDER BY price_cents DESC LIMIT 1)
                 )
               ELSE
                 (SELECT price_cents FROM comic_market_instrument_grade_prices WHERE variant_id = v.id AND grade ~ '^[0-9]' AND grade NOT IN ('9.9','10.0') AND price_cents > 0 ORDER BY price_cents DESC LIMIT 1)
             END AS live_price_cents
         ) live_gp ON true
         WHERE e.queue_id = $1
           AND (v.verification_status IS NULL OR v.verification_status NOT IN ('invalid', 'unregistered'))
           AND (
             v.pricecharting_id IS NULL
             OR EXISTS (
               SELECT 1 FROM canonical_instruments ci
               WHERE ci.product_id = v.pricecharting_id::bigint
             )
           )
         ORDER BY e.display_rank ASC
         LIMIT $2`,
        [queue.queue_id, depth]
      );

      const items = entriesRes.rows.map(row => {
        const pricing = row.pricing_snapshot || {};
        // Prefer live grade/price from comic_market_instrument_grade_prices over stale pricing_snapshot
        const liveGrade = row.live_grade || null;
        const livePriceCents = row.live_price_cents ? parseInt(row.live_price_cents, 10) : null;
        const fmvCents = livePriceCents || pricing.fmv_cents || 0;
        const displayGrade = liveGrade || pricing.grade || 'RAW';
        const workName = row.work_name || 'Unknown';
        const issueNum = row.issue_number || '?';
        const year = row.year || null;
        const title = `${workName} #${issueNum}`;

        return {
          entryId: row.entry_id,
          assetId: row.asset_id,
          assetType: row.asset_type,
          displayRank: row.display_rank,
          diversityBucket: row.diversity_bucket,
          coverImageUrl: row.cover_image_url,
          pricing: {
            ...(pricing),
            fmv_cents: fmvCents,
            grade: displayGrade,
          },
          risk: row.risk_snapshot,
          liquidity: row.liquidity_snapshot,
          identity: {
            title,
            year,
            publisher: row.publisher || 'Unknown',
            variant: row.variant_description || null,
            productName: row.product_name || title,
            era: deriveEra(year),
            publicationEra: row.publication_era || deriveEra(year),
            originEra: row.origin_era || deriveEra(year),
            symbol: `STK-${abbreviateWork(workName)}-${issueNum}`,
            scarcityTier: deriveCensusScarcityTier(row.census_total_graded) ?? deriveScarcityTier(fmvCents),
            detailUrl: `/asset/equity/${row.asset_id}`,
            assetClass: row.asset_class || null,
            marketLane: row.market_lane || null,
            priceConfirmed: parseInt(row.confirmed_price_sources || 0, 10) > 0,
            anchorGrade: row.anchor_grade ? parseFloat(row.anchor_grade) : null,
            anchorPriceCents: row.anchor_price_cents ? parseInt(row.anchor_price_cents, 10) : null,
            sovereignGrade: row.sovereign_grade ? parseFloat(row.sovereign_grade) : null,
          }
        };
      });

      // Market regime — one indexed read, minimal overhead
      let marketRegime = null;
      try {
        const msRes = await pool.query(
          `SELECT market_regime_4state, tectonic_tier, stress_index,
                  titan_overlay_active, titan_overlay_tier, titan_overlay_ticks_remaining
           FROM market_state WHERE id = 1 LIMIT 1`
        );
        if (msRes.rows[0]) {
          const ms = msRes.rows[0];
          marketRegime = {
            fourStateRegime:       ms.market_regime_4state,
            tectonicTier:          ms.tectonic_tier ?? 0,
            stressIndex:           ms.stress_index != null ? +parseFloat(ms.stress_index).toFixed(4) : null,
            titanOverlayActive:    ms.titan_overlay_active ?? false,
            titanOverlayTier:      ms.titan_overlay_tier ?? 0,
            titanOverlayRemaining: ms.titan_overlay_ticks_remaining ?? 0,
          };
        }
      } catch (_) {}

      res.json({
        surface: 'EQUITY',
        tickId,
        marketRegime,
        showing: items.length,
        totalEligible: queue.total_eligible,
        totalInQueue: queue.queue_size,
        items
      });
    } catch (err) {
      console.error('[HAMMER-API] equity-ticker error:', err.message);
      res.status(500).json({ error: 'Failed to get equity ticker' });
    }
  });

  app.get('/api/hammer/asset-ticker', async (req, res) => {
    try {
      const tier = parseTier(req.query.tier);
      const perSurface = ASSET_TIER_DEPTH[tier] || 2;

      const tickRes = await pool.query('SELECT current_tick FROM hammer_tick_state WHERE id = 1');
      const tickId = tickRes.rows.length > 0 ? tickRes.rows[0].current_tick : 0;

      const nonEquitySurfaces = ['INDEX', 'OPTIONS', 'CREDIT', 'VOLATILITY', 'SWAPS'];
      const surfaces = {};
      let totalShowing = 0;
      let totalEligible = 0;

      for (const surfaceType of nonEquitySurfaces) {
        const queueRes = await pool.query(
          `SELECT queue_id, total_eligible, queue_size FROM hammer_market_queues 
           WHERE surface_type = $1 AND tick_id = $2`, [surfaceType, tickId]
        );

        if (queueRes.rows.length === 0) {
          surfaces[surfaceType] = { showing: 0, totalInQueue: 0, items: [] };
          continue;
        }

        const queue = queueRes.rows[0];
        totalEligible += queue.total_eligible;

        const limit = perSurface === Infinity ? 999 : perSurface;
        const entriesRes = await pool.query(
          `SELECT e.entry_id, e.asset_id, e.asset_type, e.display_rank, e.diversity_bucket,
                  e.pricing_snapshot, e.risk_snapshot, e.liquidity_snapshot,
                  d.symbol, d.display_name, d.description, d.parameters, d.value_unit
           FROM hammer_queue_entries e
           LEFT JOIN derived_instruments d ON d.id = e.asset_id
           WHERE e.queue_id = $1
           ORDER BY e.display_rank ASC
           LIMIT $2`,
          [queue.queue_id, limit]
        );

        const items = entriesRes.rows.map(row => ({
          entryId: row.entry_id,
          assetId: row.asset_id,
          assetType: row.asset_type || surfaceType,
          displayRank: row.display_rank,
          diversityBucket: row.diversity_bucket,
          symbol: row.symbol || row.asset_id,
          displayName: row.display_name || 'Unknown Instrument',
          pricing: row.pricing_snapshot,
          risk: row.risk_snapshot || {},
          liquidity: row.liquidity_snapshot || {},
          parameters: row.parameters || {},
          valueUnit: row.value_unit || 'USD',
          detailUrl: `/asset/${surfaceType.toLowerCase()}/${row.symbol || row.asset_id}`
        }));

        totalShowing += items.length;
        surfaces[surfaceType] = { showing: items.length, totalInQueue: queue.queue_size, items };
      }

      res.json({ tickId, totalShowing, totalEligible, surfaces });
    } catch (err) {
      console.error('[HAMMER-API] asset-ticker error:', err.message);
      res.status(500).json({ error: 'Failed to get asset ticker' });
    }
  });

  app.get('/api/hammer/generate', async (_req, res) => {
    try {
      const script = `
        import { generateDerivedInstruments } from './server/hammer/instrumentDerivation.ts';
        import { generateHammerQueues } from './server/hammer/queueGenerator.ts';
        const ic = await generateDerivedInstruments();
        const qr = await generateHammerQueues();
        console.log(JSON.stringify({ success: true, tickId: qr.tickId, instrumentsGenerated: ic, surfaces: qr.surfaces }));
      `;
      const result = execSync(`echo "${script.replace(/"/g, '\\"')}" | npx tsx --no-warnings -`, {
        timeout: 30000, env: { ...process.env }, encoding: 'utf-8'
      });
      const parsed = JSON.parse(result.trim().split('\n').pop());
      res.json(parsed);
    } catch (err) {
      console.error('[HAMMER-API] generate error:', err.message);
      res.status(500).json({ error: 'Failed to generate queues', detail: err.message });
    }
  });

  app.post('/api/hammer/advance-tick', async (_req, res) => {
    try {
      const os = await import('os');
      const path = await import('path');
      const fs = await import('fs');
      const tmpFile = path.join(os.tmpdir(), `pp_tick_${Date.now()}.mts`);
      const cwd = process.cwd();
      fs.writeFileSync(tmpFile, [
        `import { advanceTick, generateHammerQueues } from '${cwd}/server/hammer/queueGenerator.ts';`,
        `import { generateDerivedInstruments } from '${cwd}/server/hammer/instrumentDerivation.ts';`,
        "const newTick = await advanceTick();",
        "await generateDerivedInstruments();",
        "const qr = await generateHammerQueues();",
        "console.log(JSON.stringify({ success: true, tickId: newTick, surfaces: qr.surfaces }));",
      ].join('\n'));
      try {
        const result = execSync(`npx tsx --no-warnings ${tmpFile}`, {
          timeout: 120000, cwd: process.cwd(), env: { ...process.env }, encoding: 'utf-8'
        });
        fs.unlinkSync(tmpFile);
        const parsed = JSON.parse(result.trim().split('\n').pop());
        res.json(parsed);
      } catch (err) {
        try { fs.unlinkSync(tmpFile); } catch (_) {}
        throw err;
      }
    } catch (err) {
      console.error('[HAMMER-API] advance-tick error:', err.message);
      res.status(500).json({ error: 'Failed to advance tick' });
    }
  });

  app.get('/api/hammer/equity-detail/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;
      const cached = getDetailCache(variantId);
      if (cached) { return res.json(cached); }
      const _t0 = Date.now();

      const variantRes = await pool.query(
        `SELECT v.id, v.product_name, v.variant_description, v.pricecharting_id, v.pricecharting_slug,
                v.variant_key, v.asset_class, v.market_lane,
                v.verification_status, v.verification_errors,
                i.id as issue_id, i.issue_number, i.year, i.total_grades_priced, i.status as issue_status,
                i.anchor_grade, i.anchor_price_cents, i.sovereign_grade, i.sovereign_price_cents,
                w.id as work_id, w.name as work_name, w.publisher, w.total_issues, w.total_priced,
                w.last_crawled, w.pricecharting_console,
                COALESCE(ce.image_url, hqe.cover_image_url) as cover_image_url,
                COALESCE(ce.image_source, CASE WHEN hqe.cover_image_url IS NOT NULL THEN 'pricecharting' END) as image_source,
                ce.created_at as cover_resolved_at
         FROM comic_instrument_market_artifacts v
         JOIN pp_issues i ON i.id = v.issue_id
         JOIN pp_series w ON w.id = i.work_id
         LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
         LEFT JOIN hammer_queue_entries hqe ON hqe.asset_id = v.id
         WHERE v.id = $1`, [variantId]
      );

      if (variantRes.rows.length === 0) {
        return res.status(404).json({ error: 'Variant not found' });
      }

      const variant = variantRes.rows[0];

      // Build issue_key for wiki lookup: e.g. "fantastic-four-77-1968"
      const issueKeySlug = (variant.work_name || '')
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
      const issueKey = `${issueKeySlug}-${variant.issue_number}-${variant.year}`;

      console.log(`[DETAIL] variantRes: ${Date.now()-_t0}ms`); const _t1 = Date.now();
      const [gradesRes, historyRes, siblingRes, printingsRes, latestSaleImageRes, recentSalesRes, saleMetricsRes, volPctRes, titanHistoryRes, wikiRes, combinedCensusRes] = await Promise.all([
        pool.query(
          `SELECT grade, price_cents, sales_volume, observed_at
           FROM comic_market_instrument_grade_prices WHERE variant_id = $1
           ORDER BY price_cents DESC`, [variantId]
        ),
        pool.query(
          `SELECT grade, price_cents, observed_at
           FROM pf_price_history
           WHERE variant_id = $1
             AND source = 'pricecharting-history'
           ORDER BY observed_at ASC`, [variantId]
        ),
        pool.query(
          `WITH sa AS (
             SELECT v.id, v.product_name, v.variant_description,
                    i.issue_number, i.year, i.publication_era,
                    ce.image_url as cover_image_url,
                    (CASE WHEN i.issue_number ~ '^[0-9]+$' THEN i.issue_number::integer ELSE 99999 END) as sort_num
             FROM comic_instrument_market_artifacts v
             JOIN pp_issues i ON i.id = v.issue_id
             JOIN pp_series w ON w.id = i.work_id
             LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
             WHERE w.id = $1
             ORDER BY (CASE WHEN i.issue_number ~ '^[0-9]+$' THEN i.issue_number::integer ELSE 99999 END) ASC,
                      i.issue_number ASC NULLS LAST
             LIMIT 24
           ),
           gp AS (
             SELECT gp.variant_id,
               MAX(CASE WHEN gp.grade = '9.8' THEN gp.price_cents END) as fmv_98,
               MAX(CASE WHEN gp.grade = '9.6' THEN gp.price_cents END) as fmv_96,
               MAX(CASE WHEN gp.grade = '9.4' THEN gp.price_cents END) as fmv_94,
               MAX(CASE WHEN gp.grade = 'RAW' THEN gp.price_cents END) as fmv_raw,
               COALESCE(
                 MAX(CASE WHEN gp.grade = '9.8' AND gp.price_cents > 0 THEN gp.price_cents END),
                 MAX(CASE WHEN gp.grade = '9.6' AND gp.price_cents > 0 THEN gp.price_cents END),
                 MAX(CASE WHEN gp.grade = '9.4' AND gp.price_cents > 0 THEN gp.price_cents END),
                 MAX(CASE WHEN gp.grade = '9.2' AND gp.price_cents > 0 THEN gp.price_cents END),
                 MAX(CASE WHEN gp.grade = '8.0' AND gp.price_cents > 0 THEN gp.price_cents END),
                 MAX(CASE WHEN gp.grade = '6.0' AND gp.price_cents > 0 THEN gp.price_cents END),
                 MAX(CASE WHEN gp.grade = '4.0' AND gp.price_cents > 0 THEN gp.price_cents END)
               ) as fmv_sov,
               CASE
                 WHEN MAX(CASE WHEN gp.grade = '9.8' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '9.8'
                 WHEN MAX(CASE WHEN gp.grade = '9.6' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '9.6'
                 WHEN MAX(CASE WHEN gp.grade = '9.4' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '9.4'
                 WHEN MAX(CASE WHEN gp.grade = '9.2' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '9.2'
                 WHEN MAX(CASE WHEN gp.grade = '8.0' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '8.0'
                 WHEN MAX(CASE WHEN gp.grade = '6.0' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '6.0'
                 WHEN MAX(CASE WHEN gp.grade = '4.0' AND gp.price_cents > 0 THEN 1 END) = 1 THEN '4.0'
               END as sov_grade
             FROM comic_market_instrument_grade_prices gp
             WHERE gp.variant_id IN (SELECT id FROM sa)
               AND gp.grade IN ('9.8','9.6','9.4','9.2','8.0','6.0','4.0','RAW')
             GROUP BY gp.variant_id
           ),
           cs AS (
             SELECT DISTINCT ON (pf_variant_id) pf_variant_id, total_graded, grade_9_8
             FROM issue_census_snapshots
             WHERE pf_variant_id IN (SELECT id FROM sa)
             ORDER BY pf_variant_id, snapshot_date DESC
           )
           SELECT sa.id, sa.product_name, sa.variant_description,
                  sa.issue_number, sa.year, sa.publication_era,
                  sa.cover_image_url,
                  gp.fmv_98, gp.fmv_96, gp.fmv_94, gp.fmv_raw,
                  gp.fmv_sov, gp.sov_grade,
                  cs.total_graded as census_total, cs.grade_9_8 as census_98
           FROM sa
           LEFT JOIN gp ON gp.variant_id = sa.id
           LEFT JOIN cs ON cs.pf_variant_id = sa.id
           ORDER BY sa.sort_num ASC, sa.issue_number ASC NULLS LAST`, [variant.work_id]
        ),
        pool.query(
          `SELECT v.id, v.product_name, v.variant_description, v.variant_key, v.artifact_type,
                  ce.image_url as cover_image_url,
                  (SELECT gp.price_cents FROM comic_market_instrument_grade_prices gp WHERE gp.variant_id = v.id AND gp.grade = '9.8' LIMIT 1) as fmv_98
           FROM comic_instrument_market_artifacts v
           LEFT JOIN pf_cover_evidence ce ON ce.variant_id = v.id
           WHERE v.issue_id = $1 AND v.id != $2`, [variant.issue_id, variantId]
        ),
        pool.query(
          `SELECT image_url FROM pf_sale_records
           WHERE variant_id = $1 AND image_url IS NOT NULL
           ORDER BY sold_at DESC LIMIT 1`, [variantId]
        ),
        pool.query(
          `SELECT grade, price_cents, sold_at, venue, source_url, cert_number, confidence_score
           FROM pf_sale_records
           WHERE variant_id = $1
           ORDER BY sold_at DESC LIMIT 10`, [variantId]
        ),
        pool.query(
          `SELECT
             COUNT(*)::int as total_sales,
             MAX(sold_at) as last_sale_date,
             (CURRENT_DATE - MAX(sold_at)) as days_since_last_sale,
             ROUND(
               SUM(price_cents::bigint * confidence_score)::numeric
               / NULLIF(SUM(confidence_score), 0)
             )::bigint as confidence_weighted_mean_price
           FROM pf_sale_records
           WHERE variant_id = $1`, [variantId]
        ),
        pool.query(
          `WITH series_cv AS (
             SELECT ph.variant_id,
               COALESCE(STDDEV(ph.price_cents::float) / NULLIF(AVG(ph.price_cents::float), 0) * 100, 0) as cv
             FROM pf_price_history ph
             JOIN comic_instrument_market_artifacts v ON v.id = ph.variant_id
             JOIN pp_issues i ON i.id = v.issue_id
             WHERE i.work_id = $1 AND ph.grade = '9.8'
             GROUP BY ph.variant_id
             HAVING COUNT(*) >= 2
           )
           SELECT
             COALESCE(
               ROUND(
                 (SELECT COUNT(*) FROM series_cv s2 WHERE s2.cv <= s1.cv)::numeric
                 / NULLIF((SELECT COUNT(*) FROM series_cv), 0) * 100
               )::int, 50
             ) as volatility_pct,
             s1.cv as current_cv
           FROM series_cv s1
           WHERE s1.variant_id = $2`,
          [variant.work_id, variantId]
        ),
        pool.query(
          `SELECT titan_tier, tick_at_trigger, drawdown_at_trigger,
                  stress_index_at_trigger, intervention_type,
                  overlay_duration_ticks, triggered_at
           FROM titan_events
           ORDER BY tick_at_trigger ASC`
        ).catch(() => ({ rows: [] })),
        pool.query(
          `SELECT wiki_summary FROM issue_external_details WHERE issue_key = $1 LIMIT 1`,
          [issueKey]
        ).catch(() => ({ rows: [] })),
        pool.query(
          `SELECT total_graded, snapshot_date,
                  grade_10_0, grade_9_9, grade_9_8, grade_9_6, grade_9_4, grade_9_2,
                  grade_9_0, grade_8_5, grade_8_0, grade_7_5, grade_7_0, grade_6_5,
                  grade_6_0, grade_5_5, grade_5_0, grade_4_5, grade_4_0, grade_3_5,
                  grade_3_0, grade_2_5, grade_2_0, grade_1_8, grade_1_5, grade_1_0,
                  grade_0_5, grade_ng, grade_pg, grade_cvr,
                  CASE WHEN pf_variant_id = $1 AND is_variant_row = true THEN 'variant' ELSE 'issue' END as census_scope
           FROM issue_census_snapshots
           WHERE (pf_variant_id = $1 AND is_variant_row = true)
              OR (pf_issue_id = $2 AND (is_variant_row = false OR is_variant_row IS NULL))
           ORDER BY
             CASE WHEN pf_variant_id = $1 AND is_variant_row = true THEN 0 ELSE 1 END,
             snapshot_date DESC
           LIMIT 1`,
          [variantId, variant.issue_id]
        ).catch(() => ({ rows: [] })),
      ]);
      console.log(`[DETAIL] Promise.all: ${Date.now()-_t1}ms`); const _t2 = Date.now();

      const year = variant.year;
      const era = year ? resolveProductionAge(year) : 'modern';

      // Grade filter: Universal + SS only. 9.9 and 10.0 are UNICORN_CALL — excluded from all pricing math.
      const REJECTED_LABELS = /modified|qualified|restored|conserved/i;
      const validGrade = (grade, _salesVolume) => {
        if (REJECTED_LABELS.test(grade)) return false;
        if (grade === '9.9' || grade === '10.0') return false;
        return true;
      };
      const cleanGrades = gradesRes.rows.filter(r => validGrade(r.grade, r.sales_volume));
      const cleanHistory = historyRes.rows.filter(r => validGrade(r.grade, null));

      // Canonical sovereign grade for THIS artifact — single call, single truth.
      const sovEntry = pickSovGrade(cleanGrades.map(r => ({ grade: r.grade, priceCents: r.price_cents })));
      const sovPriceCents = sovEntry?.priceCents || 0;
      const sovGrade      = sovEntry?.grade     || null;

      const fmv98 = cleanGrades.find(r => r.grade === '9.8')?.price_cents || 0;
      const fmvRaw = cleanGrades.find(r => r.grade === 'RAW')?.price_cents || 0;
      const fmv10 = cleanGrades.find(r => r.grade === '10.0')?.price_cents || 0;
      let scarcityTier = 'common';
      if (fmv98 >= 5000000) scarcityTier = 'mythic';
      else if (fmv98 >= 1000000) scarcityTier = 'legendary';
      else if (fmv98 >= 500000) scarcityTier = 'epic';
      else if (fmv98 >= 100000) scarcityTier = 'rare';
      else if (fmv98 >= 10000) scarcityTier = 'uncommon';

      // Real CGC census lookup — from issue_census_snapshots only. No synthetic fallback.
      const BASE_VARIANT_KEYS = new Set(['standard', 'direct', 'base', 'regular']);
      const isBaseVariant = BASE_VARIANT_KEYS.has(variant.variant_key || '');

      // Census result comes from Promise.all (runs in parallel, not sequential)
      let censusSummary = null;
      {
        const censusRow = combinedCensusRes.rows[0] || null;
        const censusScope = censusRow?.census_scope || 'issue';
        if (censusRow) {
          const cr = censusRow;
          const highGrade = (cr.grade_9_8||0) + (cr.grade_9_6||0) + (cr.grade_9_4||0);
          const histogram = [
            { grade: '10.0', count: cr.grade_10_0 },
            { grade: '9.9',  count: cr.grade_9_9  },
            { grade: '9.8',  count: cr.grade_9_8  },
            { grade: '9.6',  count: cr.grade_9_6  },
            { grade: '9.4',  count: cr.grade_9_4  },
            { grade: '9.2',  count: cr.grade_9_2  },
            { grade: '9.0',  count: cr.grade_9_0  },
            { grade: '8.5',  count: cr.grade_8_5  },
            { grade: '8.0',  count: cr.grade_8_0  },
            { grade: '7.5',  count: cr.grade_7_5  },
            { grade: '7.0',  count: cr.grade_7_0  },
            { grade: '6.5',  count: cr.grade_6_5  },
            { grade: '6.0',  count: cr.grade_6_0  },
            { grade: '5.5',  count: cr.grade_5_5  },
            { grade: '5.0',  count: cr.grade_5_0  },
            { grade: '4.5',  count: cr.grade_4_5  },
            { grade: '4.0',  count: cr.grade_4_0  },
            { grade: '3.5',  count: cr.grade_3_5  },
            { grade: '3.0',  count: cr.grade_3_0  },
            { grade: '2.5',  count: cr.grade_2_5  },
            { grade: '2.0',  count: cr.grade_2_0  },
            { grade: '1.8',  count: cr.grade_1_8  },
            { grade: '1.5',  count: cr.grade_1_5  },
            { grade: '1.0',  count: cr.grade_1_0  },
            { grade: '0.5',  count: cr.grade_0_5  },
            { grade: 'NG',   count: cr.grade_ng   },
          ].filter(g => (g.count || 0) > 0);
          censusSummary = {
            totalGraded:  cr.total_graded,
            highGradeCount: highGrade,
            floatConcentration: cr.total_graded > 0 ? +(highGrade / cr.total_graded).toFixed(4) : null,
            snapshotDate: cr.snapshot_date,
            histogram,
            scope: censusScope,
            isBaseVariant,
          };
        }
      }
      console.log(`[DETAIL] census (parallel): ${Date.now()-_t2}ms`); const _t3 = Date.now();

      // Three states of the same artifact — price thresholds are the guards:
      //
      // SOVEREIGN = 9.8 grade price ≥ $45 (4500¢) for Universal Blue.
      //             9.8 grade price ≥ $75 (7500¢) for Signature Series (SS).
      //   Price IS the classification. No stored asset_class check needed.
      //   OTC (<$20) and STD ($20–$44) never qualify — the math prevents it.
      //
      // ANCHOR = most liquid grade (highest sales_volume). Only present when sovereign exists.
      //   Market-defined. Could be 9.8. Could be 6.0. Could be 4.0. Not predetermined.
      //
      // ATOMIC = ungraded raw price only. Not 0.5. Not NG. RAW column only.
      //
      // Price tiers (9.8 grade):
      //   OTC  : < $20   (0¢ – 1999¢)
      //   STD  : $20–$44 (2000¢ – 4499¢)
      //   SOV  : ≥ $45   (4500¢+)
      //   SS   : ≥ $75   (7500¢+) — Signature Series threshold
      //
      // Full grade ladder — includes PP internal translation grades (2.0=4.0/VG, 3.0=6.0/Fine,
      // 5.0=9.2/NM-, 7.0=NM, 8.0=bgs-10) plus real CGC grades used in census/sale records.
      // Order is ascending numeric.
      const GRADE_ORDER = [
        'RAW',
        '0.5','1.0','1.5','1.8',
        '2.0','2.5',
        '3.0','3.5',
        '4.0','4.5',
        '5.0','5.5',
        '6.0','6.5',
        '7.0','7.5',
        '8.0','8.5',
        '9.0','9.2','9.4','9.6','9.8'
      ];
      const gradeRank = g => { const i = GRADE_ORDER.indexOf(g); return i === -1 ? 999 : i; };
      const sortedGrades = [...cleanGrades].sort((a,b) => gradeRank(a.grade) - gradeRank(b.grade));
      const pricedGrades = sortedGrades
        .filter(g => (g.price_cents || 0) > 0)
        .map(g => ({ grade: g.grade, priceCents: g.price_cents, salesVolume: g.sales_volume, observedAt: g.observed_at }));

      // Detect Signature Series variant — SS books carry a higher sovereign threshold.
      const isSignatureSeries = /\bSS\b|signature\s+series/i.test(
        (variant.product_name || '') + ' ' + (variant.variant_description || '') + ' ' + (variant.variant_key || '')
      );
      const sovereignThresholdCents = isSignatureSeries ? 7500 : 4500;

      // Sovereign: highest available clean grade ≤ 9.8 that meets the price threshold.
      // pickSovGrade is the canonical implementation — 9.8 first, then falls back to lower grades.
      const sovCandidate = pickSovGrade(pricedGrades);
      const sovereignEntry = (sovCandidate && sovCandidate.priceCents >= sovereignThresholdCents) ? sovCandidate : null;

      // Anchor: most liquid grade by sales volume — only present when sovereign qualifies.
      // Without a sovereign, OTC and STD artifacts carry no anchor state.
      const nonRawPriced = cleanGrades.filter(r => r.grade !== 'RAW' && (r.price_cents || 0) > 0);
      const anchorEntry = (() => {
        if (!sovereignEntry) return null;
        const uniqueVolumes = new Set(nonRawPriced.map(r => r.sales_volume ?? 0));
        if (uniqueVolumes.size > 1) {
          // Real per-grade sales data — pick highest volume grade
          return [...nonRawPriced].sort((a, b) => (b.sales_volume || 0) - (a.sales_volume || 0))[0] ?? null;
        }
        // All grades share same volume (CSV total) — anchor = sovereign (highest graded)
        return { grade: sovereignEntry.grade, price_cents: sovereignEntry.priceCents, sales_volume: sovereignEntry.salesVolume };
      })();

      // Atomic: raw ungraded price only
      const atomicPriceCents = fmvRaw;
      const anchorPriceCents = anchorEntry ? anchorEntry.price_cents : 0;

      const instrumentStates = {
        atomic:   atomicPriceCents > 0 ? { grade: 'RAW', priceCents: atomicPriceCents } : null,
        anchor:   anchorEntry ? { grade: anchorEntry.grade, priceCents: anchorEntry.price_cents, salesVolume: anchorEntry.sales_volume } : null,
        sovereign: sovereignEntry ? { grade: sovereignEntry.grade, priceCents: sovereignEntry.priceCents } : null,
        gradeSpectrum: pricedGrades,
        anchorToAtomicMultiple: atomicPriceCents > 0 && anchorPriceCents > 0
          ? +(anchorPriceCents / atomicPriceCents).toFixed(2) : null,
        sovereignToAtomicMultiple: atomicPriceCents > 0 && sovereignEntry?.priceCents > 0
          ? +(sovereignEntry.priceCents / atomicPriceCents).toFixed(2) : null,
      };

      const latestSaleImageUrl = latestSaleImageRes.rows[0]?.image_url ?? null;

      // Grade-specific FMV lookup for divergence calculation
      const fmvByGrade = new Map(cleanGrades.map(r => [r.grade, r.price_cents]));

      // Sale intelligence metrics
      const sm = saleMetricsRes.rows[0];
      const saleIntelligence = {
        totalSales: sm?.total_sales ?? 0,
        lastSaleDate: sm?.last_sale_date ?? null,
        daysSinceLastSale: sm?.days_since_last_sale ?? null,
        confidenceWeightedMeanPrice: sm?.confidence_weighted_mean_price
          ? parseInt(sm.confidence_weighted_mean_price, 10)
          : null,
      };

      // ── INSTRUMENT INTELLIGENCE ───────────────────────────────────────────
      // Anchor Classification — constitutional identity from series distribution
      const seriesFmvs = siblingRes.rows
        .map(r => parseInt(r.fmv_98) || 0)
        .filter(v => v > 0)
        .sort((a, b) => a - b);
      seriesFmvs.push(fmv98);
      seriesFmvs.sort((a, b) => a - b);
      const seriesLen = seriesFmvs.length;
      const rank = fmv98 > 0 ? seriesFmvs.filter(v => v <= fmv98).length / seriesLen : 0;
      let anchorClass = 'OTC';
      if (fmv98 > 0) {
        if (rank >= 0.90)       anchorClass = 'SOVEREIGN';
        else if (rank >= 0.60)  anchorClass = 'ATOMIC';
        else if (rank >= 0.25)  anchorClass = 'STD';
        else                     anchorClass = 'OTC';
      }

      // Liquidity Intelligence — scored from sale cadence + grade coverage
      const totalSales   = sm?.total_sales ?? 0;
      const daysSince    = sm?.days_since_last_sale ?? 9999;
      const gradeCoverage = cleanGrades.length;

      let liquidityScore = 0;
      // Component 1: total sales depth (0–35)
      if (totalSales >= 20)      liquidityScore += 35;
      else if (totalSales >= 10) liquidityScore += 25;
      else if (totalSales >= 5)  liquidityScore += 15;
      else if (totalSales >= 1)  liquidityScore += 7;
      // Component 2: recency of last sale (0–35)
      if (daysSince <= 90)        liquidityScore += 35;
      else if (daysSince <= 365)  liquidityScore += 22;
      else if (daysSince <= 730)  liquidityScore += 10;
      else if (daysSince <= 1825) liquidityScore += 3;
      // Component 3: grade coverage breadth (0–20)
      if (gradeCoverage >= 8)     liquidityScore += 20;
      else if (gradeCoverage >= 5) liquidityScore += 13;
      else if (gradeCoverage >= 3) liquidityScore += 7;
      else if (gradeCoverage >= 1) liquidityScore += 3;
      // Component 4: premium grade presence (0–10)
      const hasPremiumGrade = cleanGrades.some(g => ['9.8', '9.6', '9.4'].includes(g.grade) && g.price_cents > 0);
      if (hasPremiumGrade) liquidityScore += 10;
      liquidityScore = Math.min(100, liquidityScore);

      let liquidityTier = 'Dormant';
      if (liquidityScore >= 75)      liquidityTier = 'Deep';
      else if (liquidityScore >= 45) liquidityTier = 'Active';
      else if (liquidityScore >= 20) liquidityTier = 'Thin';

      // Expected time-to-fill: median days between sales if data exists
      let expectedFillDays = null;
      if (totalSales >= 2 && sm?.last_sale_date) {
        // Rough cadence: assume sales span 2 years, divide by count
        const spanDays = Math.min(730, Math.max(30, daysSince || 365));
        expectedFillDays = Math.round(spanDays / Math.max(1, totalSales - 1));
      }

      // Volatility Percentile — from series CV distribution
      const volRow = volPctRes.rows[0];
      const volatilityPct = volRow?.volatility_pct ?? null;
      const volatilityCv  = volRow?.current_cv != null ? +parseFloat(volRow.current_cv).toFixed(2) : null;

      // Volatility Regime — behavioral state declaration
      let volatilityRegime = null;
      if (volatilityPct !== null) {
        if      (volatilityPct >= 85) volatilityRegime = 'PANIC';
        else if (volatilityPct >= 60) volatilityRegime = 'ELEVATED';
        else if (volatilityPct >= 25) volatilityRegime = 'NORMAL';
        else                          volatilityRegime = 'CALM';
      }

      console.log(`[DETAIL] instrument states: ${Date.now()-_t3}ms`); const _t4 = Date.now();
      // Regime Policy — configurable stress physics from regime_policy table
      let regimePolicy = null;
      try {
        const policyRes = await pool.query(
          `SELECT spread_multiplier, slippage_multiplier, fill_probability_delta,
                  fill_days_multiplier, elasticity_decay, structural_risk_flag, policy_version
           FROM regime_policy
           WHERE regime_name = $1 AND asset_class = 'equity' AND active_flag = true
           LIMIT 1`,
          [volatilityRegime || 'NORMAL']
        );
        regimePolicy = policyRes.rows[0] || null;
      } catch (_) { /* table may not exist yet — degrade gracefully */ }

      // Global Market Regime — from market_state (updated every tick by run_market_tick)
      let marketRegime4State = null;
      try {
        const msRes = await pool.query(`
          SELECT
            regime, market_regime_4state, drawdown, tick,
            stress_index, tectonic_tier, panic_duration_ticks,
            titan_overlay_active, titan_overlay_tier,
            titan_overlay_ticks_remaining, titan_overlay_total_duration,
            scar_vol_adjustment, scar_elasticity_adjustment, scar_spread_adjustment
          FROM market_state WHERE id = 1 LIMIT 1
        `);
        if (msRes.rows[0]) {
          const ms = msRes.rows[0];
          const TECTONIC_LABEL = ['Equilibrium','Surface Tremor','Fault Tension','Structural Shear','Seismic Event','Regional Collapse','Systemic Crisis'];
          marketRegime4State = {
            binaryRegime:           ms.regime,
            fourStateRegime:        ms.market_regime_4state,
            drawdown:               ms.drawdown   != null ? +parseFloat(ms.drawdown).toFixed(4)    : null,
            tick:                   ms.tick,
            stressIndex:            ms.stress_index   != null ? +parseFloat(ms.stress_index).toFixed(4) : null,
            tectonicTier:           ms.tectonic_tier  != null ? +ms.tectonic_tier : 0,
            tectonicLabel:          TECTONIC_LABEL[ms.tectonic_tier ?? 0] ?? 'Equilibrium',
            panicDurationTicks:     ms.panic_duration_ticks ?? 0,
            titanOverlayActive:     ms.titan_overlay_active ?? false,
            titanOverlayTier:       ms.titan_overlay_tier ?? 0,
            titanOverlayRemaining:  ms.titan_overlay_ticks_remaining ?? 0,
            titanOverlayTotal:      ms.titan_overlay_total_duration  ?? 0,
            scarVolAdjustment:      ms.scar_vol_adjustment       != null ? +parseFloat(ms.scar_vol_adjustment).toFixed(6)  : 0,
            scarElasticityAdj:      ms.scar_elasticity_adjustment != null ? +parseFloat(ms.scar_elasticity_adjustment).toFixed(4) : 0,
            scarSpreadAdj:          ms.scar_spread_adjustment     != null ? +parseFloat(ms.scar_spread_adjustment).toFixed(4) : 0,
          };
        }
      } catch (_) { /* market_state not available */ }
      console.log(`[DETAIL] regime+market: ${Date.now()-_t4}ms`); const _t5 = Date.now();

      // Base Execution Parameters — derived from liquidity state
      const BASE_SLIP_BPS = { Deep: [5, 20], Active: [10, 40], Thin: [25, 75], Dormant: [50, 150] };
      const baseSlip      = BASE_SLIP_BPS[liquidityTier] || [50, 150];
      const baseFillProb  = Math.max(5, Math.min(95, liquidityScore));

      // Computed Execution — base × regime multipliers (deterministic, server-authoritative)
      let computedExecution;
      if (regimePolicy) {
        const slipMult     = parseFloat(regimePolicy.slippage_multiplier);
        const fillDelta    = parseFloat(regimePolicy.fill_probability_delta);
        const fillDaysMult = parseFloat(regimePolicy.fill_days_multiplier);
        computedExecution = {
          slippageBps:       [Math.round(baseSlip[0] * slipMult), Math.round(baseSlip[1] * slipMult)],
          fillProbability:   Math.max(1, Math.min(99, Math.round(baseFillProb + fillDelta))),
          fillDays:          expectedFillDays != null ? Math.round(expectedFillDays * fillDaysMult) : null,
          structuralRiskFlag: !!regimePolicy.structural_risk_flag,
          regime:            volatilityRegime,
          policyVersion:     regimePolicy.policy_version || 'v1',
          baseSlippageBps:   baseSlip,
          baseFillProbability: baseFillProb,
        };
      } else {
        computedExecution = {
          slippageBps:        baseSlip,
          fillProbability:    baseFillProb,
          fillDays:           expectedFillDays,
          structuralRiskFlag: false,
          regime:             null,
          policyVersion:      null,
          baseSlippageBps:    baseSlip,
          baseFillProbability: baseFillProb,
        };
      }
      // ─────────────────────────────────────────────────────────────────────

      // ── TEMPORAL MEMORY ─────────────────────────────────────────────────
      const hist98 = historyRes.rows
        .filter(r => r.grade === '9.8')
        .sort((a, b) => new Date(a.observed_at) - new Date(b.observed_at));

      let lifetimeStats = null;
      if (hist98.length >= 2) {
        const prices = hist98.map(r => r.price_cents);
        const allTimeHighCents = Math.max(...prices);
        const allTimeLowCents  = Math.min(...prices);
        const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
        const variance = prices.reduce((s, p) => s + (p - mean) ** 2, 0) / prices.length;
        const lifetimeCv = mean > 0 ? Math.sqrt(variance) / mean : 0;

        let runningPeak = prices[0], maxDrawdownPct = 0;
        for (const p of prices) {
          if (p > runningPeak) runningPeak = p;
          const dd = runningPeak > 0 ? (runningPeak - p) / runningPeak * 100 : 0;
          if (dd > maxDrawdownPct) maxDrawdownPct = dd;
        }

        const firstObs = hist98[0].observed_at;
        const lastObs  = hist98[hist98.length - 1].observed_at;
        const dataSpanDays = Math.round((new Date(lastObs) - new Date(firstObs)) / 86400000);

        // Recovery speed: avg ticks from trough back to prior peak
        let recoverySamples = [], inDrawdown = false, troughIdx = 0;
        runningPeak = prices[0];
        for (let i = 1; i < prices.length; i++) {
          if (prices[i] < runningPeak * 0.80 && !inDrawdown) {
            inDrawdown = true; troughIdx = i;
          }
          if (inDrawdown && prices[i] >= runningPeak) {
            recoverySamples.push(i - troughIdx);
            inDrawdown = false; runningPeak = prices[i];
          }
          if (!inDrawdown && prices[i] > runningPeak) runningPeak = prices[i];
        }
        const avgRecoveryPoints = recoverySamples.length > 0
          ? Math.round(recoverySamples.reduce((a, b) => a + b, 0) / recoverySamples.length)
          : null;

        lifetimeStats = {
          pricePoints:      hist98.length,
          allTimeHighCents: allTimeHighCents,
          allTimeLowCents:  allTimeLowCents,
          maxDrawdownPct:   +maxDrawdownPct.toFixed(2),
          lifetimeCv:       +lifetimeCv.toFixed(4),
          firstObservation: firstObs,
          lastObservation:  lastObs,
          dataSpanDays:     dataSpanDays,
          avgRecoveryPoints: avgRecoveryPoints,
        };
      }

      // Timeline strip — downsample grade 9.8 to ≤200 points
      let timelineStrip = [];
      if (hist98.length > 0) {
        const step = Math.max(1, Math.floor(hist98.length / 200));
        for (let i = 0; i < hist98.length; i += step) {
          timelineStrip.push({
            date: hist98[i].observed_at,
            priceCents: hist98[i].price_cents,
          });
        }
        if (timelineStrip[timelineStrip.length - 1]?.date !== hist98[hist98.length - 1].observed_at) {
          timelineStrip.push({ date: hist98[hist98.length - 1].observed_at, priceCents: hist98[hist98.length - 1].price_cents });
        }
      }

      // Titan history (global)
      const titanRows = titanHistoryRes.rows;
      const titanHistory = {
        totalEvents:       titanRows.length,
        highestTier:       titanRows.length > 0 ? Math.max(...titanRows.map(r => r.titan_tier)) : 0,
        mostRecentTick:    titanRows.length > 0 ? titanRows[titanRows.length - 1].tick_at_trigger : null,
        mostRecentTier:    titanRows.length > 0 ? titanRows[titanRows.length - 1].titan_tier : null,
        mostRecentDrawdown: titanRows.length > 0 ? +parseFloat(titanRows[titanRows.length - 1].drawdown_at_trigger).toFixed(4) : null,
        events: titanRows.map(r => ({
          tier:            r.titan_tier,
          tick:            r.tick_at_trigger,
          drawdown:        +parseFloat(r.drawdown_at_trigger).toFixed(4),
          stress:          r.stress_index_at_trigger != null ? +parseFloat(r.stress_index_at_trigger).toFixed(4) : null,
          type:            r.intervention_type,
          overlayDuration: r.overlay_duration_ticks,
          triggeredAt:     r.triggered_at,
        })),
      };

      const scarVol    = marketRegime4State?.scarVolAdjustment  ?? 0;
      const scarElast  = marketRegime4State?.scarElasticityAdj  ?? 0;
      const scarSpread = marketRegime4State?.scarSpreadAdj      ?? 0;
      const scarTissue = {
        volAdjustment:    scarVol,
        elasticityAdj:    scarElast,
        spreadAdj:        scarSpread,
        hasScar:          scarVol !== 0 || scarElast !== 0 || scarSpread !== 0,
      };

      const temporalMemory = { lifetimeStats, titanHistory, scarTissue, timelineStrip };
      // ─────────────────────────────────────────────────────────────────────

      // ── Product year divergence guard ────────────────────────────────────
      // product_name encodes the actual publication year as a trailing (YYYY).
      // e.g. "Immortal Thor [Dell'Otto] #2 (2023)" → productYear = 2023
      // If this diverges from the issue.year by >10y the cover and creators
      // are almost certainly wrong (series identity collapse in ingestion).
      const productYearMatch = (variant.product_name || '').match(/\((\d{4})\)\s*$/);
      const productYear = productYearMatch ? parseInt(productYearMatch[1], 10) : null;
      const issueYear   = variant.year ? parseInt(variant.year, 10) : null;
      const yearGap     = (productYear && issueYear) ? Math.abs(productYear - issueYear) : 0;
      const yearDivergence = yearGap > 10;
      // Suppress cover when year is diverged — the resolved image belongs to a different series
      const safeCoverUrl = yearDivergence ? null : (variant.cover_image_url || null);

      console.log(`[DETAIL] pre-json: ${Date.now()-_t5}ms | TOTAL: ${Date.now()-_t0}ms`);
      const detailPayload = {
        latestSaleImageUrl,
        variant: {
          id: variant.id,
          workId: variant.work_id || null,
          issueId: variant.issue_id || null,
          productName: variant.product_name,
          variantDescription: variant.variant_description,
          variantKey: variant.variant_key,
          assetClass: variant.asset_class || null,
          marketLane: variant.market_lane || null,
          pricechartingId: variant.pricecharting_id,
          pricechartingSlug: variant.pricecharting_slug,
          issueNumber: variant.issue_number,
          year: variant.year,
          productYear,
          yearDivergence,
          yearGap,
          workName: variant.work_name,
          publisher: variant.publisher,
          era,
          scarcityTier,
          coverImageUrl: safeCoverUrl,
          coverSource: yearDivergence ? null : (variant.image_source || null),
          coverResolvedAt: variant.cover_resolved_at || null,
          totalGradesPriced: variant.total_grades_priced || 0,
          issueStatus: variant.issue_status,
          verificationStatus: variant.verification_status || 'unverified',
          verificationErrors: variant.verification_errors || [],
        },
        issueReferencePoints: (() => {
          const issueSovPrice = variant.sovereign_price_cents ? parseInt(variant.sovereign_price_cents) : 0;
          const issueSovThreshold = isSignatureSeries ? 7500 : 4500;
          const issueSovValid = issueSovPrice >= issueSovThreshold;
          return {
            anchorGrade: variant.anchor_grade ? parseFloat(variant.anchor_grade) : null,
            anchorPriceCents: variant.anchor_price_cents ? parseInt(variant.anchor_price_cents) : null,
            sovereignGrade: issueSovValid && variant.sovereign_grade ? parseFloat(variant.sovereign_grade) : null,
            sovereignPriceCents: issueSovValid ? issueSovPrice : null,
            rarityGap: (issueSovValid && variant.anchor_grade && variant.sovereign_grade)
              ? parseFloat((parseFloat(variant.sovereign_grade) - parseFloat(variant.anchor_grade)).toFixed(1))
              : null,
          };
        })(),
        series: {
          totalIssues: variant.total_issues || 0,
          totalPriced: variant.total_priced || 0,
          lastCrawled: variant.last_crawled || null,
          category: variant.pricecharting_console || 'Comic Books',
        },
        keyPrices: {
          fmv98Cents: fmv98,
          fmv10Cents: fmv10,
          fmvRawCents: fmvRaw,
          sovPriceCents: sovPriceCents,
          sovGrade: sovGrade,
          premiumPct: fmv98 > 0 && fmv10 > 0 ? +((((fmv10 - fmv98) / fmv98) * 100).toFixed(1)) : null,
          gradeCount: cleanGrades.length,
          observedAt: cleanGrades[0]?.observed_at || null,
          anchor9_8: fmv98,
        },
        wikiSummary: wikiRes.rows[0]?.wiki_summary ?? null,
        instrumentStates,
        censusSummary,
        gradeLattice: cleanGrades.map(r => ({
          grade: r.grade,
          priceCents: r.price_cents,
          salesVolume: r.sales_volume,
          observedAt: r.observed_at,
        })),
        priceHistory: cleanHistory.map(r => ({
          grade: r.grade,
          priceCents: r.price_cents,
          observedAt: r.observed_at,
        })),
        otherPrintings: printingsRes.rows.map(r => ({
          id: r.id,
          productName: r.product_name,
          variantDescription: r.variant_description,
          variantKey: r.variant_key,
          artifactType: r.artifact_type || null,
          fmv98Cents: r.fmv_98,
          coverImageUrl: r.cover_image_url || null,
        })),
        seriesIssues: siblingRes.rows.map(r => ({
          id: r.id,
          productName: r.product_name,
          variantDescription: r.variant_description,
          issueNumber: r.issue_number,
          year: r.year,
          publicationEra: r.publication_era || null,
          fmv98Cents: r.fmv_98 ? parseInt(r.fmv_98) : null,
          fmv96Cents: r.fmv_96 ? parseInt(r.fmv_96) : null,
          fmv94Cents: r.fmv_94 ? parseInt(r.fmv_94) : null,
          fmvRawCents: r.fmv_raw ? parseInt(r.fmv_raw) : null,
          sovPriceCents: r.fmv_sov ? parseInt(r.fmv_sov) : null,
          sovGrade: r.sov_grade || null,
          censusTotal: r.census_total ? parseInt(r.census_total) : null,
          census98: r.census_98 ? parseInt(r.census_98) : null,
          coverImageUrl: r.cover_image_url || null,
        })),
        recentSales: recentSalesRes.rows.map(r => {
          const fmvForGrade = fmvByGrade.get(r.grade) ?? fmv98 ?? null;
          const saleDeltaPct = fmvForGrade && fmvForGrade > 0
            ? +((((r.price_cents - fmvForGrade) / fmvForGrade) * 100).toFixed(1))
            : null;
          return {
            grade: r.grade,
            priceCents: r.price_cents,
            soldAt: r.sold_at,
            venue: r.venue,
            sourceUrl: r.source_url || null,
            certNumber: r.cert_number || null,
            confidenceScore: r.confidence_score,
            fmvAtGradeCents: fmvForGrade,
            saleDeltaPct,
          };
        }),
        saleIntelligence,
        instrumentIntelligence: {
          anchorClass,
          liquidityScore,
          liquidityTier,
          expectedFillDays,
          volatilityPct,
          volatilityCv,
          volatilityRegime,
          computedExecution,
          marketRegime: marketRegime4State,
        },
        temporalMemory,
      };
      setDetailCache(variantId, detailPayload);
      res.json(detailPayload);
    } catch (err) {
      console.error('[HAMMER-API] equity-detail error:', err.message);
      res.status(500).json({ error: 'Failed to get equity detail' });
    }
  });

  app.get('/api/hammer/asset-detail/:symbol', async (req, res) => {
    try {
      const { symbol } = req.params;

      const instrRes = await pool.query(
        `SELECT id, symbol, instrument_type, display_name, description, 
                underlying_ids, parameters, current_value, value_unit
         FROM derived_instruments
         WHERE symbol = $1`, [symbol]
      );

      if (instrRes.rows.length === 0) {
        return res.status(404).json({ error: 'Instrument not found' });
      }

      const instr = instrRes.rows[0];

      let constituents = [];
      if (instr.underlying_ids && instr.underlying_ids.length > 0) {
        const constRes = await pool.query(
          `SELECT v.id, v.product_name, 
                  (SELECT gp.price_cents FROM comic_market_instrument_grade_prices gp WHERE gp.variant_id = v.id AND gp.grade = '9.8' LIMIT 1) as fmv_98
           FROM comic_instrument_market_artifacts v
           WHERE v.id = ANY($1)
           LIMIT 20`, [instr.underlying_ids]
        );
        constituents = constRes.rows;
      }

      res.json({
        instrument: {
          id: instr.id,
          symbol: instr.symbol,
          assetType: instr.instrument_type,
          displayName: instr.display_name,
          description: instr.description,
          pricing: instr.current_value,
          parameters: instr.parameters,
          valueUnit: instr.value_unit,
        },
        constituents: constituents.map(c => ({
          id: c.id,
          productName: c.product_name,
          fmv98Cents: c.fmv_98,
        })),
      });
    } catch (err) {
      console.error('[HAMMER-API] asset-detail error:', err.message);
      res.status(500).json({ error: 'Failed to get asset detail' });
    }
  });

  // Global sales feed — last N realized transactions across all variants
  app.get('/api/hammer/recent-sales', async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit) || 50, 200);
      const result = await pool.query(
        `SELECT
           sr.id,
           sr.grade,
           sr.price_cents,
           sr.sold_at,
           sr.venue,
           sr.source_url,
           sr.cert_number,
           sr.confidence_score,
           sr.image_url,
           v.id as variant_id,
           v.product_name,
           gp.price_cents as fmv_at_grade_cents
         FROM pf_sale_records sr
         JOIN comic_instrument_market_artifacts v ON v.id = sr.variant_id
         LEFT JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = sr.variant_id AND gp.grade = sr.grade
         ORDER BY sr.sold_at DESC
         LIMIT $1`,
        [limit]
      );

      const rows = result.rows.map(r => {
        const fmv = r.fmv_at_grade_cents ? parseInt(r.fmv_at_grade_cents, 10) : null;
        const saleDeltaPct = fmv && fmv > 0
          ? +((((r.price_cents - fmv) / fmv) * 100).toFixed(1))
          : null;
        return {
          id: r.id,
          variantId: r.variant_id,
          productName: r.product_name,
          grade: r.grade,
          priceCents: r.price_cents,
          soldAt: r.sold_at,
          venue: r.venue,
          sourceUrl: r.source_url || null,
          certNumber: r.cert_number || null,
          confidenceScore: r.confidence_score,
          imageUrl: r.image_url || null,
          fmvAtGradeCents: fmv,
          saleDeltaPct,
        };
      });

      res.json({ sales: rows, total: rows.length });
    } catch (err) {
      console.error('[HAMMER-API] recent-sales error:', err.message);
      res.status(500).json({ error: 'Failed to get recent sales' });
    }
  });

  // Crawlbase token validation — quick health check
  app.get('/api/ingestion/crawlbase/validate', async (_req, res) => {
    const token = getCrawlbaseToken();
    if (!token) {
      return res.json({ ok: false, reason: 'CRAWLBASE_API_TOKEN is not set' });
    }
    try {
      const testUrl = encodeURIComponent('https://httpbin.org/get');
      const apiRes = await fetch(`https://api.crawlbase.com/?token=${token}&url=${testUrl}`, {
        signal: AbortSignal.timeout(12000),
      });
      const body = await apiRes.text();
      if (body.includes('Token is invalid')) {
        return res.json({ ok: false, reason: 'Token is invalid — check your Crawlbase dashboard' });
      }
      res.json({ ok: true, status: apiRes.status, tokenLength: token.length });
    } catch (err) {
      res.json({ ok: false, reason: err.message });
    }
  });

  // Crawlbase — scrape a Heritage lot page for cert, date, grade, image
  app.post('/api/ingestion/crawlbase/heritage-lot', async (req, res) => {
    const token = getCrawlbaseToken();
    if (!token) {
      return res.status(400).json({ error: 'CRAWLBASE_API_TOKEN is not set' });
    }

    const { lotUrl } = req.body ?? {};
    if (!lotUrl || !lotUrl.includes('ha.com')) {
      return res.status(400).json({ error: 'lotUrl must be a Heritage Auctions lot URL' });
    }

    try {
      const { load } = await import('cheerio');
      const apiUrl = `https://api.crawlbase.com/?token=${token}&url=${encodeURIComponent(lotUrl)}`;

      console.log(`[CRAWLBASE-HERITAGE] Scraping: ${lotUrl}`);
      const fetchRes = await fetch(apiUrl, { signal: AbortSignal.timeout(35000) });
      const html = await fetchRes.text();

      if (html.includes('Token is invalid')) {
        return res.status(401).json({ error: 'Crawlbase token is invalid' });
      }

      const $ = load(html);
      const bodyText = $('body').text();

      // Cert number
      const certMatch = bodyText.match(/CGC Certification (?:ID|No\.?)[:\s]+(\d{7,12})/i) ||
                        html.match(/CGC Certification (?:ID|No\.?)[:\s]+(\d{7,12})/i);
      const certNumber = certMatch?.[1] ?? null;

      // Grade
      const ogTitle = $('meta[property="og:title"]').attr('content') || '';
      const gradeMatch = (ogTitle || bodyText).match(/CGC\s+(?:NM[+-]?\/?MT\+?\s+)?(\d+\.\d+)/i);
      const validGrades = ['10.0','9.9','9.8','9.6','9.4','9.2','9.0','8.5','8.0','7.5','7.0','6.5','6.0'];
      const grade = gradeMatch ? (validGrades.includes(gradeMatch[1]) ? gradeMatch[1] : null) : null;

      // Sold date
      const dateMatch = bodyText.match(/Sold\s+(?:on\s+)?([A-Z][a-z]+\s+\d{1,2},\s+\d{4})/i) ||
                        html.match(/Sold\s+(?:on\s+)?([A-Z][a-z]+\s+\d{1,2},\s+\d{4})/i);
      const soldDate = dateMatch ? dateMatch[1] : null;

      // Image
      const imgMatch = html.match(/https:\/\/dyn\d+\.heritagestatic\.com\/ha\?p=[^"'\s)&]+/);
      const imageUrl = imgMatch ? imgMatch[0] + '&w=850&h=600&it=product' : null;

      console.log(`[CRAWLBASE-HERITAGE] cert=${certNumber} grade=${grade} date=${soldDate}`);
      res.json({ url: lotUrl, certNumber, grade, soldDate, imageUrl, title: ogTitle || null });
    } catch (err) {
      console.error('[CRAWLBASE-HERITAGE] Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // ── Census summary endpoint ────────────────────────────────────────────────
  app.get('/api/census/summary', async (req, res) => {
    try {
      const { series_slug } = req.query;

      const params = [];
      let whereClause = '';
      if (series_slug) {
        params.push(series_slug);
        whereClause = `WHERE ics.series_slug = $1`;
      }

      // Latest snapshot per issue (per series if filtered)
      const { rows } = await pool.query(`
        SELECT DISTINCT ON (ics.series_slug, ics.issue_label, ics.variant_label)
          ics.id, ics.snapshot_date, ics.series_slug, ics.issue_label,
          ics.variant_label, ics.is_variant_row, ics.total_graded,
          ics.grade_10_0, ics.grade_9_9, ics.grade_9_8, ics.grade_9_6, ics.grade_9_4,
          ics.grade_9_2, ics.grade_9_0, ics.grade_8_5, ics.grade_8_0,
          ics.grade_7_5, ics.grade_7_0, ics.grade_6_5, ics.grade_6_0,
          ics.grade_5_5, ics.grade_5_0, ics.grade_4_5, ics.grade_4_0,
          ics.grade_3_5, ics.grade_3_0, ics.grade_2_5, ics.grade_2_0,
          ics.grade_1_8, ics.grade_1_5, ics.grade_1_0, ics.grade_0_5,
          ics.grade_ng, ics.grade_pg, ics.grade_cvr,
          d.float_concentration_ratio, d.high_grade_density,
          d.trophy_eligible_count, d.spine_eligible_count,
          d.entry_eligible_count, d.sub_spine_count
        FROM issue_census_snapshots ics
        LEFT JOIN cgc_census_derived d ON d.snapshot_id = ics.id
        ${whereClause}
        ORDER BY ics.series_slug, ics.issue_label, ics.variant_label, ics.snapshot_date DESC
      `, params);

      if (rows.length === 0) {
        return res.json({ meta: { no_data: true, message: 'No census snapshot available.' } });
      }

      const snapshotDate = rows[0].snapshot_date;
      const issues = rows.map(r => ({
        issueLabel:              r.issue_label,
        variantLabel:            r.variant_label,
        isVariantRow:            r.is_variant_row,
        totalGraded:             r.total_graded,
        trophyEligibleCount:     r.trophy_eligible_count,
        spineEligibleCount:      r.spine_eligible_count,
        entryEligibleCount:      r.entry_eligible_count,
        subSpineCount:           r.sub_spine_count,
        floatConcentrationRatio: r.float_concentration_ratio,
        highGradeDensity:        r.high_grade_density,
        gradeHistogram: {
          '10.0': r.grade_10_0, '9.9': r.grade_9_9, '9.8': r.grade_9_8,
          '9.6':  r.grade_9_6,  '9.4': r.grade_9_4, '9.2': r.grade_9_2,
          '9.0':  r.grade_9_0,  '8.5': r.grade_8_5, '8.0': r.grade_8_0,
          '7.5':  r.grade_7_5,  '7.0': r.grade_7_0, '6.5': r.grade_6_5,
          '6.0':  r.grade_6_0,  '5.5': r.grade_5_5, '5.0': r.grade_5_0,
          '4.5':  r.grade_4_5,  '4.0': r.grade_4_0, '3.5': r.grade_3_5,
          '3.0':  r.grade_3_0,  '2.5': r.grade_2_5, '2.0': r.grade_2_0,
          '1.8':  r.grade_1_8,  '1.5': r.grade_1_5, '1.0': r.grade_1_0,
          '0.5':  r.grade_0_5,  'NG':  r.grade_ng,
        },
      }));

      const seriesSlugs = [...new Set(rows.map(r => r.series_slug).filter(Boolean))];

      res.json({
        snapshot_date: snapshotDate,
        series_slug: series_slug || null,
        series_slugs: seriesSlugs,
        issues,
        meta: {
          snapshot_count: rows.length,
          no_data: false,
        },
      });
    } catch (err) {
      console.error('[CENSUS-API] summary error:', err.message);
      res.status(500).json({ error: 'Failed to get census summary' });
    }
  });

  // ── SOV–ANCHOR Spread / Yield Curve ───────────────────────────────────────
  app.get('/api/market/sov-anchor-spread', async (_req, res) => {
    try {
      // By-era summary: median/avg spread between the 9.8 direct SOV price
      // and the newsstand ANCHOR's best available grade price.
      // Uses pi.publication_era (issue-level era, not series lineage).
      // Filters out extreme outliers (ratio > 400x) which represent data errors.
      const { rows: byEra } = await pool.query(`
        WITH sov_p AS (
          SELECT v.issue_id, gp.price_cents AS p98
          FROM comic_instrument_market_artifacts v
          JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = '9.8'
          WHERE v.asset_class = 'SOV'
        ),
        anchor_p AS (
          SELECT DISTINCT ON (v.issue_id)
            v.issue_id, gp.grade AS best_grade, gp.price_cents AS best_price
          FROM comic_instrument_market_artifacts v
          JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
            AND gp.grade != 'RAW' AND gp.grade != '10.0'
          WHERE v.asset_class = 'ANCHOR'
          ORDER BY v.issue_id, gp.price_cents DESC
        ),
        spread AS (
          SELECT
            sp.issue_id,
            sp.p98,
            ap.best_price,
            ap.best_grade,
            sp.p98::numeric / ap.best_price AS ratio
          FROM sov_p sp
          JOIN anchor_p ap ON ap.issue_id = sp.issue_id
          WHERE ap.best_price > 0 AND sp.p98::numeric / ap.best_price <= 400
        )
        SELECT
          COALESCE(pi.publication_era, 'unknown') AS era,
          COUNT(*)::int AS n,
          (AVG(s.p98) / 100)::numeric(10,2) AS avg_sov_price,
          (AVG(s.best_price) / 100)::numeric(10,2) AS avg_anchor_price,
          (AVG(s.ratio))::numeric(10,3) AS avg_ratio,
          (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY s.ratio))::numeric(10,3) AS median_ratio,
          (MAX(s.ratio))::numeric(10,2) AS max_ratio,
          (MIN(s.ratio))::numeric(10,2) AS min_ratio,
          COUNT(CASE WHEN s.ratio < 1 THEN 1 END)::int AS inverted_count
        FROM spread s
        JOIN pp_issues pi ON pi.id = s.issue_id
        GROUP BY pi.publication_era
        ORDER BY
          CASE COALESCE(pi.publication_era,'unknown')
            WHEN 'golden' THEN 1 WHEN 'atomic' THEN 2 WHEN 'silver' THEN 3
            WHEN 'bronze' THEN 4 WHEN 'copper' THEN 5 WHEN 'modern' THEN 6
            WHEN 'postmodern' THEN 7 WHEN 'independent' THEN 8
            ELSE 9
          END
      `);

      // Top 8 widest individual spreads (with anomaly filter)
      const { rows: widest } = await pool.query(`
        WITH sov_p AS (
          SELECT v.issue_id, v.variant_key AS sov_key, gp.price_cents AS p98
          FROM comic_instrument_market_artifacts v
          JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = '9.8'
          WHERE v.asset_class = 'SOV'
        ),
        anchor_p AS (
          SELECT DISTINCT ON (v.issue_id)
            v.issue_id, v.variant_key AS anchor_key, gp.grade, gp.price_cents
          FROM comic_instrument_market_artifacts v
          JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
            AND gp.grade != 'RAW' AND gp.grade != '10.0'
          WHERE v.asset_class = 'ANCHOR'
          ORDER BY v.issue_id, gp.price_cents DESC
        )
        SELECT
          pi.year,
          COALESCE(pi.publication_era, 'unknown') AS era,
          pw.name AS series,
          pi.product_name,
          sp.sov_key, ap.anchor_key, ap.grade AS anchor_grade,
          sp.p98 AS sov_price_cents,
          ap.price_cents AS anchor_price_cents,
          (sp.p98::numeric / ap.price_cents)::numeric(10,2) AS ratio
        FROM sov_p sp
        JOIN anchor_p ap ON ap.issue_id = sp.issue_id
        JOIN pp_issues pi ON pi.id = sp.issue_id
        JOIN pp_series pw ON pw.id = pi.work_id
        WHERE ap.price_cents > 0 AND sp.p98::numeric / ap.price_cents <= 400
        ORDER BY ratio DESC LIMIT 8
      `);

      // Inverted spreads (newsstand premium — anchor > SOV 9.8)
      const { rows: inverted } = await pool.query(`
        WITH sov_p AS (
          SELECT v.issue_id, v.variant_key AS sov_key, gp.price_cents AS p98
          FROM comic_instrument_market_artifacts v
          JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id AND gp.grade = '9.8'
          WHERE v.asset_class = 'SOV'
        ),
        anchor_p AS (
          SELECT DISTINCT ON (v.issue_id)
            v.issue_id, v.variant_key AS anchor_key, gp.grade, gp.price_cents
          FROM comic_instrument_market_artifacts v
          JOIN comic_market_instrument_grade_prices gp ON gp.variant_id = v.id
            AND gp.grade != 'RAW' AND gp.grade != '10.0'
          WHERE v.asset_class = 'ANCHOR'
          ORDER BY v.issue_id, gp.price_cents DESC
        )
        SELECT
          pi.year, COALESCE(pi.publication_era,'unknown') AS era,
          pw.name AS series, pi.product_name,
          sp.sov_key, ap.anchor_key, ap.grade AS anchor_grade,
          sp.p98 AS sov_price_cents, ap.price_cents AS anchor_price_cents,
          (sp.p98::numeric / ap.price_cents)::numeric(10,3) AS ratio
        FROM sov_p sp
        JOIN anchor_p ap ON ap.issue_id = sp.issue_id
        JOIN pp_issues pi ON pi.id = sp.issue_id
        JOIN pp_series pw ON pw.id = pi.work_id
        WHERE ap.price_cents > sp.p98 AND ap.price_cents > 0
        ORDER BY ratio ASC LIMIT 10
      `);

      res.json({
        byEra: byEra.map(r => ({
          era: r.era,
          n: r.n,
          avgSovPrice: parseFloat(r.avg_sov_price),
          avgAnchorPrice: parseFloat(r.avg_anchor_price),
          avgRatio: parseFloat(r.avg_ratio),
          medianRatio: parseFloat(r.median_ratio),
          maxRatio: parseFloat(r.max_ratio),
          minRatio: parseFloat(r.min_ratio),
          invertedCount: r.inverted_count,
        })),
        widestSpreads: widest.map(r => ({
          year: r.year,
          era: r.era,
          series: r.series,
          productName: r.product_name,
          sovKey: r.sov_key,
          anchorKey: r.anchor_key,
          anchorGrade: r.anchor_grade,
          sovPriceCents: r.sov_price_cents,
          anchorPriceCents: r.anchor_price_cents,
          ratio: parseFloat(r.ratio),
        })),
        invertedSpreads: inverted.map(r => ({
          year: r.year,
          era: r.era,
          series: r.series,
          productName: r.product_name,
          sovKey: r.sov_key,
          anchorKey: r.anchor_key,
          anchorGrade: r.anchor_grade,
          sovPriceCents: r.sov_price_cents,
          anchorPriceCents: r.anchor_price_cents,
          ratio: parseFloat(r.ratio),
        })),
      });
    } catch (err) {
      console.error('[SOV-ANCHOR-SPREAD] error:', err.message);
      res.status(500).json({ error: 'Failed to compute SOV-ANCHOR spread' });
    }
  });

  // ── Cultural Intelligence API ─────────────────────────────────────────────
  app.get('/api/hammer/cultural-intelligence/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;

      const metaRes = await pool.query(`
        SELECT
          a.id, a.artifact_type, a.variant_key,
          i.issue_number, i.year, i.publication_era,
          w.name AS series_name, w.publisher
        FROM comic_instrument_market_artifacts a
        LEFT JOIN pp_issues i ON i.id = a.issue_id
        LEFT JOIN pp_series w ON w.id = i.work_id
        WHERE a.id = $1
      `, [variantId]);

      if (metaRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Artifact not found' });
      }

      const meta = metaRes.rows[0];
      const seriesName = meta.series_name || 'Unknown Series';
      const issueNumber = String(meta.issue_number || '1');
      const year = meta.year ? parseInt(meta.year) : null;
      const publisher = meta.publisher || 'Unknown';
      const era = meta.publication_era || deriveEra(year);

      const priceRes = await pool.query(`
        SELECT grade, price_cents FROM comic_market_instrument_grade_prices
        WHERE variant_id = $1 AND grade IN ('RAW', '9.8')
      `, [variantId]);
      const rawPrice = (priceRes.rows.find(r => r.grade === 'RAW')?.price_cents ?? 0);
      const price98 = (priceRes.rows.find(r => r.grade === '9.8')?.price_cents ?? 0);
      const premiumRatio = rawPrice > 0 && price98 > 0 ? price98 / rawPrice : 1;

      const seriesSlug = seriesName.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(' ').slice(0, 3).join('%');

      const [centerRes, leftRes, rightRes] = await Promise.all([
        pool.query(`
          SELECT id AS video_id, title, channel AS channel_title, thumbnail_url
          FROM "CMI_issue_videos"
          WHERE variant_id = $1
          ORDER BY COALESCE(weighted_score::float, raw_score::float, 0) DESC
          LIMIT 1
        `, [variantId]),
        pool.query(`
          SELECT video_id, title, channel_title, thumbnail_url
          FROM "CMI_LR_video_items"
          WHERE LOWER(title) LIKE $1
            AND LOWER(title) NOT LIKE '%interview%'
          LIMIT 1
        `, [`%${seriesSlug}%`]),
        pool.query(`
          SELECT video_id, title, channel_title, thumbnail_url
          FROM "CMI_LR_video_items"
          WHERE LOWER(title) LIKE '%interview%'
            OR LOWER(description) LIKE '%interview%'
          ORDER BY RANDOM()
          LIMIT 1
        `),
      ]);

      const makeSlot = (row, role, fallback) => {
        if (!row) return null;
        const videoId = row.video_id;
        return {
          videoId,
          title: row.title || '',
          channel: row.channel_title || '',
          thumbnailUrl: row.thumbnail_url || `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
          youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
          role,
          aiCaption: fallback,
        };
      };

      const isFirstIssue = issueNumber === '1';
      const isVariant = meta.artifact_type === 'true_variant';
      const keyIssueScore = isFirstIssue ? 0.82 : isVariant ? 0.65 : 0.45;
      const significanceLabel = keyIssueScore >= 0.80 ? 'Landmark Issue'
        : keyIssueScore >= 0.60 ? 'High Historical Significance'
        : keyIssueScore >= 0.45 ? 'Notable Historical Artifact'
        : 'Collector Artifact';

      const ERA_COLORS = {
        golden: '#f59e0b', silver: '#8fadc7', bronze: '#cd7f32',
        copper: '#b87333', modern: '#4ade80', unknown: '#6b7280',
      };
      const eraColor = ERA_COLORS[era] || '#8fadc7';

      // ── OpenRouter narrative generation ──────────────────────────────────────
      let narrative = null;
      try {
        const variantNote = isVariant && meta.variant_key ? ` (${meta.variant_key} variant)` : '';
        const leftTitle  = leftRes.rows[0]?.title   || `${seriesName} series overview`;
        const centerTitle = centerRes.rows[0]?.title || `${seriesName} #${issueNumber} analysis`;
        const rightTitle = rightRes.rows[0]?.title   || 'creator interview';

        const prompt = `You are a cultural archivist for a Bloomberg-style comic book financial terminal.
Respond ONLY with a single valid JSON object — no markdown, no code blocks, no commentary before or after.

Comic: ${seriesName} #${issueNumber}${variantNote}${year ? ` (${year})` : ''}
Publisher: ${publisher} | Era: ${era}${isFirstIssue ? ' | FIRST ISSUE' : ''}
9.8 FMV: ${price98 > 0 ? '$' + (price98 / 100).toFixed(2) : 'unknown'} | Grade premium: ${premiumRatio.toFixed(1)}x

Return exactly this JSON structure, all values as plain strings:
{
  "issueNarrative": "2-3 sentences on what makes this issue notable — first appearances, deaths, key story moments, or why collectors seek it.",
  "storyArc": "1-2 sentences on the arc this issue belongs to and its place in the larger narrative.",
  "seriesHistory": "2 sentences on when the series launched, its significance in the publisher lineup, and cultural legacy.",
  "historicalContext": "2 sentences on the cultural backdrop of this era when this was published.",
  "collectorIntel": "2 sentences on print run context, condition sensitivity, and best value grade entry.",
  "marketSignal": "One direct sentence on this issue as a collectible asset now. Reference grade premium if notable.",
  "historicalSeries": "3 sentences tracing the full publication arc of this series — launch, peak era, milestone issues, and collector legacy today.",
  "keyFacts": "Exactly 4 items separated by ' · ' covering: creative team, key story event in this issue, print run era context, one census or grade fact.",
  "assetMetadata": "2-3 sentences on pressing notes, what documentation adds value, and the condition threshold separating common from premium copies."
}`;

        const completion = await openrouter.chat.completions.create({
          model: 'meta-llama/llama-3.3-70b-instruct',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 1400,
          temperature: 0.65,
        });

        const raw = completion.choices?.[0]?.message?.content?.trim() || '';
        const j0 = raw.indexOf('{'), j1 = raw.lastIndexOf('}');
        if (j0 !== -1 && j1 !== -1) {
          try { narrative = JSON.parse(raw.slice(j0, j1 + 1)); }
          catch (e) { console.warn('[HAMMER] Cultural narrative JSON parse failed:', e.message); }
        }

      } catch (aiErr) {
        console.warn('[HAMMER] Cultural AI generation failed:', aiErr.message);
        // narrative stays null — frontend handles gracefully
      }

      res.json({
        success: true,
        canonicalSignificance: {
          flags: [era, publisher, ...(isFirstIssue ? ['First Issue'] : [])].filter(Boolean),
          era, eraColor, year: year || 0,
          issueNumber, workName: seriesName, publisher,
          isFirstIssue, premiumRatio, keyIssueScore, significanceLabel,
        },
        relatedAnalysis: {
          semanticQuery: `${seriesName} #${issueNumber} ${year || ''}`.trim(),
          videos: [], count: 0, pineconeOk: false,
        },
        archiveSlots: {
          left: makeSlot(leftRes.rows[0] || null, 'series_context', `Series history and overview of ${seriesName}.`),
          center: makeSlot(centerRes.rows[0] || null, 'issue_focal', `In-depth analysis of ${seriesName} #${issueNumber}.`),
          right: makeSlot(rightRes.rows[0] || null, 'creator_interview', 'Creator interview from the comics market archive.'),
        },
        narrative,
      });
    } catch (err) {
      console.error('[HAMMER] Cultural intelligence error:', err.message);
      res.status(500).json({ success: false, error: 'Failed to generate cultural intelligence' });
    }
  });


  // ── AI Creators — identify creative team when DB has no record ──────────
  app.get('/api/hammer/ai-creators/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;

      const metaRes = await pool.query(`
        SELECT a.variant_key, i.issue_number, i.year, i.publication_era,
               w.name AS series_name, w.publisher
        FROM comic_instrument_market_artifacts a
        LEFT JOIN pp_issues i ON i.id = a.issue_id
        LEFT JOIN pp_series w ON w.id = i.work_id
        WHERE a.id = $1
      `, [variantId]);

      if (metaRes.rows.length === 0) return res.status(404).json({ success: false, creators: [] });

      const m = metaRes.rows[0];
      const seriesName = m.series_name || 'Unknown Series';
      const issueNum = String(m.issue_number || '?');
      const year = m.year ? parseInt(m.year) : null;
      const publisher = m.publisher || '';

      const prompt = `You are a comic book research specialist. For the comic below, identify the creative team for this SPECIFIC issue.
Respond ONLY with a valid JSON array — no markdown, no code blocks.

Comic: ${seriesName} #${issueNum}${year ? ` (${year})` : ''}${publisher ? ` — ${publisher}` : ''}

Return a JSON array of creator objects. Include only people with confirmed credits for this specific issue:
[
  {
    "name": "Full Name",
    "role": "writer",
    "bio": "One sentence on their career significance and what they are known for.",
    "keyWorks": "2-3 other notable works by this person, comma-separated"
  }
]

Roles must be one of: writer, penciler, inker, colorist, letterer, cover, editor
Include writer first, then penciler, then others.
If you are not confident about a specific person's credit on this exact issue, omit them rather than guess.
Return at minimum the writer and penciler if known.`;

      const completion = await openrouter.chat.completions.create({
        model: 'meta-llama/llama-3.3-70b-instruct',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 600,
        temperature: 0.3,
      });

      const raw = completion.choices?.[0]?.message?.content?.trim() || '';
      const j0 = raw.indexOf('['), j1 = raw.lastIndexOf(']');
      let creators = [];
      if (j0 !== -1 && j1 !== -1) {
        try { creators = JSON.parse(raw.slice(j0, j1 + 1)); } catch (_) {}
      }

      const imageMap = await resolveCreatorImages(creators.map(c => c.name));
      const creatorsWithImages = creators.map(c => ({
        ...c,
        imageUrl: imageMap[c.name] || null,
      }));

      res.json({ success: true, creators: creatorsWithImages, seriesName, issueNum, year, source: 'ai' });
    } catch (err) {
      console.warn('[HAMMER] AI creators error:', err.message);
      res.json({ success: false, creators: [] });
    }
  });

  // ── AI Intelligence — all 6 blocks in one call ──────────────────────────
  app.get('/api/hammer/ai-intelligence/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;

      const [metaRes, gradesRes, historyRes, censusRes, snapRes] = await Promise.all([
        pool.query(`
          SELECT a.asset_class, a.market_lane, a.artifact_type, a.variant_key,
                 i.issue_number, i.year, i.publication_era,
                 i.anchor_grade, i.sovereign_grade,
                 w.name AS series_name, w.publisher
          FROM comic_instrument_market_artifacts a
          LEFT JOIN pp_issues i ON i.id = a.issue_id
          LEFT JOIN pp_series w ON w.id = i.work_id
          WHERE a.id = $1
        `, [variantId]),
        pool.query(`
          SELECT grade, price_cents, sales_volume
          FROM comic_market_instrument_grade_prices WHERE variant_id = $1 ORDER BY price_cents DESC
        `, [variantId]),
        pool.query(`
          SELECT price_cents, observed_at FROM pf_price_history
          WHERE variant_id = $1 AND grade = '9.8'
          ORDER BY observed_at DESC LIMIT 14
        `, [variantId]),
        pool.query(`
          SELECT total_graded, grade_9_8, grade_9_4, grade_8_0, grade_6_0
          FROM issue_census_snapshots
          WHERE pf_issue_id = (SELECT issue_id FROM comic_instrument_market_artifacts WHERE id = $1)
          ORDER BY snapshot_date DESC LIMIT 1
        `, [variantId]),
        pool.query(`
          SELECT pricing_snapshot FROM hammer_queue_entries WHERE asset_id = $1 LIMIT 1
        `, [variantId]),
      ]);

      if (metaRes.rows.length === 0) return res.status(404).json({ success: false });

      const m = metaRes.rows[0];
      const seriesName = m.series_name || 'Unknown Series';
      const issueNum = String(m.issue_number || '?');
      const year = m.year ? parseInt(m.year) : null;
      const publisher = m.publisher || 'Unknown';
      const era = m.publication_era || 'unknown';
      const assetClass = m.asset_class || 'STD';
      const anchorGrade = m.anchor_grade || '9.8';
      const variantKey = m.variant_key || null;

      const gradeMap = {};
      for (const g of gradesRes.rows) gradeMap[g.grade] = g.price_cents;
      const raw98 = gradeMap['RAW'] || 0;
      const p98 = gradeMap['9.8'] || 0;
      const premMultiple = raw98 > 0 && p98 > 0 ? (p98 / raw98).toFixed(1) : null;

      const history = historyRes.rows;
      let priceTrend = 'stable';
      let trendPct = null;
      if (history.length >= 2) {
        const newest = history[0].price_cents;
        const oldest = history[history.length - 1].price_cents;
        if (oldest > 0) {
          trendPct = Math.round(((newest - oldest) / oldest) * 100);
          priceTrend = trendPct > 8 ? 'rising' : trendPct < -8 ? 'falling' : 'stable';
        }
      }
      const peakPrice = history.length ? Math.max(...history.map(h => h.price_cents)) : p98;
      const currentPrice = history.length ? history[0].price_cents : p98;

      const census = censusRes.rows[0] || null;
      const snap = snapRes.rows[0]?.pricing_snapshot || null;
      const delta30 = snap?.delta_30 ?? null;
      const delta90 = snap?.delta_90 ?? null;

      const gradeList = gradesRes.rows.map(g => `${g.grade}: $${(g.price_cents / 100).toFixed(2)}`).join(', ');
      const censusNote = census
        ? `CGC total graded: ${census.total_graded}, at 9.8: ${census.grade_9_8 || 0}, at 9.4: ${census.grade_9_4 || 0}`
        : 'Census data not indexed for this variant';
      const signalNote = (delta30 !== null || delta90 !== null)
        ? `30-day delta: ${delta30 !== null ? delta30 + '%' : 'n/a'}, 90-day delta: ${delta90 !== null ? delta90 + '%' : 'n/a'}, FMV: $${snap?.fmv_cents ? (snap.fmv_cents / 100).toFixed(2) : 'n/a'}`
        : 'No delta signals indexed';

      const prompt = `You are a senior analyst for a Bloomberg-style comic book financial terminal. Respond ONLY with valid JSON — no markdown, no code blocks.

Asset: ${seriesName} #${issueNum}${variantKey ? ` [${variantKey}]` : ''}${year ? ` (${year})` : ''}
Publisher: ${publisher} | Era: ${era} | Asset Class: ${assetClass} | Anchor Grade: ${anchorGrade}
Grade prices: ${gradeList || 'not available'}
Premium multiple RAW→9.8: ${premMultiple ? premMultiple + 'x' : 'n/a'}
Price trend (9.8, last 12 months): ${priceTrend}${trendPct !== null ? ` (${trendPct > 0 ? '+' : ''}${trendPct}%)` : ''} | Peak: $${(peakPrice / 100).toFixed(2)} | Current: $${(currentPrice / 100).toFixed(2)}
${censusNote}
Market signals: ${signalNote}

Generate exactly this JSON object — each value is a plain string, no nested objects:
{
  "priceStory": "2-3 sentences interpreting the price trajectory. Reference the trend direction, peak vs current price, and what this signals to a collector entering now.",
  "censusNarrative": "2 sentences on what the CGC census distribution reveals about supply concentration and grade scarcity for this issue.",
  "survivorBias": "2 sentences estimating total print run context for ${era} era ${publisher} comics, the likely census capture rate, and what ungraded supply means for price ceilings.",
  "creatorSignature": "2 sentences on the creative team's market legacy for this series — their output premium vs era peers, and what their authorship contributes to collector demand.",
  "intelligenceSynthesis": "2 sentences synthesizing all active signals (price trend, delta, asset class, premium multiple) into a single directional read. No hedge words.",
  "anchorGradeRationale": "2 sentences explaining why ${anchorGrade} is the anchor grade for a ${assetClass}-class asset of this era — what makes this grade the liquidity and reference anchor."
}`;

      let blocks = null;
      const completion = await openrouter.chat.completions.create({
        model: 'meta-llama/llama-3.3-70b-instruct',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 800,
        temperature: 0.6,
      });

      const raw = completion.choices?.[0]?.message?.content?.trim() || '';
      const j0 = raw.indexOf('{'), j1 = raw.lastIndexOf('}');
      if (j0 !== -1 && j1 !== -1) blocks = JSON.parse(raw.slice(j0, j1 + 1));

      res.json({ success: true, blocks });
    } catch (err) {
      console.warn('[HAMMER] AI intelligence error:', err.message);
      res.json({ success: false, blocks: null });
    }
  });

  // ── Metadata enrichment endpoints ───────────────────────────────────────
  app.get('/api/hammer/series-metadata/:seriesId', async (req, res) => {
    try {
      const { seriesId } = req.params;
      const r = await pool.query(
        `SELECT sm.*, s.name AS series_name, s.publisher
         FROM pp_series_metadata sm
         JOIN pp_series s ON s.id = sm.series_id
         WHERE sm.series_id = $1`,
        [seriesId]
      );
      if (r.rows.length === 0) return res.json({ found: false });
      res.json({ found: true, metadata: r.rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/hammer/issue-metadata/:issueId', async (req, res) => {
    try {
      const { issueId } = req.params;
      const r = await pool.query(
        `SELECT im.*, i.issue_number, i.year, s.name AS series_name
         FROM pp_issue_metadata im
         JOIN pp_issues i ON i.id = im.issue_id
         JOIN pp_series s ON s.id = i.work_id
         WHERE im.issue_id = $1`,
        [issueId]
      );
      if (r.rows.length === 0) return res.json({ found: false });
      res.json({ found: true, metadata: r.rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/hammer/issue-metadata/by-artifact/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;
      const r = await pool.query(
        `SELECT im.*, i.issue_number, i.year, s.name AS series_name, s.publisher
         FROM comic_instrument_market_artifacts a
         JOIN pp_issues i ON i.id = a.issue_id
         JOIN pp_series s ON s.id = i.work_id
         LEFT JOIN pp_issue_metadata im ON im.issue_id = i.id
         WHERE a.id = $1`,
        [variantId]
      );
      if (r.rows.length === 0) return res.json({ found: false });
      const row = r.rows[0];
      if (!row.issue_id) return res.json({ found: false, reason: 'not_enriched_yet' });
      res.json({ found: true, metadata: row });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // In-memory narrative cache: variantId → { narrative, cachedAt }
  const seriesNarrativeCache = new Map();
  const NARRATIVE_TTL_MS = 24 * 60 * 60 * 1000;

  app.get('/api/hammer/series-rank-narrative/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;

      const cached = seriesNarrativeCache.get(variantId);
      if (cached && Date.now() - cached.cachedAt < NARRATIVE_TTL_MS) {
        return res.json({ narrative: cached.narrative, fromCache: true });
      }

      // Get current issue + full series rank list
      const [variantRow, siblingsRow] = await Promise.all([
        pool.query(`
          SELECT a.id, i.issue_number, i.year, w.name AS series_name, w.publisher,
                 (SELECT price_cents FROM comic_market_instrument_grade_prices
                  WHERE variant_id = a.id AND grade = '9.8' LIMIT 1) AS price_98
          FROM comic_instrument_market_artifacts a
          JOIN pp_issues i ON i.id = a.issue_id
          JOIN pp_series w ON w.id = i.work_id
          WHERE a.id = $1
        `, [variantId]),
        pool.query(`
          SELECT a.id, i.issue_number,
                 (SELECT price_cents FROM comic_market_instrument_grade_prices
                  WHERE variant_id = a.id AND grade = '9.8' LIMIT 1) AS price_98
          FROM comic_instrument_market_artifacts a
          JOIN pp_issues i ON i.id = a.issue_id
          WHERE i.work_id = (
            SELECT i2.work_id FROM comic_instrument_market_artifacts a2
            JOIN pp_issues i2 ON i2.id = a2.issue_id
            WHERE a2.id = $1
          ) AND a.variant_key IN ('standard','direct','base','regular')
          ORDER BY price_98 DESC NULLS LAST
          LIMIT 20
        `, [variantId]),
      ]);

      if (variantRow.rows.length === 0) return res.json({ narrative: null });

      const v = variantRow.rows[0];
      const siblings = siblingsRow.rows.filter(r => r.price_98 && r.price_98 > 0);
      const rank = siblings.findIndex(r => r.id === variantId);
      const currentPrice = v.price_98 ? (v.price_98 / 100).toFixed(2) : '0.00';
      const top3 = siblings.slice(0, 3)
        .map(r => `#${r.issue_number} ($${(r.price_98 / 100).toFixed(2)})`)
        .join(', ');

      const prompt = `You are a comic book market analyst writing for a financial terminal.
Series: ${v.series_name} (${v.publisher}). Issue #${v.issue_number} (${v.year || 'year unknown'}) ranks #${rank + 1} of ${siblings.length} issues by CGC 9.8 FMV at $${currentPrice}.
Top issues by value: ${top3 || 'unavailable'}.
In exactly 2-3 sentences, explain why this series has this specific value hierarchy. Be concrete about what drives premium prices in this run — first appearances, key story arcs, character introductions, scarcity, or cultural moments. Do not be generic. End with one sentence placing issue #${v.issue_number} in context.`;

      const completion = await openrouter.chat.completions.create({
        model: 'meta-llama/llama-3.3-70b-instruct',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 160,
        temperature: 0.5,
      });

      const narrative = completion.choices[0]?.message?.content?.trim() || null;
      if (narrative) seriesNarrativeCache.set(variantId, { narrative, cachedAt: Date.now() });

      res.json({ narrative, fromCache: false });
    } catch (err) {
      console.error('[SERIES-NARRATIVE] error:', err.message);
      res.json({ narrative: null });
    }
  });

  app.get('/api/hammer/enrichment-status', async (req, res) => {
    try {
      const [st, sd, it, id] = await Promise.all([
        pool.query('SELECT COUNT(*) FROM pp_series'),
        pool.query('SELECT COUNT(*) FROM pp_series_metadata'),
        pool.query(`SELECT COUNT(*) FROM pp_issues WHERE is_priceable = true`),
        pool.query('SELECT COUNT(*) FROM pp_issue_metadata'),
      ]);
      const sTotal = parseInt(st.rows[0].count);
      const sDone  = parseInt(sd.rows[0].count);
      const iTotal = parseInt(it.rows[0].count);
      const iDone  = parseInt(id.rows[0].count);
      res.json({
        series:  { total: sTotal, enriched: sDone, pct: sTotal > 0 ? ((sDone / sTotal) * 100).toFixed(1) : '0' },
        issues:  { total: iTotal, enriched: iDone, pct: iTotal > 0 ? ((iDone / iTotal) * 100).toFixed(1) : '0' },
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  console.log('✅ Hammer ticker routes registered (/api/hammer/equity-ticker, /api/hammer/asset-ticker)');
  console.log('✅ Hammer detail routes registered (/api/hammer/equity-detail/:id, /api/hammer/asset-detail/:symbol)');
  console.log('✅ Hammer global feed registered (/api/hammer/recent-sales)');
  console.log('✅ Census summary registered (/api/census/summary)');
  console.log('✅ SOV–ANCHOR spread registered (/api/market/sov-anchor-spread)');
  console.log('✅ Crawlbase ingestion registered (/api/ingestion/crawlbase/validate, /api/ingestion/crawlbase/heritage-lot)');
  console.log('✅ Metadata enrichment API registered (/api/hammer/series-metadata, /api/hammer/issue-metadata)');
}
