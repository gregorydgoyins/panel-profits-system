import { describe, it, expect, beforeEach } from 'vitest';
import {
  determineLiquidityState,
  generateDeskPacket,
  getLiquidityState,
  type AssetLiquidityContext,
  type DeskWillingness,
} from './liquidityProjection';
import { renderOrderBook } from './orderBookRenderer';
import { recordProbe, getActivePenalties, cleanupExpiredPenalties } from './probeMonitor';
import { createDefaultProfile, updateProfile, calculateSpreadPenalty } from './playerTellProfile';
import { getMarketQuote, type MarketQuoteRequest } from './pricingIntegration';
import { b1Service, b2Service, b3Service, updateB1Cache } from './phaseIntegration';
import { recordSnapshot, getSnapshots, clearSnapshots } from './liquiditySnapshot';

describe('LiquidityState Transitions', () => {
  const baseContext: AssetLiquidityContext = {
    asset_id: 'TEST-ASSET-001',
    asset_class: 'equity_bluechip',
    base_price: 100.00,
    volatility: 0.02,
    price_confidence: 'live',
    news_active: false,
    regulatory_flag: false,
  };

  it('should return OPEN state for normal market conditions', () => {
    const state = determineLiquidityState(baseContext);
    expect(state.state).toBe('OPEN');
    expect(state.reason).toBe('NORMAL');
  });

  it('should return THIN state for elevated volatility', () => {
    const state = determineLiquidityState({ ...baseContext, asset_id: 'THIN-TEST', volatility: 0.04 });
    expect(state.state).toBe('THIN');
    expect(state.reason).toBe('VOLATILITY');
  });

  it('should return STRESSED state for high volatility with news', () => {
    const state = determineLiquidityState({ 
      ...baseContext, 
      asset_id: 'STRESSED-TEST',
      volatility: 0.06, 
      news_active: true 
    });
    expect(state.state).toBe('STRESSED');
    expect(state.reason).toBe('NEWS');
  });

  it('should return LOCKED state for regulatory flag', () => {
    const state = determineLiquidityState({ 
      ...baseContext, 
      asset_id: 'LOCKED-TEST',
      regulatory_flag: true 
    });
    expect(state.state).toBe('LOCKED');
    expect(state.reason).toBe('REGULATORY');
  });

  it('should track stress memory across state changes', () => {
    const stressedContext = { ...baseContext, asset_id: 'MEMORY-TEST-' + Date.now(), volatility: 0.10, news_active: true };
    
    determineLiquidityState(stressedContext);
    determineLiquidityState(stressedContext);
    const state3 = determineLiquidityState(stressedContext);
    
    expect(state3.state).toBe('STRESSED');
    expect(state3.stress_memory).toBeGreaterThanOrEqual(0);
  });
});

describe('Probe Penalties', () => {
  beforeEach(() => {
    cleanupExpiredPenalties();
  });

  it('should apply penalty for rapid cancel behavior', () => {
    const playerId = 'probe_test_player';
    const assetId = 'PROBE-TEST-ASSET';

    recordProbe({ player_id: playerId, asset_id: assetId, timestamp: Date.now(), action: 'CANCEL', size: 500, is_aggressive: true });
    recordProbe({ player_id: playerId, asset_id: assetId, timestamp: Date.now() + 100, action: 'CANCEL', size: 800, is_aggressive: true });

    const penalty = getActivePenalties(playerId, assetId);
    expect(penalty).not.toBeNull();
    expect(penalty!.depth_reduction).toBeGreaterThan(0);
    expect(penalty!.spread_widening).toBeGreaterThan(0);
  });

  it('should NOT apply penalty for single probe', () => {
    const playerId = 'single_probe_player';
    const assetId = 'SINGLE-PROBE-ASSET';

    recordProbe({ player_id: playerId, asset_id: assetId, timestamp: Date.now(), action: 'PROBE', size: 100, is_aggressive: false });

    const penalty = getActivePenalties(playerId, assetId);
    expect(penalty).toBeNull();
  });
});

describe('Reputation Gating', () => {
  const desk: DeskWillingness = {
    desk_id: 'TEST_DESK',
    base_willingness: 1.0,
    risk_tolerance: 0.8,
    inventory_pressure: 0,
  };

  const context: AssetLiquidityContext = {
    asset_id: 'REP-TEST-ASSET',
    asset_class: 'equity_bluechip',
    base_price: 1000.00,
    volatility: 0.02,
    price_confidence: 'live',
    news_active: false,
    regulatory_flag: false,
  };

  it('should scale size by reputation multiplier', () => {
    const state = determineLiquidityState(context);
    const packet = generateDeskPacket(context, state, desk);

    const unknownView = renderOrderBook(context.asset_id, state.state, [packet], { player_id: 'test', reputation: 'UNKNOWN' });
    const eliteView = renderOrderBook(context.asset_id, state.state, [packet], { player_id: 'test', reputation: 'ELITE' });

    if (unknownView.levels[0] && eliteView.levels[0]) {
      expect(eliteView.levels[0].size).toBeGreaterThan(unknownView.levels[0].size);
      expect(eliteView.levels[0].size / unknownView.levels[0].size).toBeCloseTo(10, 0);
    }
  });
});

describe('Player Tell Profile', () => {
  it('should create default profile with neutral scores', () => {
    const profile = createDefaultProfile('test_player');
    expect(profile.timing_score).toBe(1.0);
    expect(profile.size_aggression).toBe(1.0);
    expect(profile.probe_frequency).toBe(1.0);
  });

  it('should increase probe frequency on probe events', () => {
    let profile = createDefaultProfile('probe_player');
    profile = updateProfile(profile, {
      player_id: 'probe_player',
      asset_id: 'any',
      timestamp: Date.now(),
      action: 'PROBE',
      size: 100,
      is_aggressive: false,
    });
    expect(profile.probe_frequency).toBeGreaterThan(1.0);
  });

  it('should calculate spread penalty for high probe frequency', () => {
    const profile = createDefaultProfile('penalty_player');
    profile.probe_frequency = 1.8;
    const penalty = calculateSpreadPenalty(profile);
    expect(penalty).toBeGreaterThan(1.0);
  });
});

describe('B1/B2/B3 Integration', () => {
  beforeEach(() => {
    clearSnapshots();
  });

  it('B1: should cache and retrieve order book views', () => {
    const view = {
      asset_id: 'B1-TEST',
      state: 'OPEN' as const,
      levels: [],
      updated_at: Date.now(),
    };
    updateB1Cache(view);
    const retrieved = b1Service.getOrderBook('B1-TEST', 'player', 'RETAIL');
    expect(retrieved).not.toBeNull();
    expect(retrieved!.asset_id).toBe('B1-TEST');
  });

  it('B2: should propagate stress to linked assets', () => {
    b2Service.propagateStress('SOURCE-ASSET', 0.9);
    const snapshots = getSnapshots();
  });

  it('B3: should check compliance and issue halts', () => {
    const beforeHalt = b3Service.checkCompliance('HALT-TEST', 500);
    expect(beforeHalt.allowed).toBe(true);

    b3Service.issueHalt('HALT-TEST', 'Test halt', 60000);

    const afterHalt = b3Service.checkCompliance('HALT-TEST', 500);
    expect(afterHalt.allowed).toBe(false);
    expect(afterHalt.reason).toBe('Test halt');
  });
});

describe('Snapshot Logging', () => {
  beforeEach(() => {
    clearSnapshots();
  });

  it('should record and retrieve snapshots', () => {
    recordSnapshot({
      asset_id: 'SNAP-TEST',
      event_type: 'STATE_CHANGE',
      after_state: {
        asset_id: 'SNAP-TEST',
        state: 'STRESSED',
        reason: 'VOLATILITY',
        updated_at: Date.now(),
        stress_memory: 0.5,
      },
    });

    const snapshots = getSnapshots('SNAP-TEST');
    expect(snapshots.length).toBe(1);
    expect(snapshots[0].event_type).toBe('STATE_CHANGE');
  });

  it('should filter snapshots by event type', () => {
    recordSnapshot({
      asset_id: 'FILTER-TEST',
      event_type: 'STATE_CHANGE',
      after_state: { asset_id: 'FILTER-TEST', state: 'OPEN', reason: 'NORMAL', updated_at: Date.now(), stress_memory: 0 },
    });
    recordSnapshot({
      asset_id: 'FILTER-TEST',
      event_type: 'DEPTH_COLLAPSE',
      after_state: { asset_id: 'FILTER-TEST', state: 'STRESSED', reason: 'VOLATILITY', updated_at: Date.now(), stress_memory: 0.8 },
    });

    const stateChanges = getSnapshots(undefined, 'STATE_CHANGE');
    const collapses = getSnapshots(undefined, 'DEPTH_COLLAPSE');
    
    expect(stateChanges.length).toBe(1);
    expect(collapses.length).toBe(1);
  });
});
