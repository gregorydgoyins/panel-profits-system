/**
 * GRADE MECHANICS MODULE (CANONICAL - LOCKED)
 * 
 * Liquidity = how often it trades at size without distortion
 * Volatility = how violently price reacts to pressure
 * 
 * These are SEPARATE AXES and must never be conflated.
 * 
 * Applied at trade execution time ONLY via TradeImpact modifiers.
 * No background drift. No periodic recalculation.
 */

export type GradingCompany = 'CGC' | 'CBCS' | 'PGX' | 'RAW';

export type CertifiedGrade = 
  | 10.0 | 9.9 | 9.8 | 9.6 | 9.4 | 9.2 | 9.0 
  | 8.5 | 8.0 | 7.5 | 7.0 | 6.5 | 6.0 
  | 5.5 | 5.0 | 4.5 | 4.0 | 3.5 | 3.0 
  | 2.5 | 2.0 | 1.5 | 1.0 | 0.5;

export type RawCondition = 'NM' | 'VF' | 'FN' | 'VG' | 'G' | 'FR' | 'PR';

export interface GradeInfo {
  company: GradingCompany;
  grade?: number;
  rawCondition?: RawCondition;
}

export const CERTIFIED_LIQUIDITY_WEIGHTS: Record<number, number> = {
  10.0: 0.85,
  9.9: 0.90,
  9.8: 1.00,
  9.6: 0.90,
  9.4: 0.80,
  9.2: 0.70,
  9.0: 0.60,
  8.5: 0.50,
  8.0: 0.45,
  7.5: 0.40,
  7.0: 0.30,
  6.5: 0.28,
  6.0: 0.25,
  5.5: 0.22,
  5.0: 0.20,
  4.5: 0.18,
  4.0: 0.16,
  3.5: 0.14,
  3.0: 0.12,
  2.5: 0.10,
  2.0: 0.08,
  1.5: 0.06,
  1.0: 0.05,
  0.5: 0.03,
};

export const RAW_LIQUIDITY_WEIGHTS: Record<RawCondition, number> = {
  NM: 0.65,
  VF: 0.50,
  FN: 0.35,
  VG: 0.20,
  G: 0.15,
  FR: 0.10,
  PR: 0.05,
};

export const PGX_LIQUIDITY_DISCOUNT = 0.45;

export const CERTIFIED_VOLATILITY_MULTIPLIERS: Record<number, number> = {
  10.0: 0.55,
  9.9: 0.58,
  9.8: 0.60,
  9.6: 0.70,
  9.4: 0.80,
  9.2: 0.90,
  9.0: 1.00,
  8.5: 1.10,
  8.0: 1.25,
  7.5: 1.30,
  7.0: 1.35,
  6.5: 1.38,
  6.0: 1.40,
  5.5: 1.42,
  5.0: 1.45,
  4.5: 1.48,
  4.0: 1.50,
  3.5: 1.52,
  3.0: 1.55,
  2.5: 1.58,
  2.0: 1.60,
  1.5: 1.62,
  1.0: 1.65,
  0.5: 1.70,
};

export const RAW_VOLATILITY_MULTIPLIERS: Record<RawCondition, number> = {
  NM: 1.15,
  VF: 1.25,
  FN: 1.40,
  VG: 1.60,
  G: 1.75,
  FR: 1.90,
  PR: 2.00,
};

export function getLiquidityWeight(gradeInfo: GradeInfo): number {
  const { company, grade, rawCondition } = gradeInfo;
  
  if (company === 'RAW') {
    return RAW_LIQUIDITY_WEIGHTS[rawCondition || 'VG'];
  }
  
  if (company === 'PGX') {
    return PGX_LIQUIDITY_DISCOUNT;
  }
  
  if (grade !== undefined) {
    const roundedGrade = Math.round(grade * 10) / 10;
    return CERTIFIED_LIQUIDITY_WEIGHTS[roundedGrade] ?? 0.30;
  }
  
  return 0.50;
}

export function getVolatilityMultiplier(gradeInfo: GradeInfo): number {
  const { company, grade, rawCondition } = gradeInfo;
  
  if (company === 'RAW') {
    return RAW_VOLATILITY_MULTIPLIERS[rawCondition || 'VG'];
  }
  
  if (grade !== undefined) {
    const roundedGrade = Math.round(grade * 10) / 10;
    return CERTIFIED_VOLATILITY_MULTIPLIERS[roundedGrade] ?? 1.25;
  }
  
  return 1.25;
}

export interface GradeModifiers {
  liquidityWeight: number;
  volatilityMultiplier: number;
  company: GradingCompany;
  grade?: number;
  rawCondition?: RawCondition;
}

export function getGradeModifiers(gradeInfo: GradeInfo): GradeModifiers {
  return {
    liquidityWeight: getLiquidityWeight(gradeInfo),
    volatilityMultiplier: getVolatilityMultiplier(gradeInfo),
    company: gradeInfo.company,
    grade: gradeInfo.grade,
    rawCondition: gradeInfo.rawCondition,
  };
}

export interface VariantWithGrade {
  symbol: string;
  wav: number;
  gradeInfo: GradeInfo;
  isReferencePrice?: boolean;
}

export function calculateLiquidityWeightedMedian(variants: VariantWithGrade[]): number {
  if (variants.length === 0) return 0;
  if (variants.length === 1) return variants[0].wav;
  
  const weightedVariants = variants.map(v => ({
    wav: v.wav,
    weight: getLiquidityWeight(v.gradeInfo) * (v.isReferencePrice ? 1.5 : 1.0),
  }));
  
  weightedVariants.sort((a, b) => a.wav - b.wav);
  
  const totalWeight = weightedVariants.reduce((sum, v) => sum + v.weight, 0);
  const halfWeight = totalWeight / 2;
  
  let cumulativeWeight = 0;
  for (const variant of weightedVariants) {
    cumulativeWeight += variant.weight;
    if (cumulativeWeight >= halfWeight) {
      return variant.wav;
    }
  }
  
  return weightedVariants[Math.floor(weightedVariants.length / 2)].wav;
}

export function gradeToString(gradeInfo: GradeInfo): string {
  if (gradeInfo.company === 'RAW') {
    return `Raw ${gradeInfo.rawCondition || 'VG'}`;
  }
  return `${gradeInfo.company} ${gradeInfo.grade?.toFixed(1) || '?'}`;
}

export function parseGradeString(gradeStr: string): GradeInfo {
  const normalized = gradeStr.toUpperCase().trim();
  
  if (normalized.startsWith('RAW')) {
    const condition = normalized.replace('RAW', '').trim() as RawCondition;
    return { company: 'RAW', rawCondition: condition || 'VG' };
  }
  
  const cgcMatch = normalized.match(/CGC\s*(\d+\.?\d*)/);
  if (cgcMatch) {
    return { company: 'CGC', grade: parseFloat(cgcMatch[1]) };
  }
  
  const cbcsMatch = normalized.match(/CBCS\s*(\d+\.?\d*)/);
  if (cbcsMatch) {
    return { company: 'CBCS', grade: parseFloat(cbcsMatch[1]) };
  }
  
  const pgxMatch = normalized.match(/PGX\s*(\d+\.?\d*)/);
  if (pgxMatch) {
    return { company: 'PGX', grade: parseFloat(pgxMatch[1]) };
  }
  
  const gradeOnlyMatch = normalized.match(/^(\d+\.?\d*)$/);
  if (gradeOnlyMatch) {
    return { company: 'CGC', grade: parseFloat(gradeOnlyMatch[1]) };
  }
  
  return { company: 'RAW', rawCondition: 'VG' };
}

export const GRADE_BEHAVIOR_PROFILES = {
  'blue-chip': {
    description: 'High-grade slabs behave like bonds - stable, thin movement',
    gradeRange: [9.4, 10.0],
    behaviorPattern: 'low volatility, high liquidity, price-setting power',
  },
  'tradeable': {
    description: 'Mid-grade books feel tradeable - price elastic',
    gradeRange: [7.0, 9.2],
    behaviorPattern: 'moderate volatility, moderate liquidity, responsive to pressure',
  },
  'penny-stock': {
    description: 'Low-grade and raw copies act like penny stocks - whippy, reactive',
    gradeRange: [0.5, 6.5],
    behaviorPattern: 'high volatility, low liquidity, large swings',
  },
} as const;

export function getGradeBehaviorProfile(gradeInfo: GradeInfo): keyof typeof GRADE_BEHAVIOR_PROFILES {
  const lw = getLiquidityWeight(gradeInfo);
  const vm = getVolatilityMultiplier(gradeInfo);
  
  if (lw >= 0.70 && vm <= 0.80) return 'blue-chip';
  if (lw >= 0.30 && vm <= 1.25) return 'tradeable';
  return 'penny-stock';
}
