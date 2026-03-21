/**
 * CANONICAL PRICE INVARIANT — Single Assertion Point
 * 
 * Call this once, centrally, when prices enter the system (API boundary).
 * 
 * INVARIANTS:
 * - price_domain must be present and valid
 * - tsp (Traded Share Price) must exist
 * - wav (Whole Asset Value) must exist
 * - wav === tsp * 100 (within epsilon)
 * 
 * If any invariant fails, the price is rejected.
 */

export type PriceDomain = 'CANONICAL' | 'TRADING';

export interface CanonicalPrice {
  tsp: number;
  wav: number;
  canonical_share_price: number;
  price_domain: 'CANONICAL';
}

export interface TradingPrice {
  trading_price: number;
  price_domain: 'TRADING';
}

const EPSILON = 0.01;

export function assertCanonicalPrice(p: unknown): asserts p is CanonicalPrice {
  if (typeof p !== 'object' || p === null) {
    throw new Error('assertCanonicalPrice: price must be an object');
  }

  const price = p as Record<string, unknown>;

  if (price.price_domain !== 'CANONICAL') {
    throw new Error(`assertCanonicalPrice: Missing or invalid price_domain. Got: ${price.price_domain}`);
  }

  if (typeof price.tsp !== 'number') {
    throw new Error(`assertCanonicalPrice: tsp missing or not a number. Got: ${typeof price.tsp}`);
  }

  if (typeof price.wav !== 'number') {
    throw new Error(`assertCanonicalPrice: wav missing or not a number. Got: ${typeof price.wav}`);
  }

  if (typeof price.canonical_share_price !== 'number') {
    throw new Error(`assertCanonicalPrice: canonical_share_price missing or not a number. Got: ${typeof price.canonical_share_price}`);
  }

  const expectedWav = price.tsp * 100;
  if (Math.abs((price.wav as number) - expectedWav) > EPSILON) {
    throw new Error(`assertCanonicalPrice: wav/tsp mismatch. wav=${price.wav}, tsp=${price.tsp}, expected wav=${expectedWav}`);
  }

  if (Math.abs((price.canonical_share_price as number) - (price.tsp as number)) > EPSILON) {
    throw new Error(`assertCanonicalPrice: canonical_share_price/tsp mismatch. canonical_share_price=${price.canonical_share_price}, tsp=${price.tsp}`);
  }
}

export function assertTradingPrice(p: unknown): asserts p is TradingPrice {
  if (typeof p !== 'object' || p === null) {
    throw new Error('assertTradingPrice: price must be an object');
  }

  const price = p as Record<string, unknown>;

  if (price.price_domain !== 'TRADING') {
    throw new Error(`assertTradingPrice: Missing or invalid price_domain. Got: ${price.price_domain}`);
  }

  if (typeof price.trading_price !== 'number') {
    throw new Error(`assertTradingPrice: trading_price missing or not a number. Got: ${typeof price.trading_price}`);
  }
}

export function assertPriceDomainPresent(p: unknown): void {
  if (typeof p !== 'object' || p === null) {
    throw new Error('assertPriceDomainPresent: price must be an object');
  }

  const price = p as Record<string, unknown>;

  if (price.price_domain !== 'CANONICAL' && price.price_domain !== 'TRADING') {
    throw new Error(`assertPriceDomainPresent: price_domain must be CANONICAL or TRADING. Got: ${price.price_domain}`);
  }
}

export function isCanonicalPrice(p: unknown): p is CanonicalPrice {
  try {
    assertCanonicalPrice(p);
    return true;
  } catch {
    return false;
  }
}

export function isTradingPrice(p: unknown): p is TradingPrice {
  try {
    assertTradingPrice(p);
    return true;
  } catch {
    return false;
  }
}
