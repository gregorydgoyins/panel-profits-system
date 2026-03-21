import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const heritageAuctionsAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, categories, publisher: defaultPub } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (searchTerms && searchTerms.length > 0) {
      const term = searchTerms[idx % searchTerms.length];
      const page = Math.floor(idx / searchTerms.length) + 1;
      try {
        const url = `https://comics.ha.com/c/search-results.zx?N=790+231+4294948890&Ntt=${encodeURIComponent(term)}&Ntp=${page}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractHAComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[HA:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractHAComics($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('.search-item, .lot-item, .product-card, a[href*="itm/"]').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const img = $(el).find('img').first();
    const src = img.attr('src') || img.attr('data-src') || '';
    if (!src || src.includes('placeholder') || src.includes('no-image')) return;

    const titleEl = $(el).find('.lot-title, .item-title, h3, .title').first();
    const title = titleEl.text().trim() || img.attr('alt') || '';
    if (!title || title.length < 3) return;

    const link = $(el).is('a') ? $(el).attr('href') : $(el).find('a').first().attr('href');

    const parsed = parseHATitle(title);
    if (!parsed) return;

    const pricing: PricingEntry[] = [];
    const priceEl = $(el).find('.lot-price, .price, .hammer-price, .winning-bid').first();
    const priceText = priceEl.text();
    const priceMatch = priceText.match(/\$\s*([\d,]+\.?\d{0,2})/);
    if (priceMatch) {
      const gradeMatch = title.match(/CGC\s*(\d+\.?\d?)|CBCS\s*(\d+\.?\d?)/i);
      const grade = gradeMatch ? (gradeMatch[1] || gradeMatch[2]) : 'RAW';
      pricing.push({
        grade,
        price: parseFloat(priceMatch[1].replace(/,/g, '')),
        source: 'heritage-auctions',
      });
    }

    const fullImg = src.startsWith('http') ? src : `https://comics.ha.com${src}`;
    const fullLink = link ? (link.startsWith('http') ? link : `https://comics.ha.com${link}`) : config.baseUrl;

    candidates.push({
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: defaultPub || detectPub(title),
      year: parsed.year || 1960,
      variant: parsed.variant,
      imageUrl: fullImg,
      sourceId: config.id,
      sourceUrl: fullLink,
      pricingData: pricing.length > 0 ? pricing : undefined,
    });
  });
}

function parseHATitle(title: string): { series: string; issue: string; year?: number; variant?: string } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;
  const issueMatch = title.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';
  const gradeMatch = title.match(/CGC\s*[\d.]+|CBCS\s*[\d.]+/i);
  const variant = gradeMatch ? gradeMatch[0] : undefined;
  let series = title
    .replace(/#\d+[\w]*/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/CGC\s*[\d.]+/gi, '')
    .replace(/CBCS\s*[\d.]+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (series.length < 2 || series.length > 150) return null;
  return { series, issue, year, variant };
}

function detectPub(text: string): string {
  const t = text.toLowerCase();
  if (/marvel|spider|x-men|avenger|hulk|iron.?man|captain|thor|fantastic|wolverine/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder.?woman|flash|green.?lantern|action.?comics|detective.?comics/.test(t)) return 'DC Comics';
  if (/timely/.test(t)) return 'Timely';
  if (/fawcett/.test(t)) return 'Fawcett';
  if (/ec/.test(t)) return 'EC Comics';
  if (/dell/.test(t)) return 'Dell';
  if (/gold.?key/.test(t)) return 'Gold Key';
  return 'Independent';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
