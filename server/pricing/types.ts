export type TSP = number & { readonly __unit: 'TSP' };
export type WAV = number & { readonly __unit: 'WAV' };

export interface CanonicalPrice {
  tsp: TSP;
  wav: WAV;
  canonical_share_price: TSP;
  share_price: TSP;
  price_domain: 'CANONICAL';
}

export function asTSP(n: number): TSP {
  return n as TSP;
}

export function asWAV(n: number): WAV {
  return n as WAV;
}

export function makeCanonicalPrice(tsp: number): CanonicalPrice {
  return {
    tsp: asTSP(tsp),
    wav: asWAV(tsp * 100),
    canonical_share_price: asTSP(tsp),
    share_price: asTSP(tsp),
    price_domain: 'CANONICAL',
  };
}

export function makeCanonicalPriceFromWAV(wav: number): CanonicalPrice {
  const tsp = wav / 100;
  return {
    tsp: asTSP(tsp),
    wav: asWAV(wav),
    canonical_share_price: asTSP(tsp),
    share_price: asTSP(tsp),
    price_domain: 'CANONICAL',
  };
}
