import pg from 'pg';
const { Pool } = pg;
import * as cheerio from 'cheerio';
import { ingest } from '../daemons/sword.js';
import { normalize } from '../daemons/shield.js';
import { scrapeGCPrices } from '../ingestion/adapters/gocollect.js';

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const PC_API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const RATE_LIMIT_MS = 2000;

export interface GradedPriceDataPoint {
  sourceName: string;
  sourceUrl: string;
  series: string;
  issueNumber: string;
  variantKey: string;
  publisher: string;
  year: number;
  gradingCompany: 'cgc' | 'cbcs' | 'pgx';
  grade: number;
  labelModifier: 'universal' | 'signature' | 'qualified' | 'restored';
  priceUsd: number;
  saleDate?: string;
  dataType: 'fmv' | 'auction_sale' | 'guide_value';
}

export interface EquityIdentifier {
  series: string;
  issueNumber: string;
  publisher?: string;
  year?: number;
  variantKey?: string;
}

export interface CollectionResult {
  equityKey: string;
  totalCollected: number;
  bySource: Record<string, number>;
  errors: string[];
}

const lastRequestTime: Record<string, number> = {};

async function rateLimitedFetch(url: string, domain: string, options?: RequestInit): Promise<Response> {
  const now = Date.now();
  const lastTime = lastRequestTime[domain] || 0;
  const elapsed = now - lastTime;
  if (elapsed < RATE_LIMIT_MS) {
    await sleep(RATE_LIMIT_MS - elapsed);
  }
  lastRequestTime[domain] = Date.now();

  return fetch(url, {
    ...options,
    headers: {
      'User-Agent': UA,
      Accept: 'text/html,application/xhtml+xml,application/json',
      'Accept-Language': 'en-US,en;q=0.9',
      ...(options?.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
}

function buildEquityKey(series: string, issueNumber: string, variantKey?: string): string {
  const normalizedSeries = series.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const variant = variantKey && variantKey !== 'standard' ? `-${variantKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
  return `${normalizedSeries}:${issueNumber}${variant}`;
}

function buildSearchTerm(series: string, issueNumber: string): string {
  return `${series} #${issueNumber}`;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function parseGradingCompany(text: string): 'cgc' | 'cbcs' | 'pgx' {
  const t = text.toLowerCase();
  if (t.includes('cbcs')) return 'cbcs';
  if (t.includes('pgx')) return 'pgx';
  return 'cgc';
}

function parseLabelModifier(text: string): 'universal' | 'signature' | 'qualified' | 'restored' {
  const t = text.toLowerCase();
  if (t.includes('signature') || t.includes('ss') || t.includes('signed')) return 'signature';
  if (t.includes('qualified') || t.includes('green')) return 'qualified';
  if (t.includes('restored') || t.includes('purple')) return 'restored';
  return 'universal';
}

export async function fetchGoCollectGradedPrices(
  eq: EquityIdentifier
): Promise<GradedPriceDataPoint[]> {
  const results: GradedPriceDataPoint[] = [];
  try {
    const slug = slugify(`${eq.series} ${eq.issueNumber}`);
    const detailUrl = `https://gocollect.com/comic/${slug}`;

    const pricingEntries = await scrapeGCPrices(detailUrl);

    for (const entry of pricingEntries) {
      if (entry.grade === 'RAW') continue;
      const gradeNum = parseFloat(entry.grade);
      if (isNaN(gradeNum) || gradeNum < 0.5 || gradeNum > 10.0) continue;
      if (entry.price <= 0) continue;

      results.push({
        sourceName: 'gocollect',
        sourceUrl: detailUrl,
        series: eq.series,
        issueNumber: eq.issueNumber,
        variantKey: eq.variantKey || 'standard',
        publisher: eq.publisher || 'Unknown',
        year: eq.year || 0,
        gradingCompany: 'cgc',
        grade: gradeNum,
        labelModifier: 'universal',
        priceUsd: entry.price,
        saleDate: entry.lastSaleDate,
        dataType: 'fmv',
      });
    }

    console.log(`[P0-COLLECTOR] GoCollect: ${results.length} graded prices for ${eq.series} #${eq.issueNumber}`);
  } catch (err: any) {
    console.error(`[P0-COLLECTOR] GoCollect error for ${eq.series} #${eq.issueNumber}: ${err.message}`);
  }
  return results;
}

export async function fetchPCGradedPrices(
  eq: EquityIdentifier
): Promise<GradedPriceDataPoint[]> {
  const results: GradedPriceDataPoint[] = [];
  if (!PC_API_TOKEN) {
    console.warn('[P0-COLLECTOR] PriceCharting: No API token configured');
    return results;
  }

  try {
    const term = buildSearchTerm(eq.series, eq.issueNumber);
    const url = `https://www.pricecharting.com/api/products?t=${PC_API_TOKEN}&q=${encodeURIComponent(term)}&type=comic-books`;

    const response = await rateLimitedFetch(url, 'pricecharting.com', {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return results;

    const data = await response.json();
    const products = data.products || [];

    const gradeMap: [string, number][] = [
      ['cib-price', 9.2],
      ['new-price', 9.4],
      ['graded-price', 9.6],
      ['manual-only-price', 9.8],
      ['bgs-10-price', 10.0],
    ];

    for (const product of products.slice(0, 3)) {
      for (const [key, grade] of gradeMap) {
        const val = product[key];
        if (val && val > 0) {
          const priceUsd = val / 100;
          results.push({
            sourceName: 'pricecharting',
            sourceUrl: `https://www.pricecharting.com/game/${slugify(product['console-name'] || 'comic-books')}/${slugify(product['product-name'] || '')}`,
            series: eq.series,
            issueNumber: eq.issueNumber,
            variantKey: eq.variantKey || 'standard',
            publisher: eq.publisher || 'Unknown',
            year: eq.year || 0,
            gradingCompany: 'cgc',
            grade,
            labelModifier: 'universal',
            priceUsd,
            dataType: 'fmv',
          });
        }
      }
    }

    console.log(`[P0-COLLECTOR] PriceCharting: ${results.length} graded prices for ${eq.series} #${eq.issueNumber}`);
  } catch (err: any) {
    console.error(`[P0-COLLECTOR] PriceCharting error for ${eq.series} #${eq.issueNumber}: ${err.message}`);
  }
  return results;
}

export async function fetchHeritageAuctionPrices(
  eq: EquityIdentifier
): Promise<GradedPriceDataPoint[]> {
  const results: GradedPriceDataPoint[] = [];
  try {
    const term = buildSearchTerm(eq.series, eq.issueNumber);
    const url = `https://comics.ha.com/c/search-results.zx?N=790+231&Ntt=${encodeURIComponent(term)}`;

    const response = await rateLimitedFetch(url, 'comics.ha.com');
    if (!response.ok) return results;

    const html = await response.text();
    const $ = cheerio.load(html);

    $('.search-result-item, .lot-item, [class*="search-result"], [class*="lot"]').each((_, el) => {
      const text = $(el).text();

      const gradeMatch = text.match(/(?:CGC|CBCS|PGX)\s+(\d+\.?\d?)/i);
      const priceMatch = text.match(/\$\s*([\d,]+(?:\.\d{2})?)/);
      const companyMatch = text.match(/(CGC|CBCS|PGX)/i);

      if (gradeMatch && priceMatch) {
        const grade = parseFloat(gradeMatch[1]);
        const price = parseFloat(priceMatch[1].replace(/,/g, ''));
        if (grade >= 0.5 && grade <= 10.0 && price > 0) {
          results.push({
            sourceName: 'heritage_auctions',
            sourceUrl: url,
            series: eq.series,
            issueNumber: eq.issueNumber,
            variantKey: eq.variantKey || 'standard',
            publisher: eq.publisher || 'Unknown',
            year: eq.year || 0,
            gradingCompany: companyMatch ? parseGradingCompany(companyMatch[1]) : 'cgc',
            grade,
            labelModifier: parseLabelModifier(text),
            priceUsd: price,
            dataType: 'auction_sale',
          });
        }
      }
    });

    console.log(`[P0-COLLECTOR] Heritage Auctions: ${results.length} auction prices for ${eq.series} #${eq.issueNumber}`);
  } catch (err: any) {
    if (err.name !== 'AbortError') {
      console.error(`[P0-COLLECTOR] Heritage Auctions error for ${eq.series} #${eq.issueNumber}: ${err.message}`);
    }
  }
  return results;
}

export async function fetchComicConnectPrices(
  eq: EquityIdentifier
): Promise<GradedPriceDataPoint[]> {
  const results: GradedPriceDataPoint[] = [];
  try {
    const term = buildSearchTerm(eq.series, eq.issueNumber);
    const url = `https://www.comicconnect.com/item/search?q=${encodeURIComponent(term)}`;

    const response = await rateLimitedFetch(url, 'comicconnect.com');
    if (!response.ok) return results;

    const html = await response.text();
    const $ = cheerio.load(html);

    $('.item-result, .search-item, [class*="result"], [class*="listing"]').each((_, el) => {
      const text = $(el).text();

      const gradeMatch = text.match(/(?:CGC|CBCS|PGX)\s+(\d+\.?\d?)/i);
      const priceMatch = text.match(/\$\s*([\d,]+(?:\.\d{2})?)/);
      const companyMatch = text.match(/(CGC|CBCS|PGX)/i);

      if (gradeMatch && priceMatch) {
        const grade = parseFloat(gradeMatch[1]);
        const price = parseFloat(priceMatch[1].replace(/,/g, ''));
        if (grade >= 0.5 && grade <= 10.0 && price > 0) {
          results.push({
            sourceName: 'comicconnect',
            sourceUrl: url,
            series: eq.series,
            issueNumber: eq.issueNumber,
            variantKey: eq.variantKey || 'standard',
            publisher: eq.publisher || 'Unknown',
            year: eq.year || 0,
            gradingCompany: companyMatch ? parseGradingCompany(companyMatch[1]) : 'cgc',
            grade,
            labelModifier: parseLabelModifier(text),
            priceUsd: price,
            dataType: 'auction_sale',
          });
        }
      }
    });

    console.log(`[P0-COLLECTOR] ComicConnect: ${results.length} auction prices for ${eq.series} #${eq.issueNumber}`);
  } catch (err: any) {
    if (err.name !== 'AbortError') {
      console.error(`[P0-COLLECTOR] ComicConnect error for ${eq.series} #${eq.issueNumber}: ${err.message}`);
    }
  }
  return results;
}

export function getOverstreetReference(
  eq: EquityIdentifier
): GradedPriceDataPoint[] {
  const OVERSTREET_REFERENCES: Record<string, Record<string, { grade: number; price: number }[]>> = {
    'action comics': {
      '1': [
        { grade: 9.0, price: 3500000 },
        { grade: 8.0, price: 2000000 },
        { grade: 6.0, price: 800000 },
        { grade: 4.0, price: 350000 },
        { grade: 2.0, price: 150000 },
      ],
      '252': [
        { grade: 9.8, price: 300000 },
        { grade: 9.6, price: 150000 },
        { grade: 9.4, price: 75000 },
      ],
    },
    'amazing fantasy': {
      '15': [
        { grade: 9.0, price: 1500000 },
        { grade: 8.0, price: 800000 },
        { grade: 6.0, price: 300000 },
        { grade: 4.0, price: 120000 },
        { grade: 2.0, price: 50000 },
      ],
    },
    'detective comics': {
      '27': [
        { grade: 9.0, price: 3000000 },
        { grade: 8.0, price: 1800000 },
        { grade: 6.0, price: 700000 },
        { grade: 4.0, price: 300000 },
      ],
    },
    'amazing spider-man': {
      '1': [
        { grade: 9.8, price: 1200000 },
        { grade: 9.6, price: 600000 },
        { grade: 9.4, price: 350000 },
        { grade: 9.0, price: 150000 },
      ],
      '129': [
        { grade: 9.8, price: 120000 },
        { grade: 9.6, price: 50000 },
        { grade: 9.4, price: 25000 },
      ],
      '300': [
        { grade: 9.8, price: 15000 },
        { grade: 9.6, price: 5000 },
        { grade: 9.4, price: 2500 },
      ],
    },
    'incredible hulk': {
      '181': [
        { grade: 9.8, price: 150000 },
        { grade: 9.6, price: 60000 },
        { grade: 9.4, price: 30000 },
        { grade: 9.0, price: 15000 },
      ],
    },
    'x-men': {
      '1': [
        { grade: 9.8, price: 800000 },
        { grade: 9.6, price: 350000 },
        { grade: 9.4, price: 175000 },
      ],
      '94': [
        { grade: 9.8, price: 80000 },
        { grade: 9.6, price: 30000 },
        { grade: 9.4, price: 15000 },
      ],
    },
    'new mutants': {
      '98': [
        { grade: 9.8, price: 8000 },
        { grade: 9.6, price: 3000 },
        { grade: 9.4, price: 1500 },
      ],
    },
  };

  const seriesKey = eq.series.toLowerCase();
  const issueData = OVERSTREET_REFERENCES[seriesKey]?.[eq.issueNumber];
  if (!issueData) return [];

  return issueData.map(entry => ({
    sourceName: 'overstreet',
    sourceUrl: 'https://www.overstreetprices.com',
    series: eq.series,
    issueNumber: eq.issueNumber,
    variantKey: eq.variantKey || 'standard',
    publisher: eq.publisher || 'Unknown',
    year: eq.year || 0,
    gradingCompany: 'cgc' as const,
    grade: entry.grade,
    labelModifier: 'universal' as const,
    priceUsd: entry.price,
    dataType: 'guide_value' as const,
  }));
}

async function routeThroughSwordShield(dataPoint: GradedPriceDataPoint): Promise<string | null> {
  try {
    const equityKey = buildEquityKey(dataPoint.series, dataPoint.issueNumber, dataPoint.variantKey);

    const rawFactId = await ingest({
      sourceType: dataPoint.sourceName,
      sourceId: `${equityKey}:${dataPoint.gradingCompany}:${dataPoint.grade}`,
      sourceUrl: dataPoint.sourceUrl,
      factType: 'graded_price',
      payload: {
        series: dataPoint.series,
        issueNumber: dataPoint.issueNumber,
        variantKey: dataPoint.variantKey,
        publisher: dataPoint.publisher,
        year: dataPoint.year,
        gradingCompany: dataPoint.gradingCompany,
        grade: dataPoint.grade,
        labelModifier: dataPoint.labelModifier,
        priceUsd: dataPoint.priceUsd,
        saleDate: dataPoint.saleDate || null,
        dataType: dataPoint.dataType,
      },
    });

    const claimId = await normalize({
      rawFactId,
      claimType: 'graded_price',
      normalizedKey: `${equityKey}:graded_price:${dataPoint.gradingCompany}:${dataPoint.grade}`,
      normalizedPayload: {
        equityKey,
        series: dataPoint.series,
        issueNumber: dataPoint.issueNumber,
        variantKey: dataPoint.variantKey,
        publisher: dataPoint.publisher,
        year: dataPoint.year,
        gradingCompany: dataPoint.gradingCompany,
        grade: dataPoint.grade,
        labelModifier: dataPoint.labelModifier,
        priceUsd: dataPoint.priceUsd,
        saleDate: dataPoint.saleDate || null,
        dataType: dataPoint.dataType,
        sourceName: dataPoint.sourceName,
        sourceUrl: dataPoint.sourceUrl,
      },
      confidence: dataPoint.dataType === 'auction_sale' ? 0.95 : dataPoint.dataType === 'fmv' ? 0.85 : 0.7,
    });

    await pool.query(
      `INSERT INTO graded_price_claims 
       (raw_fact_id, source_name, source_url, series, issue_number, variant_key, publisher, year,
        grading_company, grade, label_modifier, price_usd, sale_date, data_type, claim_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'validated')
       ON CONFLICT DO NOTHING`,
      [
        rawFactId,
        dataPoint.sourceName,
        dataPoint.sourceUrl,
        dataPoint.series,
        dataPoint.issueNumber,
        dataPoint.variantKey || 'standard',
        dataPoint.publisher,
        dataPoint.year || null,
        dataPoint.gradingCompany,
        dataPoint.grade,
        dataPoint.labelModifier,
        dataPoint.priceUsd,
        dataPoint.saleDate || null,
        dataPoint.dataType,
      ]
    );

    return claimId;
  } catch (err: any) {
    console.error(`[P0-COLLECTOR] Sword→Shield routing error: ${err.message}`);
    return null;
  }
}

export async function collectGradedPricesForEquity(
  eq: EquityIdentifier
): Promise<CollectionResult> {
  const equityKey = buildEquityKey(eq.series, eq.issueNumber, eq.variantKey);
  const bySource: Record<string, number> = {};
  const errors: string[] = [];
  let totalCollected = 0;

  const sources: Array<{ name: string; fetcher: () => Promise<GradedPriceDataPoint[]> }> = [
    { name: 'gocollect', fetcher: () => fetchGoCollectGradedPrices(eq) },
    { name: 'pricecharting', fetcher: () => fetchPCGradedPrices(eq) },
    { name: 'heritage_auctions', fetcher: () => fetchHeritageAuctionPrices(eq) },
    { name: 'comicconnect', fetcher: () => fetchComicConnectPrices(eq) },
    { name: 'overstreet', fetcher: async () => getOverstreetReference(eq) },
  ];

  for (const source of sources) {
    try {
      const dataPoints = await source.fetcher();
      bySource[source.name] = 0;

      for (const dp of dataPoints) {
        const claimId = await routeThroughSwordShield(dp);
        if (claimId) {
          bySource[source.name]!++;
          totalCollected++;
        }
      }
    } catch (err: any) {
      const msg = `${source.name}: ${err.message}`;
      errors.push(msg);
      console.error(`[P0-COLLECTOR] Source failure — ${msg}`);
    }
  }

  console.log(`[P0-COLLECTOR] Collected ${totalCollected} graded prices for ${equityKey} from ${Object.keys(bySource).length} sources`);
  return { equityKey, totalCollected, bySource, errors };
}

export async function collectGradedPricesBatch(
  equities: EquityIdentifier[]
): Promise<{ total: number; byEquity: Record<string, number>; errors: number }> {
  let total = 0;
  let errorCount = 0;
  const byEquity: Record<string, number> = {};

  for (const eq of equities) {
    try {
      const result = await collectGradedPricesForEquity(eq);
      byEquity[result.equityKey] = result.totalCollected;
      total += result.totalCollected;
      if (result.errors.length > 0) errorCount += result.errors.length;
    } catch (err: any) {
      errorCount++;
      console.error(`[P0-COLLECTOR] Batch error for ${eq.series} #${eq.issueNumber}: ${err.message}`);
    }
  }

  console.log(`[P0-COLLECTOR] Batch complete: ${total} prices from ${equities.length} equities, ${errorCount} errors`);
  return { total, byEquity, errors: errorCount };
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
