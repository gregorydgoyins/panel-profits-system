import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const comicsPriceGuideAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, publisherSlugs, publisher: defaultPub } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (searchTerms && searchTerms.length > 0) {
      const term = searchTerms[idx % searchTerms.length];
      try {
        const url = `https://comicspriceguide.com/search?q=${encodeURIComponent(term)}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractCPGComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[CPG:${config.id}] ${err.message}`);
      }
    }

    if (publisherSlugs && publisherSlugs.length > 0 && candidates.length < batchSize) {
      const slug = publisherSlugs[idx % publisherSlugs.length];
      const page = Math.floor(idx / publisherSlugs.length) + 1;
      try {
        const url = `https://comicspriceguide.com/publishers/${slug}?page=${page}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractCPGComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2000);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[CPG:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractCPGComics($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('a[href*="/titles/"], .comic-result, .issue-listing, tr[class*="issue"]').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const img = $(el).find('img').first();
    const src = img.attr('src') || img.attr('data-src') || '';
    if (!src || src.includes('placeholder') || src.includes('no-image')) return;

    const link = $(el).is('a') ? $(el).attr('href') : $(el).find('a').first().attr('href');
    const title = img.attr('alt') || $(el).find('a').first().text().trim() || '';
    if (!title || title.length < 3) return;

    const parsed = parseCPGTitle(title);
    if (!parsed) return;

    const pricing: PricingEntry[] = [];
    $(el).find('td, .price-cell, .value').each((_, priceEl) => {
      const text = $(priceEl).text();
      const priceMatch = text.match(/\$\s*([\d,]+\.?\d{0,2})/);
      if (priceMatch) {
        pricing.push({ grade: 'RAW', price: parseFloat(priceMatch[1].replace(/,/g, '')), source: 'comicspriceguide' });
      }
    });

    const fullImg = src.startsWith('http') ? src : `https://comicspriceguide.com${src}`;
    const fullLink = link ? (link.startsWith('http') ? link : `https://comicspriceguide.com${link}`) : config.baseUrl;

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

function parseCPGTitle(title: string): { series: string; issue: string; year?: number; variant?: string } | null {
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
  if (/marvel|spider|x-men|avenger|hulk/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder.?woman|flash/.test(t)) return 'DC Comics';
  if (/image|spawn|walking.?dead/.test(t)) return 'Image Comics';
  if (/dark.?horse/.test(t)) return 'Dark Horse';
  if (/idw/.test(t)) return 'IDW';
  return 'Independent';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
