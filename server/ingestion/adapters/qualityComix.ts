import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const qualityComixAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, seriesSlugs, publisher: defaultPub } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (seriesSlugs && seriesSlugs.length > 0) {
      const slug = seriesSlugs[idx % seriesSlugs.length];
      try {
        const url = `https://www.qualitycomix.com/comic-price-guide/${slug}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractQCComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[QC:${config.id}] ${err.message}`);
      }
    }

    if (searchTerms && searchTerms.length > 0 && candidates.length < batchSize) {
      const term = searchTerms[idx % searchTerms.length];
      try {
        const url = `https://www.qualitycomix.com/search?q=${encodeURIComponent(term)}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractQCComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[QC:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractQCComics($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('a[href*="comic-price-guide"], .comic-item, .product-card, .issue-card').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const img = $(el).find('img').first();
    const src = img.attr('src') || img.attr('data-src') || '';
    if (!src || src.includes('placeholder') || src.includes('no-image')) return;

    const title = img.attr('alt') || $(el).find('.title, h3, h4').first().text().trim() || '';
    if (!title || title.length < 3) return;

    const link = $(el).is('a') ? $(el).attr('href') : $(el).find('a').first().attr('href');

    const parsed = parseQCTitle(title);
    if (!parsed) return;

    const pricing: PricingEntry[] = [];
    $(el).find('.price, .value, span:contains("$")').each((_, priceEl) => {
      const text = $(priceEl).text();
      const match = text.match(/\$\s*([\d,]+\.?\d{0,2})/);
      if (match) {
        pricing.push({ grade: 'RAW', price: parseFloat(match[1].replace(/,/g, '')), source: 'qualitycomix' });
      }
    });

    const fullImg = src.startsWith('http') ? src : `https://www.qualitycomix.com${src}`;
    const fullLink = link ? (link.startsWith('http') ? link : `https://www.qualitycomix.com${link}`) : config.baseUrl;

    candidates.push({
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: defaultPub || detectPub(title),
      year: parsed.year || 1965,
      variant: parsed.variant,
      imageUrl: fullImg,
      sourceId: config.id,
      sourceUrl: fullLink,
      pricingData: pricing.length > 0 ? pricing : undefined,
    });
  });
}

function parseQCTitle(title: string): { series: string; issue: string; year?: number; variant?: string } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;
  const issueMatch = title.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';
  let series = title.replace(/#\d+[\w]*/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (series.length < 2 || series.length > 120) return null;
  return { series, issue, year };
}

function detectPub(text: string): string {
  const t = text.toLowerCase();
  if (/marvel|spider|x-men|avenger|hulk|iron.?man/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder.?woman|flash|detective/.test(t)) return 'DC Comics';
  if (/ec|tales from|vault of|weird science/.test(t)) return 'EC Comics';
  if (/timely/.test(t)) return 'Timely';
  if (/fawcett|captain marvel/.test(t)) return 'Fawcett';
  return 'Independent';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
