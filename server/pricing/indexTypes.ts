import { TSP, WAV, asTSP, asWAV } from './types';

export type IndexSlug = 'CE50' | 'PPIX110' | string;

export interface IndexComponent {
  issue_id: string;
  issue_key: string;
  weight: number;
  rank: number;
  canonical_tsp: TSP;
  canonical_wav: WAV;
  trading_price?: number;
}

export interface CanonicalIndexValue {
  index_slug: IndexSlug;
  canonical_index_tsp: TSP;
  canonical_index_wav: WAV;
  price_domain: 'CANONICAL';
  component_count: number;
  total_weight: number;
  computed_at: string;
}

export interface TradingIndexValue {
  index_slug: IndexSlug;
  trading_index_price: number;
  price_domain: 'TRADING';
  liquidity_state: 'OPEN' | 'THIN' | 'STRESSED' | 'LOCKED';
  spread_bps?: number;
  computed_at: string;
}

export interface DualIndexPrice {
  index_slug: IndexSlug;
  canonical: CanonicalIndexValue;
  trading?: TradingIndexValue;
  components: IndexComponent[];
}

export function computeCanonicalIndexValue(
  index_slug: IndexSlug,
  components: IndexComponent[]
): CanonicalIndexValue {
  if (components.length === 0) {
    return {
      index_slug,
      canonical_index_tsp: asTSP(0),
      canonical_index_wav: asWAV(0),
      price_domain: 'CANONICAL',
      component_count: 0,
      total_weight: 0,
      computed_at: new Date().toISOString(),
    };
  }

  const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
  
  const weightedTspSum = components.reduce((sum, c) => {
    const normalizedWeight = c.weight / totalWeight;
    return sum + (c.canonical_tsp as number) * normalizedWeight;
  }, 0);

  const indexTsp = asTSP(weightedTspSum);
  const indexWav = asWAV(weightedTspSum * 100);

  return {
    index_slug,
    canonical_index_tsp: indexTsp,
    canonical_index_wav: indexWav,
    price_domain: 'CANONICAL',
    component_count: components.length,
    total_weight: totalWeight,
    computed_at: new Date().toISOString(),
  };
}

export function computeTradingIndexValue(
  index_slug: IndexSlug,
  components: IndexComponent[],
  liquidityState: 'OPEN' | 'THIN' | 'STRESSED' | 'LOCKED' = 'OPEN'
): TradingIndexValue | null {
  if (liquidityState === 'LOCKED') {
    return null;
  }

  const tradingComponents = components.filter(c => c.trading_price != null);
  if (tradingComponents.length === 0) {
    return null;
  }

  const totalWeight = tradingComponents.reduce((sum, c) => sum + c.weight, 0);
  
  const weightedTradingSum = tradingComponents.reduce((sum, c) => {
    const normalizedWeight = c.weight / totalWeight;
    return sum + (c.trading_price ?? 0) * normalizedWeight;
  }, 0);

  const spreadBps = liquidityState === 'OPEN' ? 10 :
                    liquidityState === 'THIN' ? 50 :
                    liquidityState === 'STRESSED' ? 150 : 0;

  return {
    index_slug,
    trading_index_price: weightedTradingSum,
    price_domain: 'TRADING',
    liquidity_state: liquidityState,
    spread_bps: spreadBps,
    computed_at: new Date().toISOString(),
  };
}
