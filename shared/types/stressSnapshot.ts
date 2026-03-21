import type { LiquidityState, StateReason } from '../orderbook/liquidityState';

export type StressEventType = 
  | 'LIQUIDITY_CRISIS'
  | 'FLASH_CRASH'
  | 'CIRCUIT_BREAKER'
  | 'DESK_COLLAPSE'
  | 'REGULATORY_HALT'
  | 'NEWS_SHOCK'
  | 'PROBE_DETECTION'
  | 'CONTAGION_SPREAD'
  | 'TITAN_INTERVENTION';

export type StressSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface AffectedAsset {
  asset_id: string;
  ticker: string;
  pre_stress_price: number;
  stress_price: number;
  price_delta_percent: number;
  pre_stress_liquidity: LiquidityState;
  stress_liquidity: LiquidityState;
  recovery_time_ms?: number;
}

export interface DeskImpact {
  desk_id: string;
  desk_name: string;
  pre_stress_exposure: number;
  stress_exposure: number;
  realized_loss: number;
  status: 'ACTIVE' | 'STRESSED' | 'COLLAPSED' | 'FROZEN';
}

export interface RegulatoryAction {
  regulator_id: string;
  regulator_name: string;
  action_type: 'HALT' | 'CIRCUIT_BREAKER' | 'INVESTIGATION' | 'FINE' | 'MARGIN_CALL';
  timestamp: number;
  duration_ms?: number;
  affected_assets: string[];
}

export interface ContagionPath {
  source_asset_id: string;
  target_asset_id: string;
  relationship_type: string;
  contagion_strength: number;
  propagation_delay_ms: number;
}

export interface StressSnapshot {
  snapshot_id: string;
  event_type: StressEventType;
  severity: StressSeverity;
  trigger_reason: StateReason;
  
  started_at: number;
  peak_at: number;
  resolved_at?: number;
  duration_ms?: number;
  
  trigger_asset_id?: string;
  trigger_description: string;
  
  affected_assets: AffectedAsset[];
  desk_impacts: DeskImpact[];
  regulatory_actions: RegulatoryAction[];
  contagion_paths: ContagionPath[];
  
  market_metrics: {
    total_assets_affected: number;
    total_value_at_risk: number;
    peak_spread_widening_percent: number;
    average_recovery_time_ms: number;
    locked_asset_count: number;
    stressed_asset_count: number;
    thin_asset_count: number;
  };
  
  player_impact?: {
    total_players_affected: number;
    total_unrealized_losses: number;
    margin_calls_triggered: number;
    forced_liquidations: number;
  };
  
  is_immutable: true;
  created_at: number;
}

export interface StressSnapshotCreate extends Omit<StressSnapshot, 'snapshot_id' | 'is_immutable' | 'created_at'> {}

export interface StressSnapshotQuery {
  event_types?: StressEventType[];
  severities?: StressSeverity[];
  from_timestamp?: number;
  to_timestamp?: number;
  trigger_asset_id?: string;
  min_affected_assets?: number;
  limit?: number;
  offset?: number;
}

export function generateSnapshotId(event_type: StressEventType, timestamp: number): string {
  const dateStr = new Date(timestamp).toISOString().slice(0, 10).replace(/-/g, '');
  const timeStr = new Date(timestamp).toISOString().slice(11, 19).replace(/:/g, '');
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `STRESS_${event_type}_${dateStr}_${timeStr}_${randomSuffix}`;
}

export function calculateSeverity(
  affectedAssetCount: number,
  maxPriceDeltaPercent: number,
  lockedAssetCount: number
): StressSeverity {
  const assetScore = affectedAssetCount > 100 ? 3 : affectedAssetCount > 25 ? 2 : affectedAssetCount > 5 ? 1 : 0;
  const priceScore = maxPriceDeltaPercent > 20 ? 3 : maxPriceDeltaPercent > 10 ? 2 : maxPriceDeltaPercent > 5 ? 1 : 0;
  const lockedScore = lockedAssetCount > 10 ? 3 : lockedAssetCount > 3 ? 2 : lockedAssetCount > 0 ? 1 : 0;
  
  const totalScore = assetScore + priceScore + lockedScore;
  
  if (totalScore >= 7) return 'CRITICAL';
  if (totalScore >= 5) return 'HIGH';
  if (totalScore >= 3) return 'MEDIUM';
  return 'LOW';
}

export function validateSnapshotImmutability(snapshot: StressSnapshot): boolean {
  return snapshot.is_immutable === true && snapshot.snapshot_id.startsWith('STRESS_');
}

export function calculateRecoveryMetrics(snapshot: StressSnapshot): {
  average_recovery_ms: number;
  fastest_recovery_ms: number;
  slowest_recovery_ms: number;
  assets_still_recovering: number;
} {
  const recoveredAssets = snapshot.affected_assets.filter(a => a.recovery_time_ms !== undefined);
  const recoveryTimes = recoveredAssets.map(a => a.recovery_time_ms!);
  
  if (recoveryTimes.length === 0) {
    return {
      average_recovery_ms: 0,
      fastest_recovery_ms: 0,
      slowest_recovery_ms: 0,
      assets_still_recovering: snapshot.affected_assets.length,
    };
  }
  
  return {
    average_recovery_ms: recoveryTimes.reduce((a, b) => a + b, 0) / recoveryTimes.length,
    fastest_recovery_ms: Math.min(...recoveryTimes),
    slowest_recovery_ms: Math.max(...recoveryTimes),
    assets_still_recovering: snapshot.affected_assets.length - recoveredAssets.length,
  };
}

export function summarizeContagion(snapshot: StressSnapshot): {
  total_paths: number;
  average_strength: number;
  max_propagation_depth: number;
  primary_source_asset?: string;
} {
  const paths = snapshot.contagion_paths;
  if (paths.length === 0) {
    return {
      total_paths: 0,
      average_strength: 0,
      max_propagation_depth: 0,
    };
  }
  
  const sourceCounts = new Map<string, number>();
  paths.forEach(p => {
    sourceCounts.set(p.source_asset_id, (sourceCounts.get(p.source_asset_id) || 0) + 1);
  });
  
  let primarySource: string | undefined;
  let maxCount = 0;
  sourceCounts.forEach((count, id) => {
    if (count > maxCount) {
      maxCount = count;
      primarySource = id;
    }
  });
  
  return {
    total_paths: paths.length,
    average_strength: paths.reduce((sum, p) => sum + p.contagion_strength, 0) / paths.length,
    max_propagation_depth: Math.max(...paths.map(p => p.propagation_delay_ms)),
    primary_source_asset: primarySource,
  };
}

export default {
  generateSnapshotId,
  calculateSeverity,
  validateSnapshotImmutability,
  calculateRecoveryMetrics,
  summarizeContagion,
};
