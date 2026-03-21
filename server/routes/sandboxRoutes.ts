/**
 * SANDBOX ROUTES — LINEAGE GRAVITY COMPARE
 *
 * Isolated sandbox endpoint for observing lineage modifier effects.
 * Does NOT affect live routes or enable the global flag.
 * The modifier is applied locally inside this route ONLY.
 *
 * GET /sandbox/lineage-test?id=<variant_id>
 */

import { Router, Request, Response } from 'express';
import { Pool } from 'pg';
import { resolveProductionAge } from '../../canonical/era_definitions.js';
import { LINEAGE_MODIFIERS, LINEAGE_ELIGIBLE_AGES } from '../../canonical/lineage_modifiers.js';

const router = Router();

const ERA_FLOAT_WEIGHTS: Record<string, number> = {
  golden:      1.40,
  silver:      1.25,
  bronze:      1.15,
  copper:      1.08,
  modern:      1.00,
  post_modern: 1.00,
  postmodern:  1.00,
  indie:       0.95,
  platinum:    1.40,
  atomic:      1.30,
  independent: 1.00,
};

function forceLineageModifier(productionAge: string, originEra: string | null): number {
  if (!originEra) return 1.0;
  if (!LINEAGE_ELIGIBLE_AGES.has(productionAge as any)) return 1.0;
  return (LINEAGE_MODIFIERS as any)[productionAge]?.[originEra] ?? 1.0;
}

router.get('/lineage-test', async (req: Request, res: Response) => {
  const id = req.query.id as string;

  if (!id) {
    return res.status(400).json({
      error: 'Missing required query param: id (variant_id)',
      usage: '/sandbox/lineage-test?id=<variant_id>',
    });
  }

  const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
  const client = await pool.connect();

  try {
    const { rows } = await client.query<{
      variant_id: string;
      issue_year: number | null;
      issue_number: string | null;
      series_title: string | null;
      origin_era: string | null;
      base_fmv: number | null;
      grade_count: number;
    }>(`
      SELECT
        v.id                                                   AS variant_id,
        i.year                                                 AS issue_year,
        i.issue_number,
        w.name AS series_title,
        w.origin_era,
        ROUND(
          ((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY gp.price_cents)) / 100.0)::numeric,
          2
        )                                                      AS base_fmv,
        COUNT(gp.id)                                           AS grade_count
      FROM comic_instrument_market_artifacts v
      JOIN pp_issues   i  ON i.id  = v.issue_id
      JOIN pp_series    w  ON w.id  = i.work_id
      LEFT JOIN comic_market_instrument_grade_prices gp
                        ON gp.artifact_id = v.id AND gp.price_cents > 0
      WHERE v.id = $1
      GROUP BY v.id, i.year, i.issue_number, w.name, w.origin_era
    `, [id]);

    if (!rows.length) {
      return res.status(404).json({ error: `No variant found for id=${id}` });
    }

    const row = rows[0];
    const productionAge = row.issue_year ? resolveProductionAge(row.issue_year) : null;
    const baseFMV       = row.base_fmv ? Number(row.base_fmv) : null;

    if (!baseFMV || baseFMV <= 0) {
      return res.status(200).json({
        variant_id:      row.variant_id,
        series_title:    row.series_title,
        issue_number:    row.issue_number,
        issue_year:      row.issue_year,
        production_age:  productionAge,
        origin_era:      row.origin_era,
        grade_count:     Number(row.grade_count),
        status:          'awaiting_market_data',
        note:            'No grade prices found — cannot compute comparison',
      });
    }

    const floatWeight          = ERA_FLOAT_WEIGHTS[productionAge ?? ''] ?? 1.0;
    const baseProductionPrice  = Math.round(baseFMV * floatWeight * 100) / 100;
    const lineageModifier      = forceLineageModifier(productionAge ?? '', row.origin_era);
    const adjustedPrice        = Math.round(baseProductionPrice * lineageModifier * 100) / 100;
    const deltaPercent         = lineageModifier !== 1.0
      ? Math.round(((lineageModifier - 1) * 100) * 100) / 100
      : 0;

    const isEligible = productionAge ? LINEAGE_ELIGIBLE_AGES.has(productionAge as any) : false;

    return res.json({
      variant_id:            row.variant_id,
      series_title:          row.series_title,
      issue_number:          row.issue_number,
      issue_year:            row.issue_year,
      production_age:        productionAge,
      origin_era:            row.origin_era,
      grade_count:           Number(row.grade_count),
      eligibility: {
        production_age_eligible: isEligible,
        origin_era_known:        !!row.origin_era,
      },
      base_fmv:              baseFMV,
      float_weight:          floatWeight,
      base_production_price: baseProductionPrice,
      lineage_modifier:      lineageModifier,
      adjusted_price:        adjustedPrice,
      delta_percent:         deltaPercent,
      note:                  'SANDBOX ONLY — global flag remains false. Modifier forced locally.',
    });

  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  } finally {
    client.release();
    await pool.end();
  }
});

export default router;
