import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const comicBookRealmAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, publisherIds, publisher: defaultPub } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (searchTerms && searchTerms.length > 0) {
      const term = searchTerms[idx % searchTerms.length];
      try {
        const url = `https://comicbookrealm.com/report/search?query=${encodeURIComponent(term)}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractCBRComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[CBR:${config.id}] ${err.message}`);
      }
    }

    if (publisherIds && publisherIds.length > 0 && candidates.length < batchSize) {
      const pubId = publisherIds[idx % publisherIds.length];
      const page = Math.floor(idx / publisherIds.length) + 1;
      try {
        const url = `https://comicbookrealm.com/report/publisher/${pubId}?page=${page}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractCBRComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[CBR:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractCBRComics($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('a[href*="/report/"], .comic-item, .search-result, tr').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const img = $(el).find('img').first();
    const src = img.attr('src') || img.attr('data-src') || '';
    if (!src || src.includes('placeholder') || src.includes('no-image') || src.includes('spacer')) return;

    const link = $(el).is('a') ? $(el).attr('href') : $(el).find('a').first().attr('href');
    const title = img.attr('alt') || $(el).find('a').first().text().trim() || '';
    if (!title || title.length < 3) return;

    const parsed = parseCBRTitle(title);
    if (!parsed) return;

    const priceText = $(el).find('.price, .value, td:last-child').text();
    const pricing: PricingEntry[] = [];
    const priceMatch = priceText.match(/\$\s*([\d,]+\.?\d{0,2})/);
    if (priceMatch) {
      pricing.push({ grade: 'RAW', price: parseFloat(priceMatch[1].replace(/,/g, '')), source: 'comicbookrealm' });
    }

    const fullImg = src.startsWith('http') ? src : `https://comicbookrealm.com${src}`;
    const fullLink = link ? (link.startsWith('http') ? link : `https://comicbookrealm.com${link}`) : config.baseUrl;

    candidates.push({
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: defaultPub || detectPub(title),
      year: parsed.year || 2000,
      variant: parsed.variant,
      imageUrl: fullImg,
      sourceId: config.id,
      sourceUrl: fullLink,
      pricingData: pricing.length > 0 ? pricing : undefined,
    });
  });
}

function parseCBRTitle(title: string): { series: string; issue: string; year?: number; variant?: string } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;
  const issueMatch = title.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';
  const variantMatch = title.match(/\(([^)]*(?:variant|cover|edition|printing)[^)]*)\)/i);
  const variant = variantMatch ? variantMatch[1] : undefined;
  let series = title.replace(/#\d+[\w]*/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (series.length < 2 || series.length > 120) return null;
  return { series, issue, year, variant };
}

function detectPub(text: string): string {
  const t = text.toLowerCase();
  if (/marvel|spider|x-men|avenger|hulk|iron.?man/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder.?woman|flash|green.?lantern/.test(t)) return 'DC Comics';
  if (/image|spawn|walking.?dead/.test(t)) return 'Image Comics';
  if (/dark.?horse/.test(t)) return 'Dark Horse';
  if (/idw/.test(t)) return 'IDW';
  return 'Independent';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
