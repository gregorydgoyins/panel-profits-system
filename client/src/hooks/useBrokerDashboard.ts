import { useState, useCallback, useEffect } from 'react';

export interface CareerTier {
  tierId: string;
  name: string;
  minCapital: number;
  maxCapital: number;
  accessLevel: number;
  features: string[];
  nextTier?: CareerTier | null;
  capitalToNext?: number | null;
}

export interface FeedItem {
  id: string;
  type: 'price_update' | 'sentiment_alert' | 'liquidity_warning' | 'broker_intel';
  asset?: string;
  content: string;
  timestamp: string;
  priority: 'normal' | 'medium' | 'high';
  sentiment?: string;
  magnitude?: number;
  affectedAssets?: string[];
  severity?: string;
  archetype?: string;
  archetypeName?: string;
  action?: string;
  targetAsset?: string;
  confidence?: number;
}

export interface BrokerFeed {
  tier: string;
  tierName: string;
  feedItems: FeedItem[];
  features: string[];
}

export interface ArbitrageSignal {
  id: string;
  type: 'grade_arbitrage' | 'variant_arbitrage' | 'cross_asset_arbitrage';
  description: string;
  asset1: string;
  asset2: string;
  spreadPercent: number;
  confidence: number;
  riskLevel: 'low' | 'medium' | 'high';
  expectedProfit: number;
  timeframe: string;
  timestamp: string;
}

export interface ArbitrageData {
  locked: boolean;
  unlockTier?: string;
  message?: string;
  signals?: ArbitrageSignal[];
  totalOpportunities?: number;
  totalExpectedProfit?: number;
}

export interface AIBrokerPresence {
  archetypeId: string;
  archetype: string;
  behavior: string;
  riskProfile: 'low' | 'medium' | 'high';
  currentAction: 'watching' | 'accumulating' | 'distributing' | 'hedging';
  positionSize: 'small' | 'medium' | 'large';
  conviction: number;
  lastActive: string;
}

export interface AIPresenceData {
  ticker: string;
  totalBrokers: number;
  presenceList: AIBrokerPresence[];
  netSentiment: 'bullish' | 'bearish' | 'neutral';
  dominantArchetype: string | null;
}

export interface BrokerArchetype {
  id: string;
  name: string;
  behavior: string;
  riskProfile: 'low' | 'medium' | 'high';
  typicalHolding: string;
  signals: string[];
}

export function useBrokerTier(capital: number = 0) {
  const [tier, setTier] = useState<CareerTier | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTier = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/tier?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setTier(result.data);
      } else {
        setError(result.error || 'Failed to fetch tier');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tier');
    } finally {
      setIsLoading(false);
    }
  }, [capital]);

  useEffect(() => {
    fetchTier();
  }, [fetchTier]);

  return { tier, isLoading, error, refetch: fetchTier };
}

export function useBrokerFeed(capital: number = 0) {
  const [feed, setFeed] = useState<BrokerFeed | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFeed = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/feed?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setFeed(result.data);
      } else {
        setError(result.error || 'Failed to fetch feed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch feed');
    } finally {
      setIsLoading(false);
    }
  }, [capital]);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  return { feed, isLoading, error, refetch: fetchFeed };
}

export function useArbitrageSignals(capital: number = 0) {
  const [arbitrage, setArbitrage] = useState<ArbitrageData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchArbitrage = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/arbitrage?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setArbitrage(result.data);
      } else {
        setError(result.error || 'Failed to fetch arbitrage signals');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch arbitrage signals');
    } finally {
      setIsLoading(false);
    }
  }, [capital]);

  useEffect(() => {
    fetchArbitrage();
  }, [fetchArbitrage]);

  return { arbitrage, isLoading, error, refetch: fetchArbitrage, isLocked: arbitrage?.locked ?? true };
}

export function useAIBrokerPresence(ticker: string) {
  const [presence, setPresence] = useState<AIPresenceData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPresence = useCallback(async () => {
    if (!ticker) return;
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/ai-presence/${encodeURIComponent(ticker)}`);
      const result = await response.json();
      if (result.success) {
        setPresence(result.data);
      } else {
        setError(result.error || 'Failed to fetch AI broker presence');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch AI broker presence');
    } finally {
      setIsLoading(false);
    }
  }, [ticker]);

  useEffect(() => {
    fetchPresence();
  }, [fetchPresence]);

  return { presence, isLoading, error, refetch: fetchPresence };
}

export function useBrokerArchetypes() {
  const [archetypes, setArchetypes] = useState<BrokerArchetype[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchArchetypes = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/broker-dashboard/archetypes');
      const result = await response.json();
      if (result.success) {
        setArchetypes(result.data);
      }
    } catch (err) {
      console.error('Failed to fetch archetypes:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArchetypes();
  }, [fetchArchetypes]);

  return { archetypes, isLoading, refetch: fetchArchetypes };
}

export function useAllTiers() {
  const [tiers, setTiers] = useState<CareerTier[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchTiers = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/broker-dashboard/tiers');
      const result = await response.json();
      if (result.success) {
        setTiers(result.data);
      }
    } catch (err) {
      console.error('Failed to fetch tiers:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTiers();
  }, [fetchTiers]);

  return { tiers, isLoading, refetch: fetchTiers };
}

export interface AssetAllocation {
  ticker: string;
  name: string;
  targetAllocation: number;
  currentAllocation: number;
  locked: boolean;
}

export interface AllocationsData {
  assets: AssetAllocation[];
  rebalanceThreshold: number;
  autoRebalance: boolean;
  updatedAt: string;
  lastRebalance?: string;
}

export interface SliderData {
  locked: boolean;
  unlockTier?: string;
  message?: string;
  allocations?: AllocationsData;
  tierFeatures?: {
    maxAssets: number;
    autoRebalanceAvailable: boolean;
    customThresholds: boolean;
  };
}

export function useAssetSliders(capital: number = 0, userId: string = 'default') {
  const [sliders, setSliders] = useState<SliderData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchSliders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/sliders?capital=${capital}&userId=${userId}`);
      const result = await response.json();
      if (result.success) {
        setSliders(result.data);
      } else {
        setError(result.error || 'Failed to fetch sliders');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch sliders');
    } finally {
      setIsLoading(false);
    }
  }, [capital, userId]);

  const saveSliders = useCallback(async (allocations: AllocationsData) => {
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetch('/api/broker-dashboard/sliders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, allocations, capital }),
      });
      const result = await response.json();
      if (result.success) {
        setSliders(prev => prev ? { ...prev, allocations: result.data.allocations } : null);
        return true;
      } else {
        setError(result.error || 'Failed to save sliders');
        return false;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save sliders');
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [userId, capital]);

  const rebalance = useCallback(async () => {
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetch('/api/broker-dashboard/sliders/rebalance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, capital }),
      });
      const result = await response.json();
      if (result.success) {
        setSliders(prev => prev ? { ...prev, allocations: result.data.allocations } : null);
        return { success: true, tradesGenerated: result.data.tradesGenerated };
      } else {
        setError(result.error || 'Failed to rebalance');
        return { success: false };
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rebalance');
      return { success: false };
    } finally {
      setIsSaving(false);
    }
  }, [userId, capital]);

  useEffect(() => {
    fetchSliders();
  }, [fetchSliders]);

  return { 
    sliders, 
    isLoading, 
    error, 
    isSaving,
    refetch: fetchSliders, 
    saveSliders,
    rebalance,
    isLocked: sliders?.locked ?? true,
  };
}

export interface MarketStatusData {
  unlocked: boolean;
  ticker: string;
  orderBook: {
    bidDepth: number;
    askDepth: number;
    spread: number;
    midPrice: number;
    imbalance: number;
  };
  liquidity: {
    score: number;
    decayFactor: number;
    timeToStale: number;
    state: 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';
  };
  volatility: {
    current: number;
    base: number;
    newsMultiplier: number;
    regime: 'LOW' | 'NORMAL' | 'HIGH' | 'EXTREME';
  };
}

export interface DeskHealthData {
  unlocked: boolean;
  summary: {
    totalDesks: number;
    activeDesks: number;
    stressedDesks: number;
    failedDesks: number;
    totalHouses: number;
    stressedHouses: number;
    failedHouses: number;
  };
  systemState: 'NORMAL' | 'STRESSED' | 'CRITICAL';
  topRisks: Array<{
    deskId: string;
    houseId: string;
    state: string;
    stressLevel: number;
  }>;
  houseAlerts: Array<{
    houseId: string;
    state: string;
    hsi: number;
    failedDesks: number;
  }>;
}

export interface RegulatorData {
  id: string;
  name: string;
  mandate?: string;
  ideology?: string;
  state: 'DORMANT' | 'OBSERVING' | 'INTERVENING' | 'WITHDRAWING' | 'POST_MORTEM';
  budgetRemaining: number;
  tolerance?: number;
}

export interface RegulatoryData {
  unlocked: boolean;
  regulators: RegulatorData[];
  activeInterventions?: number;
  recentInterventions?: Array<{
    id: string;
    regulatorId: string;
    type: string;
    targetId: string;
    status: string;
    createdAt: string;
  }>;
  scars?: {
    total: number;
    byType: Record<string, number>;
  };
  epoch?: {
    name: string;
    number: number;
    triggeredBy: string | null;
  };
  titanStatus?: {
    invocationEligible: boolean;
    preconditionsMet: number;
    dominantTitan: string | null;
    dominantSeverity: number;
  };
  interventions?: Array<{
    id: string;
    regulatorId: string;
    type: string;
    targetId: string;
    status: string;
    createdAt: string;
  }>;
}

export interface BrokerIntelligenceData {
  tier: string;
  tierName: string;
  accessLevel: number;
  timestamp: string;
  marketStatus: MarketStatusData;
  deskHealth?: DeskHealthData;
  regulatory?: RegulatoryData;
}

export function useBrokerIntelligence(capital: number = 0) {
  const [intelligence, setIntelligence] = useState<BrokerIntelligenceData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchIntelligence = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/intelligence?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setIntelligence(result.data);
      } else {
        setError(result.error || 'Failed to fetch broker intelligence');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch broker intelligence');
    } finally {
      setIsLoading(false);
    }
  }, [capital]);

  useEffect(() => {
    fetchIntelligence();
  }, [fetchIntelligence]);

  return { 
    intelligence, 
    isLoading, 
    error, 
    refetch: fetchIntelligence,
    hasMarketAccess: (intelligence?.marketStatus?.unlocked ?? false),
    hasDeskAccess: (intelligence?.deskHealth?.unlocked ?? false),
    hasRegulatoryAccess: (intelligence?.regulatory?.unlocked ?? false),
  };
}

export function useMarketIntelligence(ticker: string, capital: number = 0) {
  const [market, setMarket] = useState<MarketStatusData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMarket = useCallback(async () => {
    if (!ticker) return;
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/intelligence/market/${encodeURIComponent(ticker)}?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setMarket(result.data);
      } else {
        setError(result.error || 'Failed to fetch market intelligence');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch market intelligence');
    } finally {
      setIsLoading(false);
    }
  }, [ticker, capital]);

  useEffect(() => {
    fetchMarket();
  }, [fetchMarket]);

  return { market, isLoading, error, refetch: fetchMarket };
}

export function useDeskIntelligence(capital: number = 0) {
  const [desks, setDesks] = useState<DeskHealthData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDesks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/intelligence/desks?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setDesks(result.data);
      } else {
        setError(result.error || 'Failed to fetch desk intelligence');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch desk intelligence');
    } finally {
      setIsLoading(false);
    }
  }, [capital]);

  useEffect(() => {
    fetchDesks();
  }, [fetchDesks]);

  return { desks, isLoading, error, refetch: fetchDesks, isLocked: !(desks?.unlocked ?? false) };
}

export function useRegulatoryIntelligence(capital: number = 0) {
  const [regulatory, setRegulatory] = useState<RegulatoryData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRegulatory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/broker-dashboard/intelligence/regulatory?capital=${capital}`);
      const result = await response.json();
      if (result.success) {
        setRegulatory(result.data);
      } else {
        setError(result.error || 'Failed to fetch regulatory intelligence');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch regulatory intelligence');
    } finally {
      setIsLoading(false);
    }
  }, [capital]);

  useEffect(() => {
    fetchRegulatory();
  }, [fetchRegulatory]);

  return { regulatory, isLoading, error, refetch: fetchRegulatory, isLocked: !(regulatory?.unlocked ?? false) };
}
