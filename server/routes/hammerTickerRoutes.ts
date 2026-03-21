import express from 'express';
type Express = ReturnType<typeof express>;
import { pool } from '../db.js';
import { resolveProductionAge, resolveOriginEra } from '../../canonical/era_definitions.js';
import { createReadStream, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { generateHammerQueues, advanceTick, getCurrentTick } from '../hammer/queueGenerator.js';
import { generateDerivedInstruments } from '../hammer/instrumentDerivation.js';
import { openrouterService } from '../services/openrouterService.js';

const EQUITY_TIER_DEPTH: Record<string, number> = {
  free: 200,
  pro: 200,
  prime: 200,
  institutional: 200,
};

const ASSET_TIER_DEPTH: Record<string, number> = {
  free: 200,
  pro: 200,
  prime: 200,
  institutional: 200,
};

function deriveEra(year: number | null): string {
  if (year === null) return 'unknown';
  return resolveProductionAge(year);
}

function deriveLineageEra(seriesStartYear: number | null): string {
  if (seriesStartYear === null) return 'unknown';
  return resolveOriginEra(seriesStartYear);
}

function deriveScarcityTier(priceCents: number): string {
  if (priceCents >= 5000000) return 'mythic';
  if (priceCents >= 1000000) return 'legendary';
  if (priceCents >= 500000) return 'epic';
  if (priceCents >= 100000) return 'rare';
  if (priceCents >= 10000) return 'uncommon';
  return 'common';
}

function abbreviateWork(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function parseTier(raw: unknown): string {
  const val = typeof raw === 'string' ? raw.toLowerCase() : 'free';
  if (['free', 'pro', 'prime', 'institutional'].includes(val)) return val;
  return 'free';
}

export function registerHammerTickerRoutes(app: Express) {

  app.get('/api/hammer/tick', async (_req, res) => {
    try {
      const result = await pool.query(
        'SELECT current_tick, last_advanced_at FROM hammer_tick_state WHERE id = 1'
      );
      if (result.rows.length === 0) {
        return res.json({ tickId: 0, lastAdvancedAt: null });
      }
      const row = result.rows[0];
      res.json({ tickId: row.current_tick, lastAdvancedAt: row.last_advanced_at });
    } catch (err) {
      console.error('[HAMMER-ROUTES] Error fetching tick:', err);
      res.status(500).json({ error: 'Failed to fetch tick state' });
    }
  });

  app.get('/api/hammer/equity-ticker', async (req, res) => {
    try {
      const tier = parseTier(req.query.tier);
      const depth = EQUITY_TIER_DEPTH[tier];
      const tickId = await getCurrentTick();

      const queueRes = await pool.query(
        `SELECT queue_id, total_eligible, queue_size
         FROM hammer_market_queues
         WHERE surface_type = 'EQUITY' AND tick_id = $1
         ORDER BY generated_at DESC LIMIT 1`,
        [tickId]
      );

      if (queueRes.rows.length === 0) {
        return res.json({
          surface: 'EQUITY',
          tickId,
          showing: 0,
          totalEligible: 0,
          totalInQueue: 0,
          items: [],
        });
      }

      const queue = queueRes.rows[0];

      const entriesRes = await pool.query(
        `SELECT
           e.entry_id, e.asset_id, e.asset_type, e.display_rank,
           e.diversity_bucket, e.cover_image_url,
           e.pricing_snapshot, e.risk_snapshot, e.liquidity_snapshot,
           v.variant_description, v.product_name AS variant_product_name,
           i.issue_number, i.year,
           w.name AS work_name, w.publisher, w.series_start_year
         FROM hammer_queue_entries e
         LEFT JOIN comic_instrument_market_artifacts v ON v.id = e.asset_id
         LEFT JOIN pp_issues i ON i.id = v.issue_id
         LEFT JOIN pp_series w ON w.id = i.work_id
         WHERE e.queue_id = $1
         ORDER BY e.display_rank ASC`,
        [queue.queue_id]
      );

      const sliced = entriesRes.rows.slice(0, depth);

      const items = sliced.map((r: any) => {
        const pricing = r.pricing_snapshot || {};
        const priceCents = pricing.fmv_cents || 0;
        const workName = r.work_name || '';
        const issueNumber = r.issue_number || '';
        const year = r.year != null ? parseInt(r.year) : null;
        const seriesStartYear = r.series_start_year != null ? parseInt(r.series_start_year) : null;

        return {
          entryId: r.entry_id,
          assetId: r.asset_id,
          assetType: r.asset_type,
          displayRank: r.display_rank,
          diversityBucket: r.diversity_bucket,
          coverImageUrl: r.cover_image_url,
          pricing: r.pricing_snapshot || {},
          risk: r.risk_snapshot || {},
          liquidity: r.liquidity_snapshot || {},
          identity: {
            seriesTitle: workName,
            issueNumber: issueNumber || null,
            title: issueNumber ? `${workName} #${issueNumber}` : workName,
            year,
            publisher: r.publisher || null,
            variant: r.variant_description || null,
            productName: r.variant_product_name || null,
            productionAge: deriveEra(year),
            originEra: deriveLineageEra(seriesStartYear),
            symbol: `STK-${abbreviateWork(workName)}-${issueNumber}`,
            scarcityTier: deriveScarcityTier(priceCents),
            detailUrl: `/asset/equity/${r.asset_id}`,
          },
        };
      });

      res.json({
        surface: 'EQUITY',
        tickId,
        showing: items.length,
        totalEligible: queue.total_eligible,
        totalInQueue: queue.queue_size,
        items,
      });
    } catch (err) {
      console.error('[HAMMER-ROUTES] Error fetching equity ticker:', err);
      res.status(500).json({ error: 'Failed to fetch equity ticker' });
    }
  });

  app.get('/api/hammer/asset-ticker', async (req, res) => {
    try {
      const tier = parseTier(req.query.tier);
      const depthPerSurface = ASSET_TIER_DEPTH[tier];
      const tickId = await getCurrentTick();

      const queuesRes = await pool.query(
        `SELECT queue_id, surface_type, total_eligible, queue_size
         FROM hammer_market_queues
         WHERE tick_id = $1 AND surface_type != 'EQUITY'
         ORDER BY surface_type`,
        [tickId]
      );

      const surfaces: Record<string, any> = {};
      let totalShowing = 0;
      let totalEligible = 0;

      for (const q of queuesRes.rows) {
        const entriesRes = await pool.query(
          `SELECT
             e.entry_id, e.asset_id, e.asset_type, e.display_rank,
             e.diversity_bucket, e.pricing_snapshot,
             di.symbol, di.display_name, di.description, di.parameters, di.value_unit
           FROM hammer_queue_entries e
           LEFT JOIN derived_instruments di ON di.id = e.asset_id
           WHERE e.queue_id = $1
           ORDER BY e.display_rank ASC`,
          [q.queue_id]
        );

        const sliced = depthPerSurface === Infinity
          ? entriesRes.rows
          : entriesRes.rows.slice(0, depthPerSurface);

        const items = sliced.map((r: any) => {
          const symbol = r.symbol || '';
          const surfaceLower = (q.surface_type || '').toLowerCase();
          return {
            entryId: r.entry_id,
            assetId: r.asset_id,
            assetType: q.surface_type,
            displayRank: r.display_rank,
            diversityBucket: r.diversity_bucket,
            symbol,
            displayName: r.display_name || '',
            pricing: r.pricing_snapshot || {},
            parameters: typeof r.parameters === 'string' ? JSON.parse(r.parameters) : (r.parameters || {}),
            detailUrl: `/asset/${surfaceLower}/${symbol || r.asset_id}`,
          };
        });

        surfaces[q.surface_type] = {
          showing: items.length,
          totalInQueue: q.queue_size,
          items,
        };

        totalShowing += items.length;
        totalEligible += q.total_eligible;
      }

      res.json({
        tickId,
        totalShowing,
        totalEligible,
        surfaces,
      });
    } catch (err) {
      console.error('[HAMMER-ROUTES] Error fetching asset ticker:', err);
      res.status(500).json({ error: 'Failed to fetch asset ticker' });
    }
  });

  app.get('/api/hammer/generate', async (_req, res) => {
    try {
      const instrumentCount = await generateDerivedInstruments();
      const result = await generateHammerQueues();
      res.json({
        tickId: result.tickId,
        instrumentsGenerated: instrumentCount,
        surfaces: result.surfaces,
      });
    } catch (err) {
      console.error('[HAMMER-ROUTES] Error generating queues:', err);
      res.status(500).json({ error: 'Failed to generate queues' });
    }
  });

  app.post('/api/hammer/advance-tick', async (_req, res) => {
    try {
      const newTick = await advanceTick();
      const instrumentCount = await generateDerivedInstruments();
      const result = await generateHammerQueues();
      res.json({
        tickId: newTick,
        instrumentsGenerated: instrumentCount,
        surfaces: result.surfaces,
      });
    } catch (err) {
      console.error('[HAMMER-ROUTES] Error advancing tick:', err);
      res.status(500).json({ error: 'Failed to advance tick' });
    }
  });

  app.get('/api/hammer/cultural-intelligence/:variantId', async (req, res) => {
    try {
      const { variantId } = req.params;

      const metaRes = await pool.query(`
        SELECT
          v.id, v.artifact_type, v.variant_key,
          i.issue_number, i.year, i.publication_era,
          w.name AS series_name, w.publisher, w.series_start_year
        FROM comic_instrument_market_artifacts v
        LEFT JOIN pp_issues i ON i.id = v.issue_id
        LEFT JOIN pp_series w ON w.id = i.work_id
        WHERE v.id = $1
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
        WHERE artifact_id = $1 AND grade IN ('RAW', '9.8')
      `, [variantId]);
      const rawPrice = (priceRes.rows.find((r: any) => r.grade === 'RAW')?.price_cents ?? 0);
      const price98 = (priceRes.rows.find((r: any) => r.grade === '9.8')?.price_cents ?? 0);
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

      let aiContent: any = null;
      try {
        aiContent = await openrouterService.generateCulturalArchive({
          series: seriesName, issueNumber, year, publisher, era, creators: [],
        });
      } catch (_e) {
        console.warn('[HAMMER] Cultural AI unavailable, using fallback');
      }

      const makeSlot = (row: any, role: string, captionKey: string, fallback: string) => {
        if (!row) return null;
        const videoId = row.video_id;
        return {
          videoId,
          title: row.title || '',
          channel: row.channel_title || '',
          thumbnailUrl: row.thumbnail_url || `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
          youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
          role,
          aiCaption: aiContent?.[captionKey] || fallback,
        };
      };

      const isFirstIssue = issueNumber === '1';
      const isVariant = meta.artifact_type === 'true_variant';
      const keyIssueScore = isFirstIssue ? 0.82 : isVariant ? 0.65 : 0.45;
      const significanceLabel = keyIssueScore >= 0.80 ? 'Landmark Issue'
        : keyIssueScore >= 0.60 ? 'High Historical Significance'
        : keyIssueScore >= 0.45 ? 'Notable Historical Artifact'
        : 'Collector Artifact';

      const ERA_COLORS: Record<string, string> = {
        golden: '#f59e0b', silver: '#8fadc7', bronze: '#cd7f32',
        copper: '#b87333', modern: '#4ade80', unknown: '#6b7280',
      };
      const eraColor = ERA_COLORS[era] || '#8fadc7';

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
          left: makeSlot(
            leftRes.rows[0] || null,
            'series_context',
            'leftCaption',
            `Series history and overview of ${seriesName}.`
          ),
          center: makeSlot(
            centerRes.rows[0] || null,
            'issue_focal',
            'centerCaption',
            `In-depth analysis of ${seriesName} #${issueNumber} and its collector significance.`
          ),
          right: makeSlot(
            rightRes.rows[0] || null,
            'creator_interview',
            'rightCaption',
            'Creator interview: behind the scenes of this landmark series.'
          ),
        },
        narrative: aiContent ? {
          seriesHistory: aiContent.seriesHistory,
          keyIssues: aiContent.keyIssues,
          storyArcs: aiContent.storyArcs,
          historicalContext: aiContent.historicalContext,
        } : null,
      });
    } catch (err) {
      console.error('[HAMMER] Cultural intelligence error:', err);
      res.status(500).json({ success: false, error: 'Failed to generate cultural intelligence' });
    }
  });

  app.get('/api/reports/cohort-matrix.csv', (_req, res) => {
    const filePath = join(__dirname, '../../canon/reports/origin_age_cohort_matrix.csv');
    if (!existsSync(filePath)) {
      return res.status(404).json({ error: 'Report not yet generated. Run cohortAnalytics.cjs first.' });
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="origin_age_cohort_matrix.csv"');
    createReadStream(filePath).pipe(res);
  });

  app.get('/api/reports/cohort-matrix.json', (_req, res) => {
    const filePath = join(__dirname, '../../canon/reports/origin_age_cohort_matrix.json');
    if (!existsSync(filePath)) {
      return res.status(404).json({ error: 'Report not yet generated. Run cohortAnalytics.cjs first.' });
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="origin_age_cohort_matrix.json"');
    createReadStream(filePath).pipe(res);
  });
}
