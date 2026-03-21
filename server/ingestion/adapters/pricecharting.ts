import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const queryTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const pricechartingAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms } = config.config;

    if (!searchTerms || searchTerms.length === 0 || !API_TOKEN) return [];

    const idx = queryTracker.get(config.id) || 0;
    const isHighPriority = config.priority >= 90;
    const termsToQuery = Math.min(isHighPriority ? 10 : 6, searchTerms.length);

    for (let t = 0; t < termsToQuery; t++) {
      const term = searchTerms[(idx + t) % searchTerms.length];
      try {
        const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(term)}&type=comic-books`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'PanelProfits-Ingestion/2.0', Accept: 'application/json' },
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) continue;
        const data = await response.json();
        const products = data.products || [];

        const batch = products.slice(0, Math.ceil(batchSize / termsToQuery));
        const results = await Promise.allSettled(
          batch.map(p => processProduct(p, config))
        );
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value) candidates.push(r.value);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error(`[PC:${config.id}] ${err.message}`);
        }
      }
    }
    queryTracker.set(config.id, idx + termsToQuery);

    return candidates;
  },
};

async function processProduct(product: any, config: SourceConfig): Promise<CoverCandidate | null> {
  const name = product['product-name'] || '';
  const consoleName = product['console-name'] || '';

  const parsed = parseProductName(name, consoleName);
  if (!parsed) return null;

  const coverUrl = await scrapeCoverImage(name, consoleName);
  if (!coverUrl) return null;

  const pricing = extractPricing(product);

  return {
    title: parsed.series,
    issueNumber: parsed.issue,
    publisher: parsed.publisher,
    year: parsed.year,
    variant: parsed.variant,
    imageUrl: coverUrl,
    sourceId: config.id,
    sourceUrl: `https://www.pricecharting.com/game/${slugify(consoleName)}/${slugify(name)}`,
    pricingData: pricing,
  };
}

function parseProductName(name: string, consoleName: string): {
  series: string; issue: string; publisher: string; year: number; variant?: string;
} | null {
  const seriesMatch = consoleName.match(/^Comic Books\s+(.+)$/i);
  const series = seriesMatch ? seriesMatch[1] : consoleName.replace(/^Comic Books\s*/i, '');

  const issueMatch = name.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';

  const yearMatch = name.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : 0;

  let variant: string | undefined;
  const variantPatterns = [
    /\[([^\]]+)\]/,
    /\(([^)]*variant[^)]*)\)/i,
    /\(([^)]*cover[^)]*)\)/i,
    /\(([^)]*edition[^)]*)\)/i,
    /\(([^)]*newsstand[^)]*)\)/i,
    /\(([^)]*ratio[^)]*)\)/i,
    /\(([^)]*incentive[^)]*)\)/i,
    /\(([^)]*exclusive[^)]*)\)/i,
    /\(([^)]*virgin[^)]*)\)/i,
    /\(([^)]*foil[^)]*)\)/i,
    /\(([^)]*sketch[^)]*)\)/i,
    /\(([^)]*sdcc[^)]*)\)/i,
    /\(([^)]*nycc[^)]*)\)/i,
    /\(([^)]*convention[^)]*)\)/i,
    /\(([^)]*2nd\s*print[^)]*)\)/i,
    /\(([^)]*3rd\s*print[^)]*)\)/i,
    /\(([^)]*second\s*print[^)]*)\)/i,
    /\(([^)]*lenticular[^)]*)\)/i,
    /\(([^)]*hologram[^)]*)\)/i,
    /\(([^)]*chromium[^)]*)\)/i,
    /\(([^)]*glow[^)]*)\)/i,
    /\b(1:\d+\s*variant)\b/i,
  ];
  for (const pat of variantPatterns) {
    const m = name.match(pat);
    if (m) { variant = m[1]; break; }
  }

  const publisher = detectPublisher(series, name);
  if (!series || year < 1938 || year > 2025) return null;

  return { series, issue, publisher, year, variant };
}

function detectPublisher(series: string, name: string): string {
  const text = `${series} ${name}`.toLowerCase();
  const publishers: [string, string[]][] = [
    ['Marvel', ['marvel', 'spider-man', 'x-men', 'avengers', 'hulk', 'iron man', 'captain america', 'thor', 'fantastic four', 'wolverine', 'deadpool', 'venom', 'daredevil', 'moon knight', 'ghost rider', 'silver surfer', 'punisher', 'blade', 'doctor strange', 'black panther', 'ms marvel', 'guardians', 'eternals']],
    ['DC Comics', ['dc', 'batman', 'superman', 'wonder woman', 'flash', 'green lantern', 'justice league', 'aquaman', 'nightwing', 'action comics', 'detective comics', 'teen titans', 'doom patrol', 'swamp thing', 'harley quinn', 'catwoman', 'batgirl', 'shazam']],
    ['Image Comics', ['image', 'spawn', 'walking dead', 'invincible', 'saga', 'savage dragon', 'witchblade', 'darkness']],
    ['Dark Horse', ['dark horse', 'hellboy', 'sin city', 'conan']],
    ['IDW', ['idw', 'transformers', 'teenage mutant ninja', 'tmnt', 'sonic']],
    ['Archie', ['archie', 'jughead', 'betty', 'veronica', 'sabrina']],
    ['Valiant', ['valiant', 'x-o manowar', 'harbinger', 'bloodshot']],
    ['EC Comics', ['tales from the crypt', 'vault of horror', 'haunt of fear', 'weird science', 'weird fantasy']],
  ];
  for (const [pub, keywords] of publishers) {
    if (keywords.some((k) => text.includes(k))) return pub;
  }
  return 'Independent';
}

async function scrapeCoverImage(name: string, consoleName: string): Promise<string | null> {
  try {
    const slug = slugify(name);
    const consoleSlug = slugify(consoleName);
    const url = `https://www.pricecharting.com/game/${consoleSlug}/${slug}`;

    const response = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return null;

    const html = await response.text();
    const $ = cheerio.load(html);

    const selectors = [
      '#product_image img', '.product-image img', '#game_image',
      '.cover img', 'img[src*="pricecharting.com/game"]',
      'img[src*="images.pricecharting"]', '#main img[src*="comic"]',
    ];

    for (const sel of selectors) {
      const img = $(sel).first();
      const src = img.attr('src') || img.attr('data-src');
      if (src && !src.includes('placeholder') && !src.includes('no-image') && !src.includes('loading')) {
        return src.startsWith('http') ? src : `https://www.pricecharting.com${src}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function extractPricing(product: any): PricingEntry[] {
  const entries: PricingEntry[] = [];
  const gradeMap: [string, string][] = [
    ['loose-price', 'RAW'],
    ['condition-17-price', '4.0'],
    ['condition-18-price', '6.0'],
    ['condition-19-price', '8.0'],
    ['condition-20-price', '9.2'],
    ['condition-21-price', '9.8'],
  ];

  for (const [key, grade] of gradeMap) {
    const val = product[key];
    if (val && val > 0) {
      entries.push({
        grade,
        price: val / 100,
        source: 'pricecharting',
        salesVolume: product['sales-volume'] ? parseInt(product['sales-volume']) : undefined,
      });
    }
  }
  return entries;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
