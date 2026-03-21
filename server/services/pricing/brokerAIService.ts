/**
 * AI BROKER ADVERSARIES SERVICE
 * 
 * 12 archetypes making ~500,000 market agents behave realistically.
 * 
 * ARCHETYPES:
 * 1. Momentum Chaser - Follows trends, buys high/sells higher
 * 2. Value Accumulator - Buys dips, holds long-term
 * 3. Arbitrage Sniper - Exploits price discrepancies
 * 4. Panic Seller - Capitulates during stress
 * 5. Liquidity Provider - Makes markets, earns spread
 * 6. Narrative Believer - Trades on stories/news
 * 7. Quant Hedger - Uses derivatives to hedge positions
 * 8. Distressed Vulture - Buys during crises at steep discounts
 * 9. House Loyalist - Loyal to agency, follows house doctrine
 * 10. Free Agent - Independent, opportunistic trader
 * 11. Event Gambler - Trades around events/releases
 * 12. Risk Officer - Monitors and reduces exposure
 * 
 * DECISION LOOP: observe → classify → decide → execute → learn
 * CRISIS BEHAVIOR: Each archetype has distinct crisis response
 * SCARRING SYSTEM: Past crises affect future behavior
 */

import { AssetClass } from '../ticker/tickerGrammarService';
import { LiquidityDecayEngine, GlobalStressState, PriceConfidenceState } from './liquidityDecayEngine';
import { NewsVolatilityService } from './newsVolatilityService';

export type BrokerArchetype =
  | 'momentum_chaser'
  | 'value_accumulator'
  | 'arbitrage_sniper'
  | 'panic_seller'
  | 'liquidity_provider'
  | 'narrative_believer'
  | 'quant_hedger'
  | 'distressed_vulture'
  | 'house_loyalist'
  | 'free_agent'
  | 'event_gambler'
  | 'risk_officer';

export type DecisionAction = 
  | 'buy_strong'
  | 'buy_moderate'
  | 'hold'
  | 'sell_moderate'
  | 'sell_strong'
  | 'hedge'
  | 'provide_liquidity'
  | 'withdraw_liquidity';

export type CrisisBehavior =
  | 'panic_sell'
  | 'hold_firm'
  | 'aggressive_buy'
  | 'reduce_exposure'
  | 'flee_to_safety'
  | 'opportunistic'
  | 'withdraw_liquidity';

export interface BrokerProfile {
  id: string;
  name: string;
  archetype: BrokerArchetype;
  agencyId: string | null;
  tier: number;
  capital: number;
  riskTolerance: number;
  preferredAssetClasses: AssetClass[];
  scarringLevel: number;
  lastCrisisExposure: Date | null;
  decisionThrottleMs: number;
  lastDecisionAt: Date | null;
}

export interface MarketObservation {
  ticker: string;
  currentPrice: number;
  priceChange24h: number;
  volatility: number;
  confidenceState: PriceConfidenceState;
  newsImpact: number;
  spreadBps: number;
  volume24h: number;
}

export interface BrokerDecision {
  brokerId: string;
  archetype: BrokerArchetype;
  action: DecisionAction;
  ticker: string;
  quantity: number;
  rationale: string;
  confidence: number;
  timestamp: Date;
}

export interface CrisisMemory {
  brokerId: string;
  crisisDate: Date;
  severity: number;
  lossPercent: number;
  scarImpact: number;
}

const ARCHETYPE_CHARACTERISTICS: Record<BrokerArchetype, {
  riskMultiplier: number;
  crisisBehavior: CrisisBehavior;
  preferredStates: PriceConfidenceState[];
  newsInfluence: number;
  description: string;
}> = {
  momentum_chaser: {
    riskMultiplier: 1.4,
    crisisBehavior: 'panic_sell',
    preferredStates: ['LIVE', 'THIN'],
    newsInfluence: 0.8,
    description: 'Follows trends aggressively',
  },
  value_accumulator: {
    riskMultiplier: 0.7,
    crisisBehavior: 'aggressive_buy',
    preferredStates: ['LIVE', 'THIN', 'INDICATIVE'],
    newsInfluence: 0.3,
    description: 'Buys value, holds long-term',
  },
  arbitrage_sniper: {
    riskMultiplier: 1.2,
    crisisBehavior: 'opportunistic',
    preferredStates: ['LIVE'],
    newsInfluence: 0.2,
    description: 'Exploits price inefficiencies',
  },
  panic_seller: {
    riskMultiplier: 0.5,
    crisisBehavior: 'panic_sell',
    preferredStates: ['LIVE', 'THIN'],
    newsInfluence: 1.0,
    description: 'Risk-averse, quick to exit',
  },
  liquidity_provider: {
    riskMultiplier: 0.8,
    crisisBehavior: 'withdraw_liquidity',
    preferredStates: ['LIVE', 'THIN', 'INDICATIVE'],
    newsInfluence: 0.4,
    description: 'Makes markets, earns spread',
  },
  narrative_believer: {
    riskMultiplier: 1.3,
    crisisBehavior: 'hold_firm',
    preferredStates: ['LIVE', 'THIN', 'INDICATIVE', 'STALE'],
    newsInfluence: 1.0,
    description: 'Trades on stories and themes',
  },
  quant_hedger: {
    riskMultiplier: 0.9,
    crisisBehavior: 'reduce_exposure',
    preferredStates: ['LIVE', 'THIN'],
    newsInfluence: 0.5,
    description: 'Uses derivatives to hedge',
  },
  distressed_vulture: {
    riskMultiplier: 1.5,
    crisisBehavior: 'aggressive_buy',
    preferredStates: ['STALE', 'INDICATIVE'],
    newsInfluence: 0.6,
    description: 'Buys distressed assets cheap',
  },
  house_loyalist: {
    riskMultiplier: 0.7,
    crisisBehavior: 'hold_firm',
    preferredStates: ['LIVE', 'THIN', 'INDICATIVE'],
    newsInfluence: 0.4,
    description: 'Follows agency doctrine',
  },
  free_agent: {
    riskMultiplier: 1.1,
    crisisBehavior: 'opportunistic',
    preferredStates: ['LIVE', 'THIN'],
    newsInfluence: 0.6,
    description: 'Independent, adaptable trader',
  },
  event_gambler: {
    riskMultiplier: 1.6,
    crisisBehavior: 'hold_firm',
    preferredStates: ['LIVE', 'THIN'],
    newsInfluence: 0.9,
    description: 'Bets on events and releases',
  },
  risk_officer: {
    riskMultiplier: 0.4,
    crisisBehavior: 'flee_to_safety',
    preferredStates: ['LIVE'],
    newsInfluence: 0.7,
    description: 'Minimizes risk exposure',
  },
};

const CRISIS_BEHAVIOR_ACTIONS: Record<CrisisBehavior, DecisionAction> = {
  panic_sell: 'sell_strong',
  hold_firm: 'hold',
  aggressive_buy: 'buy_strong',
  reduce_exposure: 'sell_moderate',
  flee_to_safety: 'sell_strong',
  opportunistic: 'hold',
  withdraw_liquidity: 'withdraw_liquidity',
};

const SCARRING_DECAY_DAYS = 90;
const MAX_SCARRING = 0.8;

const brokerRegistry: Map<string, BrokerProfile> = new Map();
const crisisMemories: Map<string, CrisisMemory[]> = new Map();
const decisionHistory: Map<string, BrokerDecision[]> = new Map();

function generateBrokerId(): string {
  return `BRK-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function getArchetypeCharacteristics(archetype: BrokerArchetype) {
  return ARCHETYPE_CHARACTERISTICS[archetype];
}

export function getAllArchetypes(): BrokerArchetype[] {
  return Object.keys(ARCHETYPE_CHARACTERISTICS) as BrokerArchetype[];
}

export function createBroker(params: {
  name: string;
  archetype: BrokerArchetype;
  agencyId?: string | null;
  tier?: number;
  capital?: number;
  riskTolerance?: number;
  preferredAssetClasses?: AssetClass[];
}): BrokerProfile {
  const characteristics = ARCHETYPE_CHARACTERISTICS[params.archetype];
  
  const broker: BrokerProfile = {
    id: generateBrokerId(),
    name: params.name,
    archetype: params.archetype,
    agencyId: params.agencyId || null,
    tier: params.tier || 1,
    capital: params.capital || 100000,
    riskTolerance: params.riskTolerance ?? characteristics.riskMultiplier,
    preferredAssetClasses: params.preferredAssetClasses || [AssetClass.EQ],
    scarringLevel: 0,
    lastCrisisExposure: null,
    decisionThrottleMs: 1000,
    lastDecisionAt: null,
  };
  
  brokerRegistry.set(broker.id, broker);
  return broker;
}

export function getBroker(id: string): BrokerProfile | null {
  return brokerRegistry.get(id) || null;
}

export function updateBrokerCapital(brokerId: string, delta: number): boolean {
  const broker = brokerRegistry.get(brokerId);
  if (!broker) return false;
  
  broker.capital = Math.max(0, broker.capital + delta);
  return true;
}

export function calculateScarringFactor(broker: BrokerProfile, now: Date = new Date()): number {
  if (!broker.lastCrisisExposure) return 0;
  
  const daysSinceCrisis = (now.getTime() - broker.lastCrisisExposure.getTime()) / (1000 * 60 * 60 * 24);
  const decay = Math.exp(-daysSinceCrisis / SCARRING_DECAY_DAYS);
  
  return Math.min(broker.scarringLevel * decay, MAX_SCARRING);
}

export function applyCrisisScarring(
  brokerId: string,
  severity: number,
  lossPercent: number
): void {
  const broker = brokerRegistry.get(brokerId);
  if (!broker) return;
  
  const scarImpact = severity * lossPercent * 0.5;
  broker.scarringLevel = Math.min(broker.scarringLevel + scarImpact, MAX_SCARRING);
  broker.lastCrisisExposure = new Date();
  
  const memory: CrisisMemory = {
    brokerId,
    crisisDate: new Date(),
    severity,
    lossPercent,
    scarImpact,
  };
  
  const memories = crisisMemories.get(brokerId) || [];
  memories.push(memory);
  crisisMemories.set(brokerId, memories);
}

export function getCrisisMemories(brokerId: string): CrisisMemory[] {
  return crisisMemories.get(brokerId) || [];
}

export function observeMarket(ticker: string): MarketObservation {
  const assetLiquidity = LiquidityDecayEngine.getAssetLiquidity(ticker);
  const state = assetLiquidity?.state || 'INDICATIVE';
  const volatility = NewsVolatilityService.getCurrentVolatility(ticker);
  
  return {
    ticker,
    currentPrice: 100.00,
    priceChange24h: 0,
    volatility,
    confidenceState: state,
    newsImpact: volatility,
    spreadBps: state === 'LIVE' ? 10 : state === 'THIN' ? 50 : 100,
    volume24h: 1000,
  };
}

export function classifyMarketCondition(obs: MarketObservation): GlobalStressState {
  if (obs.volatility > 0.4 && obs.confidenceState !== 'LIVE') {
    return 'SYSTEMIC_EVENT';
  }
  if (obs.volatility > 0.25) {
    return 'LIQUIDITY_STRESS';
  }
  if (obs.volatility > 0.1) {
    return 'VOLATILITY_SHOCK';
  }
  return 'NORMAL';
}

export function decideAction(
  broker: BrokerProfile,
  observation: MarketObservation
): BrokerDecision {
  const characteristics = ARCHETYPE_CHARACTERISTICS[broker.archetype];
  const stressScenario = classifyMarketCondition(observation);
  const scarring = calculateScarringFactor(broker);
  
  let action: DecisionAction;
  let rationale: string;
  let confidence: number;
  
  if (stressScenario !== 'NORMAL') {
    const crisisBehavior = characteristics.crisisBehavior;
    action = CRISIS_BEHAVIOR_ACTIONS[crisisBehavior];
    
    if (scarring > 0.3 && action !== 'sell_strong') {
      action = 'sell_moderate';
      rationale = `Scarring from past crisis (${(scarring * 100).toFixed(0)}%) triggers caution`;
    } else {
      rationale = `${crisisBehavior} behavior in ${stressScenario} conditions`;
    }
    confidence = 0.7 - scarring * 0.3;
  } else {
    const newsWeight = observation.newsImpact * characteristics.newsInfluence;
    const priceSignal = observation.priceChange24h;
    
    if (broker.archetype === 'momentum_chaser') {
      if (priceSignal > 0.02) {
        action = 'buy_strong';
        rationale = 'Following positive momentum';
      } else if (priceSignal < -0.02) {
        action = 'sell_strong';
        rationale = 'Following negative momentum';
      } else {
        action = 'hold';
        rationale = 'Waiting for clearer trend';
      }
    } else if (broker.archetype === 'value_accumulator') {
      if (priceSignal < -0.05) {
        action = 'buy_strong';
        rationale = 'Buying the dip';
      } else if (priceSignal < -0.02) {
        action = 'buy_moderate';
        rationale = 'Accumulating on weakness';
      } else {
        action = 'hold';
        rationale = 'Holding for value';
      }
    } else if (broker.archetype === 'liquidity_provider') {
      if (observation.spreadBps > 30) {
        action = 'provide_liquidity';
        rationale = 'Wide spread opportunity';
      } else {
        action = 'hold';
        rationale = 'Spreads too tight';
      }
    } else if (broker.archetype === 'distressed_vulture') {
      if (observation.confidenceState === 'STALE' || observation.confidenceState === 'INDICATIVE') {
        action = 'buy_strong';
        rationale = 'Distressed asset opportunity';
      } else {
        action = 'hold';
        rationale = 'Waiting for distress';
      }
    } else if (broker.archetype === 'narrative_believer') {
      if (newsWeight > 0.2) {
        action = observation.priceChange24h >= 0 ? 'buy_moderate' : 'sell_moderate';
        rationale = 'Trading the narrative';
      } else {
        action = 'hold';
        rationale = 'No compelling story';
      }
    } else if (broker.archetype === 'quant_hedger') {
      if (observation.volatility > 0.08) {
        action = 'hedge';
        rationale = 'Volatility requires hedging';
      } else {
        action = 'hold';
        rationale = 'Volatility acceptable';
      }
    } else if (broker.archetype === 'risk_officer') {
      if (observation.confidenceState !== 'LIVE') {
        action = 'sell_moderate';
        rationale = 'Reducing non-LIVE exposure';
      } else {
        action = 'hold';
        rationale = 'Position within risk limits';
      }
    } else if (broker.archetype === 'event_gambler') {
      if (newsWeight > 0.15) {
        action = 'buy_strong';
        rationale = 'Event-driven opportunity';
      } else {
        action = 'hold';
        rationale = 'No event catalyst';
      }
    } else {
      action = 'hold';
      rationale = 'Standard archetype behavior';
    }
    
    confidence = 0.6 + Math.random() * 0.3;
  }
  
  const riskAdjustedQty = Math.floor(
    (broker.capital * 0.01) * broker.riskTolerance * (1 - scarring)
  );
  
  const decision: BrokerDecision = {
    brokerId: broker.id,
    archetype: broker.archetype,
    action,
    ticker: observation.ticker,
    quantity: Math.max(1, riskAdjustedQty),
    rationale,
    confidence,
    timestamp: new Date(),
  };
  
  const history = decisionHistory.get(broker.id) || [];
  history.push(decision);
  if (history.length > 100) history.shift();
  decisionHistory.set(broker.id, history);
  
  broker.lastDecisionAt = new Date();
  
  return decision;
}

export function getCrisisBehavior(archetype: BrokerArchetype): CrisisBehavior {
  return ARCHETYPE_CHARACTERISTICS[archetype].crisisBehavior;
}

export function getRiskMultiplier(archetype: BrokerArchetype): number {
  return ARCHETYPE_CHARACTERISTICS[archetype].riskMultiplier;
}

export function getNewsInfluence(archetype: BrokerArchetype): number {
  return ARCHETYPE_CHARACTERISTICS[archetype].newsInfluence;
}

export function getDecisionHistory(brokerId: string, limit: number = 10): BrokerDecision[] {
  const history = decisionHistory.get(brokerId) || [];
  return history.slice(-limit);
}

export function getBrokersByArchetype(archetype: BrokerArchetype): BrokerProfile[] {
  const result: BrokerProfile[] = [];
  for (const broker of brokerRegistry.values()) {
    if (broker.archetype === archetype) {
      result.push(broker);
    }
  }
  return result;
}

export function getBrokersByAgency(agencyId: string): BrokerProfile[] {
  const result: BrokerProfile[] = [];
  for (const broker of brokerRegistry.values()) {
    if (broker.agencyId === agencyId) {
      result.push(broker);
    }
  }
  return result;
}

export function getMarketPopulationStats(): {
  totalBrokers: number;
  byArchetype: Record<BrokerArchetype, number>;
  avgCapital: number;
  avgScarring: number;
} {
  const byArchetype: Record<BrokerArchetype, number> = {} as any;
  for (const arch of getAllArchetypes()) {
    byArchetype[arch] = 0;
  }
  
  let totalCapital = 0;
  let totalScarring = 0;
  
  for (const broker of brokerRegistry.values()) {
    byArchetype[broker.archetype]++;
    totalCapital += broker.capital;
    totalScarring += broker.scarringLevel;
  }
  
  const count = brokerRegistry.size || 1;
  
  return {
    totalBrokers: brokerRegistry.size,
    byArchetype,
    avgCapital: totalCapital / count,
    avgScarring: totalScarring / count,
  };
}

export function simulatePopulationDistribution(targetSize: number): void {
  const distribution: Record<BrokerArchetype, number> = {
    momentum_chaser: 0.15,
    value_accumulator: 0.12,
    arbitrage_sniper: 0.03,
    panic_seller: 0.10,
    liquidity_provider: 0.05,
    narrative_believer: 0.18,
    quant_hedger: 0.04,
    distressed_vulture: 0.02,
    house_loyalist: 0.15,
    free_agent: 0.08,
    event_gambler: 0.05,
    risk_officer: 0.03,
  };
  
  for (const [archetype, pct] of Object.entries(distribution)) {
    const count = Math.floor(targetSize * pct);
    for (let i = 0; i < count; i++) {
      createBroker({
        name: `${archetype}_${i + 1}`,
        archetype: archetype as BrokerArchetype,
        capital: 50000 + Math.random() * 450000,
      });
    }
  }
}

export function resetEngine(): void {
  brokerRegistry.clear();
  crisisMemories.clear();
  decisionHistory.clear();
}

export const BrokerAIService = {
  getArchetypeCharacteristics,
  getAllArchetypes,
  createBroker,
  getBroker,
  updateBrokerCapital,
  calculateScarringFactor,
  applyCrisisScarring,
  getCrisisMemories,
  observeMarket,
  classifyMarketCondition,
  decideAction,
  getCrisisBehavior,
  getRiskMultiplier,
  getNewsInfluence,
  getDecisionHistory,
  getBrokersByArchetype,
  getBrokersByAgency,
  getMarketPopulationStats,
  simulatePopulationDistribution,
  resetEngine,
  ARCHETYPE_CHARACTERISTICS,
  CRISIS_BEHAVIOR_ACTIONS,
};

export default BrokerAIService;
