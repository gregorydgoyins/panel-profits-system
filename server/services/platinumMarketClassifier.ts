export type PoolId = 'A' | 'B' | 'C' | 'sub_spine';

export type LaneId = 'lane1' | 'lane2' | 'lane2_5' | 'lane3' | 'lane4';

export interface RawAuctionRow {
  id: number;
  grade_numeric: number | null;
  grading_company: string | null;
  realized_price_usd: number;
  series_title?: string | null;
}

export interface PoolAssignment {
  pool: PoolId;
  eligible: boolean;
  lane_id: LaneId | null;
  lane_name: string;
}

export const POOL_DEFINITIONS: Record<PoolId, string> = {
  A:         'grading_company IS NULL',
  B:         'grading_company IS NOT NULL AND grade_numeric >= 4.0 AND grade_numeric <= 9.2',
  C:         'grading_company IS NOT NULL AND grade_numeric >= 9.4',
  sub_spine: 'grading_company IS NOT NULL AND grade_numeric < 4.0',
};

export const LANE_DEFINITIONS = {
  lane2: {
    id: 'lane2',
    name: 'Graded Spine',
    range: '4.0–9.2',
    multiplier_note: 'calibrated 6.0–9.2 (bands A–F); entry=1.0 for 4.0–5.5',
  },
  lane2_5: {
    id: 'lane2_5',
    name: 'Sub-Spine Transitional',
    range: '< 4.0 and NG',
    multiplier_note: 'identity 1.0, no calibration — artifact survival tier',
  },
} as const;

export function classifyRow(row: RawAuctionRow): PoolAssignment {
  const graded = row.grading_company !== null && row.grading_company !== '';
  const grade  = row.grade_numeric;

  if (!graded) {
    return { pool: 'A', eligible: true, lane_id: 'lane4', lane_name: 'Raw Market' };
  }

  if (grade === null) {
    return { pool: 'sub_spine', eligible: false, lane_id: 'lane2_5', lane_name: 'Sub-Spine Transitional' };
  }

  if (grade >= 9.4) {
    return { pool: 'C', eligible: true, lane_id: 'lane3', lane_name: 'Trophy Tier' };
  }

  if (grade >= 4.0 && grade <= 9.2) {
    return { pool: 'B', eligible: true, lane_id: 'lane2', lane_name: 'Graded Spine' };
  }

  return { pool: 'sub_spine', eligible: true, lane_id: 'lane2_5', lane_name: 'Sub-Spine Transitional' };
}
