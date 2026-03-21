import { RARITY_WEIGHTS, RARITY_TIERS, getRarityTier, calculateRarityScore } from '../schema';

export interface RarityComponents {
  censusScarcity: number;
  eraWeight: number;
  keyScore: number;
  gradeDistribution: number;
  tradeVelocity: number;
}

export interface RarityResult {
  score: number;
  tier: keyof typeof RARITY_TIERS;
  color: string;
  confidence: 'VERIFIED' | 'ESTIMATED' | 'UNKNOWN';
  components: RarityComponents;
}

const ERA_WEIGHTS: Record<string, number> = {
  'Golden Age': 100,
  'Silver Age': 85,
  'Bronze Age': 70,
  'Copper Age': 55,
  'Independent Age': 45,
  'Modern Age': 30,
  'Post-Modern Age': 15,
};

const KEY_TYPE_SCORES: Record<string, number> = {
  'first_appearance': 100,
  'first_cover': 90,
  'death': 85,
  'origin': 80,
  'first_team': 75,
  'wedding': 60,
  'cameo': 40,
  'variant_cover': 20,
};

export function calculateEraWeight(era: string): number {
  return ERA_WEIGHTS[era] ?? 20;
}

export function calculateKeyScore(narrativeFlags: Record<string, unknown>): number {
  if (!narrativeFlags || Object.keys(narrativeFlags).length === 0) {
    return 0;
  }
  
  let maxScore = 0;
  for (const [key, value] of Object.entries(narrativeFlags)) {
    if (value && KEY_TYPE_SCORES[key]) {
      maxScore = Math.max(maxScore, KEY_TYPE_SCORES[key]);
    }
  }
  
  const flagCount = Object.keys(narrativeFlags).filter(k => narrativeFlags[k]).length;
  const bonusMultiplier = 1 + (Math.min(flagCount - 1, 3) * 0.1);
  
  return Math.min(100, maxScore * bonusMultiplier);
}

export function calculateCensusScarcity(population: number | null): number {
  if (population === null || population === undefined) {
    return 50;
  }
  
  if (population <= 10) return 100;
  if (population <= 50) return 90;
  if (population <= 100) return 80;
  if (population <= 500) return 65;
  if (population <= 1000) return 50;
  if (population <= 5000) return 35;
  if (population <= 10000) return 20;
  return 10;
}

export function calculateGradeDistribution(grade: number, gradePopulations: Record<number, number> | null): number {
  if (!gradePopulations) {
    if (grade >= 9.8) return 90;
    if (grade >= 9.6) return 75;
    if (grade >= 9.4) return 60;
    if (grade >= 9.0) return 45;
    if (grade >= 8.0) return 30;
    return 20;
  }
  
  const totalPop = Object.values(gradePopulations).reduce((a, b) => a + b, 0);
  const gradesPop = gradePopulations[grade] ?? 0;
  
  if (totalPop === 0) return 50;
  
  const percentile = 1 - (gradesPop / totalPop);
  return Math.round(percentile * 100);
}

export function calculateTradeVelocity(trades30d: number | null, avgTrades30d: number = 5): number {
  if (trades30d === null || trades30d === undefined) {
    return 30;
  }
  
  if (trades30d === 0) return 10;
  if (trades30d <= avgTrades30d * 0.5) return 25;
  if (trades30d <= avgTrades30d) return 50;
  if (trades30d <= avgTrades30d * 2) return 70;
  if (trades30d <= avgTrades30d * 5) return 85;
  return 100;
}

export function computeFullRarity(params: {
  era: string;
  narrativeFlags: Record<string, unknown>;
  censusPopulation: number | null;
  grade: number;
  gradePopulations: Record<number, number> | null;
  trades30d: number | null;
  avgTrades30d?: number;
}): RarityResult {
  const components: RarityComponents = {
    censusScarcity: calculateCensusScarcity(params.censusPopulation),
    eraWeight: calculateEraWeight(params.era),
    keyScore: calculateKeyScore(params.narrativeFlags),
    gradeDistribution: calculateGradeDistribution(params.grade, params.gradePopulations),
    tradeVelocity: calculateTradeVelocity(params.trades30d, params.avgTrades30d),
  };
  
  const score = calculateRarityScore(components);
  const tier = getRarityTier(score);
  
  let confidence: RarityResult['confidence'] = 'UNKNOWN';
  if (params.censusPopulation !== null && params.gradePopulations !== null) {
    confidence = 'VERIFIED';
  } else if (params.censusPopulation !== null || params.gradePopulations !== null) {
    confidence = 'ESTIMATED';
  }
  
  return {
    score,
    tier,
    color: RARITY_TIERS[tier].color,
    confidence,
    components,
  };
}

export function computeQuickRarity(params: {
  era: string;
  isKey: boolean;
  grade: number;
}): RarityResult {
  const components: RarityComponents = {
    censusScarcity: 50,
    eraWeight: calculateEraWeight(params.era),
    keyScore: params.isKey ? 80 : 0,
    gradeDistribution: calculateGradeDistribution(params.grade, null),
    tradeVelocity: 30,
  };
  
  const score = calculateRarityScore(components);
  const tier = getRarityTier(score);
  
  return {
    score,
    tier,
    color: RARITY_TIERS[tier].color,
    confidence: 'ESTIMATED',
    components,
  };
}

export { RARITY_TIERS, getRarityTier, getRarityColor } from '../schema';
