import { 
  CanonicalHouse, 
  TIER_MODIFIERS, 
  COMPETENCY_MULTIPLIERS, 
  getAssetCompetency,
  HouseTier
} from '../data/canonicalHouses';
import { CanonicalAssetClass, getAssetClassById } from '../data/canonicalAssetClasses';

export interface HousePressure {
  houseId: string;
  houseName: string;
  houseCode: string;
  tier: HouseTier;
  buyBias: number;
  pressureWeight: number;
  competency: 'primary' | 'secondary' | 'weak' | 'none';
}

export interface PriceStepInput {
  assetClassId: string;
  currentPrice: number;
  baseMove: number;
  activeHouses: HousePressure[];
  disruptorActive: boolean;
}

export interface PriceStepResult {
  newPrice: number;
  priceChange: number;
  priceChangePercent: number;
  effectiveLiquidity: number;
  effectiveVolatility: number;
  dominantHouse: HousePressure | null;
  netPressure: number;
}

export function calculateEffectiveModifiers(
  tier: HouseTier,
  competency: 'primary' | 'secondary' | 'weak' | 'none'
): { liquidity: number; priceImpact: number; volatility: number } {
  const tierMods = TIER_MODIFIERS[tier];
  const compMods = competency !== 'none' 
    ? COMPETENCY_MULTIPLIERS[competency]
    : { liquidity: 1.0, priceImpact: 1.0, volatility: 1.0 };

  return {
    liquidity: tierMods.liquidityDepth * compMods.liquidity,
    priceImpact: tierMods.priceImpact * compMods.priceImpact,
    volatility: tierMods.volatilityDamping * compMods.volatility
  };
}

export function calculatePriceStep(input: PriceStepInput): PriceStepResult {
  const { assetClassId, currentPrice, baseMove, activeHouses, disruptorActive } = input;

  if (activeHouses.length === 0) {
    return {
      newPrice: currentPrice + baseMove,
      priceChange: baseMove,
      priceChangePercent: (baseMove / currentPrice) * 100,
      effectiveLiquidity: 1.0,
      effectiveVolatility: 1.0,
      dominantHouse: null,
      netPressure: 0
    };
  }

  let totalLiquidity = 0;
  let totalPriceImpact = 0;
  let totalVolatility = 0;
  let totalWeight = 0;
  let netBuyPressure = 0;

  let dominantHouse: HousePressure | null = null;
  let maxWeight = 0;

  for (const house of activeHouses) {
    const mods = calculateEffectiveModifiers(house.tier, house.competency);
    const weight = house.pressureWeight;

    totalLiquidity += mods.liquidity * weight;
    totalPriceImpact += mods.priceImpact * weight;
    totalVolatility += mods.volatility * weight;
    totalWeight += weight;
    netBuyPressure += house.buyBias * weight;

    if (weight > maxWeight) {
      maxWeight = weight;
      dominantHouse = house;
    }
  }

  const avgLiquidity = totalWeight > 0 ? totalLiquidity / totalWeight : 1.0;
  const avgPriceImpact = totalWeight > 0 ? totalPriceImpact / totalWeight : 1.0;
  let avgVolatility = totalWeight > 0 ? totalVolatility / totalWeight : 1.0;

  if (disruptorActive && avgVolatility < 1.15) {
    avgVolatility = 1.15;
  }

  const netPressure = totalWeight > 0 ? netBuyPressure / totalWeight : 0;

  const alignmentFactor = netPressure >= 0 ? 
    (baseMove >= 0 ? 1.0 : 0.85) :
    (baseMove < 0 ? 1.0 : 0.85);

  const deltaPrice = baseMove 
    * (1 / avgLiquidity)
    * avgPriceImpact 
    * avgVolatility 
    * alignmentFactor;

  const newPrice = Math.max(0.01, currentPrice + deltaPrice);
  const priceChange = newPrice - currentPrice;
  const priceChangePercent = (priceChange / currentPrice) * 100;

  return {
    newPrice: Math.round(newPrice * 100) / 100,
    priceChange: Math.round(priceChange * 100) / 100,
    priceChangePercent: Math.round(priceChangePercent * 10000) / 10000,
    effectiveLiquidity: Math.round(avgLiquidity * 100) / 100,
    effectiveVolatility: Math.round(avgVolatility * 100) / 100,
    dominantHouse,
    netPressure: Math.round(netPressure * 100) / 100
  };
}

export function generateDeterministicBaseMove(
  assetClassId: string,
  tick: number,
  seed: number = 42
): number {
  const assetClass = getAssetClassById(assetClassId);
  const baseVolatility = assetClass?.typicalVolatility || 0.02;
  
  const pseudoRandom = Math.sin(seed * 12.9898 + tick * 78.233) * 43758.5453;
  const normalized = pseudoRandom - Math.floor(pseudoRandom);
  const direction = normalized > 0.5 ? 1 : -1;
  const magnitude = (normalized - 0.5) * 2;
  
  return direction * magnitude * baseVolatility * 100;
}
