import { Router, Request, Response } from "express";
import { Pool } from "pg";

const router = Router();

const COMPONENT_METHODS: Record<string, string> = {
  publishing_power: "log_normalization",
  media_power: "log_normalization",
  licensing_power: "log_normalization",
  gaming_power: "min_max",
  international_power: "log_normalization",
  longevity: "rank_percentile",
  rights_clarity: "categorical_scalar",
  scarcity_uniqueness: "rank_percentile",
};

interface RawOutput {
  anchor_id: string;
  anchor_name: string;
  component_key: string;
  raw_payload: any;
  confidence: number;
}

interface ExtractedValue {
  anchorId: string;
  anchorName: string;
  componentKey: string;
  rawValue: number | null;
  confidence: number;
  dataPoints: number[];
}

function extractNumericValue(component: string, payload: any): { value: number | null; dataPoints: number[] } {
  const evidence = payload?.evidence;
  if (!evidence) return { value: null, dataPoints: [] };

  switch (component) {
    case "publishing_power": {
      const estimate = evidence.total_issues_estimate;
      if (typeof estimate === "number") return { value: estimate, dataPoints: [estimate] };
      const runs = evidence.notable_runs?.length || 0;
      const depth = evidence.catalog_depth ? 1 : 0;
      return { value: runs + depth, dataPoints: [runs, depth] };
    }

    case "media_power": {
      const films = evidence.films || [];
      const totalBoxOffice = films.reduce((sum: number, f: any) => sum + (f.box_office_usd || 0), 0);
      const tvSeasons = (evidence.tv_series || []).reduce((sum: number, s: any) => sum + (s.seasons || 1), 0);
      const appearances = evidence.total_media_appearances || films.length;
      return {
        value: totalBoxOffice / 1000000 + tvSeasons * 10 + appearances * 5,
        dataPoints: films.map((f: any) => f.box_office_usd || 0),
      };
    }

    case "licensing_power": {
      const toys = evidence.toy_lines?.length || 0;
      const licensees = evidence.major_licensees?.length || 0;
      const themePark = evidence.theme_park ? 20 : 0;
      const apparel = evidence.apparel_presence ? 10 : 0;
      const collectibles = evidence.collectibles ? 10 : 0;
      return {
        value: toys * 5 + licensees * 10 + themePark + apparel + collectibles,
        dataPoints: [toys, licensees, themePark > 0 ? 1 : 0, apparel > 0 ? 1 : 0],
      };
    }

    case "gaming_power": {
      const games = evidence.video_games?.length || 0;
      const mobile = evidence.mobile_games?.length || 0;
      const tabletop = evidence.tabletop_games?.length || 0;
      const estimate = evidence.game_count_estimate || games + mobile;
      return {
        value: estimate,
        dataPoints: [games, mobile, tabletop],
      };
    }

    case "international_power": {
      const translations = evidence.translations?.length || 0;
      const territories = evidence.territories?.length || 0;
      const intlBoxOffice = evidence.international_box_office || 0;
      const globalReach = evidence.global_reach_score || (translations * 5 + territories * 3);
      return {
        value: globalReach + intlBoxOffice / 1000000,
        dataPoints: [translations, territories],
      };
    }

    case "longevity": {
      const firstAppear = parseInt(evidence.first_appearance) || 0;
      if (!firstAppear) return { value: null, dataPoints: [] };
      const currentYear = new Date().getFullYear();
      const years = currentYear - firstAppear;
      const isActive = evidence.publication_status === "active" ? 1 : 0;
      return {
        value: years + isActive * 10,
        dataPoints: [years, isActive],
      };
    }

    case "rights_clarity": {
      const status = evidence.rights_status || evidence.ownership_status || "";
      const disputes = evidence.disputes || [];
      const clarity = evidence.rights_clarity_score;
      if (typeof clarity === "number") return { value: clarity, dataPoints: [clarity] };
      let score = 0.5;
      if (status.toLowerCase().includes("clear") || status.toLowerCase().includes("single")) score = 1.0;
      if (status.toLowerCase().includes("complex") || status.toLowerCase().includes("shared")) score = 0.6;
      if (disputes.length > 0) score = Math.max(0.2, score - disputes.length * 0.1);
      return { value: score, dataPoints: [score] };
    }

    case "scarcity_uniqueness": {
      const unique = evidence.unique_factors?.length || 0;
      const competitors = evidence.similar_ips?.length || 0;
      const cultural = evidence.cultural_impact ? 20 : 0;
      const defining = evidence.defining_traits?.length || 0;
      return {
        value: unique * 10 + defining * 5 + cultural - competitors * 3,
        dataPoints: [unique, defining, competitors],
      };
    }

    default:
      return { value: null, dataPoints: [] };
  }
}

function logNormalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const logValues = values.map((v) => Math.log1p(Math.max(0, v)));
  const min = Math.min(...logValues);
  const max = Math.max(...logValues);
  if (max === min) return values.map(() => 0.5);
  return logValues.map((v) => (v - min) / (max - min));
}

function minMaxNormalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return values.map(() => 0.5);
  return values.map((v) => (v - min) / (max - min));
}

function rankPercentileNormalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  return values.map((v) => {
    const rank = sorted.indexOf(v) + 1;
    return rank / values.length;
  });
}

function categoricalScalarNormalize(values: number[]): number[] {
  return values.map((v) => Math.max(0, Math.min(1, v)));
}

function calculateVariance(dataPoints: number[]): number {
  if (dataPoints.length < 2) return 0;
  const mean = dataPoints.reduce((a, b) => a + b, 0) / dataPoints.length;
  const squaredDiffs = dataPoints.map((v) => Math.pow(v - mean, 2));
  return squaredDiffs.reduce((a, b) => a + b, 0) / dataPoints.length;
}

function calculateDisagreementScore(
  rawValue: number | null,
  normalizedValue: number,
  confidence: number,
  dataPoints: number[]
): number {
  if (rawValue === null) return 1.0;
  const confidenceFactor = 1 - confidence;
  const varianceFactor = dataPoints.length > 1 ? Math.min(1, calculateVariance(dataPoints) / 1000) : 0;
  const edgeFactor = normalizedValue < 0.1 || normalizedValue > 0.9 ? 0.1 : 0;
  return Math.min(1, confidenceFactor * 0.5 + varianceFactor * 0.4 + edgeFactor * 0.1);
}

export function registerAVENormalizationRoutes(app: any, pool: Pool) {
  router.post("/run", async (req: Request, res: Response) => {
    const adminHeader = req.headers["x-ave-admin-override"];
    if (adminHeader !== "true") {
      return res.status(403).json({ error: "Admin access required", hint: "Set X-AVE-Admin-Override: true" });
    }

    const { dryRun = false } = req.body;

    try {
      const outputsResult = await pool.query(`
        SELECT 
          aao.anchor_id,
          ae.anchor_name,
          aao.component_key,
          aao.raw_payload,
          aao.confidence
        FROM anchor_valuation_ai_outputs aao
        JOIN anchor_entities ae ON ae.id = aao.anchor_id
        ORDER BY aao.component_key, ae.anchor_name
      `);

      const outputs: RawOutput[] = outputsResult.rows;

      const byComponent: Record<string, ExtractedValue[]> = {};
      for (const output of outputs) {
        const { value, dataPoints } = extractNumericValue(output.component_key, output.raw_payload);
        const extracted: ExtractedValue = {
          anchorId: output.anchor_id,
          anchorName: output.anchor_name,
          componentKey: output.component_key,
          rawValue: value,
          confidence: output.confidence,
          dataPoints,
        };
        if (!byComponent[output.component_key]) {
          byComponent[output.component_key] = [];
        }
        byComponent[output.component_key].push(extracted);
      }

      const normalizedResults: any[] = [];

      for (const [componentKey, values] of Object.entries(byComponent)) {
        const method = COMPONENT_METHODS[componentKey];
        const rawValues = values.map((v) => v.rawValue ?? 0);

        let normalized: number[];
        switch (method) {
          case "log_normalization":
            normalized = logNormalize(rawValues);
            break;
          case "min_max":
            normalized = minMaxNormalize(rawValues);
            break;
          case "rank_percentile":
            normalized = rankPercentileNormalize(rawValues);
            break;
          case "categorical_scalar":
            normalized = categoricalScalarNormalize(rawValues);
            break;
          default:
            normalized = rawValues.map(() => 0.5);
        }

        for (let i = 0; i < values.length; i++) {
          const v = values[i];
          const normalizedScore = normalized[i];
          const variance = calculateVariance(v.dataPoints);
          const disagreementScore = calculateDisagreementScore(
            v.rawValue,
            normalizedScore,
            v.confidence,
            v.dataPoints
          );

          normalizedResults.push({
            anchorId: v.anchorId,
            anchorName: v.anchorName,
            componentKey: v.componentKey,
            normalizedScore: Math.round(normalizedScore * 1000) / 1000,
            normalizationMethod: method,
            rawValueUsed: v.rawValue,
            variance: Math.round(variance * 1000) / 1000,
            disagreementScore: Math.round(disagreementScore * 1000) / 1000,
          });
        }
      }

      if (!dryRun) {
        await pool.query("DELETE FROM anchor_valuation_normalized");
        for (const result of normalizedResults) {
          await pool.query(
            `INSERT INTO anchor_valuation_normalized 
             (anchor_id, component_key, normalized_score, normalization_method, raw_value_used, variance, disagreement_score)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              result.anchorId,
              result.componentKey,
              result.normalizedScore,
              result.normalizationMethod,
              result.rawValueUsed,
              result.variance,
              result.disagreementScore,
            ]
          );
        }
      }

      const componentStats = Object.entries(byComponent).map(([key, vals]) => ({
        component: key,
        method: COMPONENT_METHODS[key],
        count: vals.length,
        nullCount: vals.filter((v) => v.rawValue === null).length,
      }));

      const highDisagreement = normalizedResults
        .filter((r) => r.disagreementScore > 0.3)
        .sort((a, b) => b.disagreementScore - a.disagreementScore);

      res.json({
        success: true,
        dryRun,
        totalNormalized: normalizedResults.length,
        componentStats,
        highDisagreementItems: highDisagreement.slice(0, 10),
        message: dryRun
          ? "Dry run complete - no data written"
          : `Normalized ${normalizedResults.length} values across ${Object.keys(byComponent).length} components`,
      });
    } catch (error: any) {
      console.error("[AVE Normalization] Error:", error);
      res.status(500).json({ error: "Normalization failed", details: error.message });
    }
  });

  router.get("/report", async (req: Request, res: Response) => {
    try {
      const byComponent = await pool.query(`
        SELECT 
          component_key,
          normalization_method,
          COUNT(*) as count,
          AVG(normalized_score) as avg_score,
          MIN(normalized_score) as min_score,
          MAX(normalized_score) as max_score,
          AVG(disagreement_score) as avg_disagreement,
          MAX(disagreement_score) as max_disagreement
        FROM anchor_valuation_normalized
        GROUP BY component_key, normalization_method
        ORDER BY avg_disagreement DESC
      `);

      const byAnchor = await pool.query(`
        SELECT 
          ae.anchor_name,
          ae.anchor_type,
          avn.component_key,
          avn.normalized_score,
          avn.disagreement_score,
          avn.raw_value_used
        FROM anchor_valuation_normalized avn
        JOIN anchor_entities ae ON ae.id = avn.anchor_id
        ORDER BY ae.anchor_name, avn.component_key
      `);

      const anchorProfiles: Record<string, any> = {};
      for (const row of byAnchor.rows) {
        if (!anchorProfiles[row.anchor_name]) {
          anchorProfiles[row.anchor_name] = {
            anchorType: row.anchor_type,
            components: {},
          };
        }
        anchorProfiles[row.anchor_name].components[row.component_key] = {
          score: row.normalized_score,
          disagreement: row.disagreement_score,
          raw: row.raw_value_used,
        };
      }

      const strengthsByComponent: Record<string, { strong: string[]; weak: string[] }> = {};
      for (const component of Object.keys(COMPONENT_METHODS)) {
        const scores = byAnchor.rows
          .filter((r) => r.component_key === component)
          .map((r) => ({ name: r.anchor_name, score: r.normalized_score }));
        scores.sort((a, b) => b.score - a.score);
        strengthsByComponent[component] = {
          strong: scores.slice(0, 2).map((s) => `${s.name} (${s.score})`),
          weak: scores.slice(-2).map((s) => `${s.name} (${s.score})`),
        };
      }

      res.json({
        componentAnalysis: byComponent.rows,
        anchorProfiles,
        strengthsByComponent,
        isolationMarker: "PHASE_5_NON_COMPOSITE",
      });
    } catch (error: any) {
      console.error("[AVE Normalization Report] Error:", error);
      res.status(500).json({ error: "Report generation failed", details: error.message });
    }
  });

  app.use("/api/admin/anchors/normalization", router);
  console.log("✅ AVE Normalization System registered (PHASE 5)");
  console.log("   ⚠️  ISOLATION: Component-level only. NO composite, NO ranking, NO tiers.");
}
