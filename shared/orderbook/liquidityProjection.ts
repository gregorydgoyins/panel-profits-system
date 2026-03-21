import type { LiquidityState, StateReason, LiquidityStateRecord } from './liquidityState';
import { canTransition, STATE_DECAY_MS, isRecoveryTransition, getTransitionDelay } from './liquidityState';
import type { AIDesksPacket, SpreadComponents } from './aiDeskPacket';
import { calculateSpread } from './aiDeskPacket';
import type { TellProfile } from './playerTellProfile';
import { calculateSpreadPenalty } from './playerTellProfile';

export interface AssetLiquidityContext {
  asset_id: string;
  asset_class: string;
  base_price: number;
  volatility: number;
  price_confidence: 'live' | 'indicative' | 'stale' | 'closed';
  news_active: boolean;
  regulatory_flag: boolean;
}

export interface DeskWillingness {
  desk_id: string;
  base_willingness: number;
  risk_tolerance: number;
  inventory_pressure: number;
}

const ASSET_CLASS_SPREADS: Record<string, SpreadComponents> = {
  equity_bluechip: { liquidity_risk: 0.002, volatility_risk: 0.001, information_asymmetry: 0.001, inventory_risk: 0.001 },
  equity_raw: { liquidity_risk: 0.010, volatility_risk: 0.005, information_asymmetry: 0.008, inventory_risk: 0.007 },
  derivative: { liquidity_risk: 0.015, volatility_risk: 0.020, information_asymmetry: 0.025, inventory_risk: 0.015 },
  etf: { liquidity_risk: 0.003, volatility_risk: 0.002, information_asymmetry: 0.002, inventory_risk: 0.002 },
  bond: { liquidity_risk: 0.001, volatility_risk: 0.001, information_asymmetry: 0.001, inventory_risk: 0.001 },
  option: { liquidity_risk: 0.020, volatility_risk: 0.030, information_asymmetry: 0.020, inventory_risk: 0.020 },
  reit: { liquidity_risk: 0.008, volatility_risk: 0.006, information_asymmetry: 0.005, inventory_risk: 0.006 },
  swap: { liquidity_risk: 0.012, volatility_risk: 0.015, information_asymmetry: 0.018, inventory_risk: 0.010 },
  structured: { liquidity_risk: 0.025, volatility_risk: 0.020, information_asymmetry: 0.030, inventory_risk: 0.015 },
  commodity: { liquidity_risk: 0.006, volatility_risk: 0.012, information_asymmetry: 0.004, inventory_risk: 0.008 },
  currency_fx: { liquidity_risk: 0.001, volatility_risk: 0.003, information_asymmetry: 0.002, inventory_risk: 0.001 },
  crypto_ultra: { liquidity_risk: 0.030, volatility_risk: 0.050, information_asymmetry: 0.040, inventory_risk: 0.025 },
  nft_illiquid: { liquidity_risk: 0.080, volatility_risk: 0.060, information_asymmetry: 0.100, inventory_risk: 0.050 },
  pe_illiquid: { liquidity_risk: 0.050, volatility_risk: 0.020, information_asymmetry: 0.040, inventory_risk: 0.030 },
  hedge_fund: { liquidity_risk: 0.015, volatility_risk: 0.025, information_asymmetry: 0.020, inventory_risk: 0.015 },
};

const liquidityStates = new Map<string, LiquidityStateRecord>();

export function determineLiquidityState(context: AssetLiquidityContext): LiquidityStateRecord {
  const existing = liquidityStates.get(context.asset_id);

  let newState: LiquidityState = 'OPEN';
  let reason: StateReason = 'NORMAL';

  if (context.regulatory_flag) {
    newState = 'LOCKED';
    reason = 'REGULATORY';
  } else if (context.price_confidence === 'closed') {
    newState = 'LOCKED';
    reason = 'NORMAL';
  } else if (context.news_active && context.volatility > 0.05) {
    newState = 'STRESSED';
    reason = 'NEWS';
  } else if (context.volatility > 0.08) {
    newState = 'STRESSED';
    reason = 'VOLATILITY';
  } else if (context.price_confidence === 'stale' || context.volatility > 0.03) {
    newState = 'THIN';
    reason = context.volatility > 0.03 ? 'VOLATILITY' : 'NORMAL';
  }

  if (existing && !canTransition(existing.state, newState)) {
    return existing;
  }

  if (existing && isRecoveryTransition(existing.state, newState)) {
    const delay = getTransitionDelay(existing.state, newState);
    const elapsed = Date.now() - existing.updated_at;
    if (elapsed < delay) {
      return existing;
    }
  }

  const record: LiquidityStateRecord = {
    asset_id: context.asset_id,
    state: newState,
    reason,
    updated_at: Date.now(),
    previous_state: existing?.state,
    stress_memory: existing?.state === 'STRESSED' 
      ? Math.min(1.0, (existing.stress_memory ?? 0) + 0.2)
      : Math.max(0, (existing?.stress_memory ?? 0) - 0.05),
  };

  liquidityStates.set(context.asset_id, record);
  return record;
}

export function projectSpread(
  context: AssetLiquidityContext,
  stateRecord: LiquidityStateRecord,
  playerProfile?: TellProfile
): SpreadComponents {
  const base = ASSET_CLASS_SPREADS[context.asset_class] ?? ASSET_CLASS_SPREADS.equity_raw;

  const stateMultiplier = 
    stateRecord.state === 'OPEN' ? 1.0 :
    stateRecord.state === 'THIN' ? 1.5 :
    stateRecord.state === 'STRESSED' ? 3.0 :
    10.0;

  const memoryMultiplier = 1 + (stateRecord.stress_memory * 0.5);
  const profileMultiplier = playerProfile ? calculateSpreadPenalty(playerProfile) : 1.0;

  return {
    liquidity_risk: base.liquidity_risk * stateMultiplier * memoryMultiplier * profileMultiplier,
    volatility_risk: base.volatility_risk * (1 + context.volatility * 10) * stateMultiplier,
    information_asymmetry: base.information_asymmetry * stateMultiplier * profileMultiplier,
    inventory_risk: base.inventory_risk * memoryMultiplier,
  };
}

export function generateDeskPacket(
  context: AssetLiquidityContext,
  stateRecord: LiquidityStateRecord,
  desk: DeskWillingness,
  playerProfile?: TellProfile
): AIDesksPacket {
  const spreadComponents = projectSpread(context, stateRecord, playerProfile);
  const totalSpread = calculateSpread(spreadComponents);

  const halfSpread = (totalSpread * context.base_price) / 2;
  const bid = context.base_price - halfSpread;
  const ask = context.base_price + halfSpread;

  const stressReduction = 
    stateRecord.state === 'OPEN' ? 1.0 :
    stateRecord.state === 'THIN' ? 0.7 :
    stateRecord.state === 'STRESSED' ? 0.3 :
    0;

const BASE_SIZES: Record<string, number> = {
    equity_bluechip: 800,
    equity_raw: 300,
    derivative: 2000,
    etf: 10000,
    bond: 5000,
    option: 1000,
    reit: 1500,
    swap: 500,
    structured: 200,
    commodity: 3000,
    currency_fx: 50000,
    crypto_ultra: 500,
    nft_illiquid: 50,
    pe_illiquid: 100,
    hedge_fund: 200,
  };
  const baseSize = BASE_SIZES[context.asset_class] ?? 500;

  const sizeCap = Math.floor(
    baseSize * 
    desk.base_willingness * 
    stressReduction * 
    (1 - desk.inventory_pressure)
  );

  return {
    asset_id: context.asset_id,
    willingness: {
      BEST: stateRecord.state !== 'LOCKED' && sizeCap >= 100,
      DEPTH: stateRecord.state === 'OPEN' || (stateRecord.state === 'THIN' && desk.risk_tolerance > 0.5),
      FAR: stateRecord.state === 'OPEN' && desk.risk_tolerance > 0.7 && stateRecord.stress_memory < 0.3,
    },
    bid_price: bid,
    ask_price: ask,
    size_cap: sizeCap,
    confidence_score: desk.base_willingness * (1 - context.volatility),
    probe_sensitivity: 1 - desk.risk_tolerance,
    expiry_ts: Date.now() + 5000,
  };
}

export function getLiquidityState(asset_id: string): LiquidityStateRecord | undefined {
  return liquidityStates.get(asset_id);
}
