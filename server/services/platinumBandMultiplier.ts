import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ALPHA = 0.25;

export interface BandEntry {
  band_id: string;
  grades: number[];
  proposed_multiplier: number | null;
  zone: string;
  collapsed?: boolean;
  anchor?: boolean;
}

const bandModelPath = path.resolve(__dirname, '../../reports/platinum_poolB_band_model_v1.json');

let _bandTable: BandEntry[] = [];

try {
  const raw = JSON.parse(fs.readFileSync(bandModelPath, 'utf8'));
  _bandTable = (raw.band_curve as BandEntry[]).filter(b => b.proposed_multiplier !== null);
} catch (err) {
  console.error('[platinumBandMultiplier] Failed to load band model:', (err as Error).message);
}

export const BAND_TABLE: BandEntry[] = _bandTable;

function snapGrade(grade: number): number {
  return Math.round(grade * 10) / 10;
}

export function getBandMultiplier(gradeNumeric: number): number {
  const g = snapGrade(gradeNumeric);
  if (g < 6.0 || g > 9.2 || g >= 9.4) return 1.0;

  for (const band of BAND_TABLE) {
    if (band.grades.map(snapGrade).includes(g) && band.proposed_multiplier !== null) {
      return band.proposed_multiplier;
    }
  }
  return 1.0;
}

export const ENTRY_BAND_GRADES = [4.0, 4.5, 5.0, 5.5];

export function getBandId(gradeNumeric: number): string {
  const g = snapGrade(gradeNumeric);
  if (g >= 4.0 && g < 6.0) return 'ENTRY';
  for (const band of BAND_TABLE) {
    if (band.grades.map(snapGrade).includes(g)) return band.band_id;
  }
  return '?';
}

export function applyBandMultiplier(baselinePrice: number, gradeNumeric: number): number {
  const mult = getBandMultiplier(gradeNumeric);
  return baselinePrice * (1 + ALPHA * (mult - 1));
}
