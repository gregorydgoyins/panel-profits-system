import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { RankingResult, PoolBRow } from './platinumRankingEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TELEMETRY_OUT = path.resolve(__dirname, '../../reports/platinum_runtime_telemetry.json');

export interface TelemetrySnapshot {
  generated_at:   string;
  alpha_used:     number;
  pool_sizes:     Record<string, number>;
  top_10_overlap: number;
  top_25_overlap: number;
  median_shift:   number;
  inversion_delta: number;
}

function overlapFraction(baseTop: Set<number>, adjTopIds: number[], n: number): number {
  const keep = adjTopIds.filter(id => baseTop.has(id)).length;
  return +(keep / Math.min(n, adjTopIds.length || 1)).toFixed(4);
}

function medianOf(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[Math.floor(n / 2)] : (s[Math.floor(n / 2) - 1] + s[Math.floor(n / 2)]) / 2;
}

const BAND_ORDER: Record<string, number> = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6 };

function countInversions(rows: PoolBRow[], rankField: 'baseline_rank' | 'adjusted_rank'): number {
  let count = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i];
      const b = rows[j];
      const aOrder = BAND_ORDER[a.band_id] ?? 0;
      const bOrder = BAND_ORDER[b.band_id] ?? 0;
      if (aOrder === bOrder) continue;
      const lo  = aOrder < bOrder ? a : b;
      const hi  = aOrder < bOrder ? b : a;
      const loR = lo[rankField];
      const hiR = hi[rankField];
      if (loR < hiR) count++;
    }
  }
  return count;
}

export function computeTelemetry(result: RankingResult): TelemetrySnapshot {
  const poolB = result.poolB;

  // Top-N overlap
  const baseTop10 = new Set(poolB.filter(r => r.baseline_rank <= 10).map(r => r.id));
  const baseTop25 = new Set(poolB.filter(r => r.baseline_rank <= 25).map(r => r.id));
  const adjTop10  = poolB.filter(r => r.adjusted_rank <= 10).map(r => r.id);
  const adjTop25  = poolB.filter(r => r.adjusted_rank <= 25).map(r => r.id);

  const top10Overlap = overlapFraction(baseTop10, adjTop10, 10);
  const top25Overlap = overlapFraction(baseTop25, adjTop25, 25);

  // Median absolute rank shift
  const shifts      = poolB.map(r => Math.abs(r.adjusted_rank - r.baseline_rank));
  const medianShift = +medianOf(shifts).toFixed(2);

  // Inversion delta (only feasible for small Pool B; skip O(n²) if > 2000 rows)
  let inversionDelta = 0;
  if (poolB.length <= 2000) {
    const baseInv = countInversions(poolB, 'baseline_rank');
    const adjInv  = countInversions(poolB, 'adjusted_rank');
    inversionDelta = adjInv - baseInv;
  }

  const snapshot: TelemetrySnapshot = {
    generated_at:    new Date().toISOString(),
    alpha_used:      result.alpha,
    pool_sizes:      result.poolSizes as Record<string, number>,
    top_10_overlap:  top10Overlap,
    top_25_overlap:  top25Overlap,
    median_shift:    medianShift,
    inversion_delta: inversionDelta,
  };

  try {
    fs.mkdirSync(path.dirname(TELEMETRY_OUT), { recursive: true });
    fs.writeFileSync(TELEMETRY_OUT, JSON.stringify(snapshot, null, 2));
  } catch (err) {
    console.error('[platinumTelemetry] Failed to write telemetry file:', (err as Error).message);
  }

  return snapshot;
}
