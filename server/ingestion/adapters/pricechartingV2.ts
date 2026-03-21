import {
  PriceChartingProduct,
  GradePricePair,
  GradeLattice,
} from '../../../shared/types/ingestion';
import {
  SourceUnavailableError,
  RateLimitError,
  GradeParseError,
} from '../errors';

import allowlistData from '../../../canon/ingestion/SERIES_ALLOWLIST.json';
import registryData from '../../../canon/ingestion/SOURCE_REGISTRY.json';

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const BASE_API_URL = 'https://www.pricecharting.com/api';
const USER_AGENT = 'PanelProfits-Ingestion/3.0';
const REQUEST_TIMEOUT = 15000;

/**
 * Canonical PriceCharting JSON API → CGC grade mapping (comics only).
 *
 * PriceCharting uses internal condition-{N} codes for comic grades.
 * These are not arbitrary — they map deterministically to CGC grade strings.
 *
 * loose-price          → RAW  (Ungraded comic composite)
 * condition-17-price   → 4.0
 * condition-18-price   → 6.0
 * condition-19-price   → 8.0
 * condition-20-price   → 9.2
 * condition-21-price   → 9.8
 *
 * All other fields (cib-price, new-price, graded-price, bgs-10-price,
 * manual-only-price) are video-game-tier labels and are explicitly ignored
 * for comic ingestion per the canonical translation contract.
 *
 * If a condition field is absent or zero → that grade is skipped.
 * No interpolation. No synthetic ladder filling. Literal only.
 */
const GRADE_MAPPING: Record<string, string> = {
  'loose-price':        'RAW',
  'condition-17-price': '4.0',
  'condition-18-price': '6.0',
  'condition-19-price': '8.0',
  'condition-20-price': '9.2',
  'condition-21-price': '9.8',
};

interface SeriesEntry {
  slug: string;
  name: string;
  publisher: string;
  priority: number;
}

const apiRequestTimestamps: number[] = [];

const API_RATE_LIMIT = 60;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function enforceRateLimit(timestamps: number[], limit: number): Promise<void> {
  const now = Date.now();
  const windowStart = now - 60000;

  while (timestamps.length > 0 && timestamps[0] < windowStart) {
    timestamps.shift();
  }

  if (timestamps.length >= limit - 2) {
    const waitMs = timestamps[0] - windowStart + 1000;
    if (waitMs > 0) {
      console.log(`[SWORD] Rate limit approaching (${timestamps.length}/${limit}), sleeping ${waitMs}ms`);
      await sleep(waitMs);
    }
  }

  timestamps.push(Date.now());
}

export function listSeries(): SeriesEntry[] {
  const series = allowlistData.series as SeriesEntry[];
  return [...series].sort((a, b) => a.priority - b.priority);
}

export async function discoverSeriesProducts(seriesName: string, slug: string): Promise<{ products: PriceChartingProduct[], lattices: Map<string, GradeLattice> }> {
  const products = await searchProducts(seriesName);
  const lattices = new Map<string, GradeLattice>();

  for (const product of products) {
    const consoleName = (product as any)['console-name'] || '';
    if (!consoleName.toLowerCase().includes('comic')) continue;

    const lattice = buildGradeLattice(product);
    lattices.set(String(product.id), lattice);
  }

  console.log(`[SWORD] Discovered ${products.length} products for "${seriesName}" (${lattices.size} with grade data)`);
  return { products, lattices };
}

export async function fetchProductById(productId: string): Promise<PriceChartingProduct> {
  await enforceRateLimit(apiRequestTimestamps, API_RATE_LIMIT);

  const url = `${BASE_API_URL}/product?t=${API_TOKEN}&id=${productId}`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (response.status === 429) {
      throw new RateLimitError(
        `PriceCharting API rate limited for product ${productId}`,
        { productId }
      );
    }

    if (!response.ok) {
      throw new SourceUnavailableError(
        `PriceCharting API returned ${response.status} for product ${productId}`,
        { productId, statusCode: response.status }
      );
    }

    return await response.json() as PriceChartingProduct;
  } catch (err: any) {
    if (err instanceof RateLimitError || err instanceof SourceUnavailableError) throw err;
    throw new SourceUnavailableError(
      `Failed to fetch product ${productId}: ${err.message}`,
      { productId, error: err.message }
    );
  }
}

export async function fetchProductPricing(productId: string): Promise<GradeLattice> {
  const product = await fetchProductById(productId);
  return buildGradeLattice(product);
}

export async function searchProducts(query: string): Promise<PriceChartingProduct[]> {
  await enforceRateLimit(apiRequestTimestamps, API_RATE_LIMIT);

  const url = `${BASE_API_URL}/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&type=comic-books`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (response.status === 429) {
      throw new RateLimitError(
        `PriceCharting API rate limited for search query "${query}"`,
        { query }
      );
    }

    if (!response.ok) {
      throw new SourceUnavailableError(
        `PriceCharting search returned ${response.status} for query "${query}"`,
        { query, statusCode: response.status }
      );
    }

    const data = await response.json();
    return (data.products || []) as PriceChartingProduct[];
  } catch (err: any) {
    if (err instanceof RateLimitError || err instanceof SourceUnavailableError) throw err;
    throw new SourceUnavailableError(
      `Failed to search products for "${query}": ${err.message}`,
      { query, error: err.message }
    );
  }
}

export function buildGradeLattice(product: PriceChartingProduct): GradeLattice {
  const grades: GradePricePair[] = [];

  for (const [apiKey, grade] of Object.entries(GRADE_MAPPING)) {
    const priceCents = (product as any)[apiKey];
    if (typeof priceCents === 'number') {
      grades.push({ grade, priceCents });
    }
  }

  const pricedCount = grades.filter((g) => g.priceCents > 0).length;

  return {
    variantId: '',
    priceChartingId: String(product.id),
    grades,
    isPriceable: pricedCount >= 2,
  };
}
