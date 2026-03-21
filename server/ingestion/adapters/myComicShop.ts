import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const myComicShopAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, tids, publisher: defaultPub } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (searchTerms && searchTerms.length > 0) {
      const term = searchTerms[idx % searchTerms.length];
      try {
        const url = `https://www.mycomicshop.com/search?q=${encodeURIComponent(term)}&Aession=`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractMCSComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2500);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[MCS:${config.id}] ${err.message}`);
      }
    }

    if (tids && tids.length > 0 && candidates.length < batchSize) {
      const tid = tids[idx % tids.length];
      try {
        const url = `https://www.mycomicshop.com/search?TID=${tid}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractMCSComics($, candidates, batchSize, config, defaultPub);
        }
        await sleep(2500);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[MCS:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractMCSComics($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('.product-image, .listing, .item-row, tr[class*="item"], .issue-row').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const img = $(el).find('img').first();
    const src = img.attr('src') || img.attr('data-src') || '';
    if (!src || src.includes('spacer') || src.includes('no-image') || src.includes('placeholder')) return;

    const titleEl = $(el).find('.title, .product-name, a[href*="search"]').first();
    const title = titleEl.text().trim() || img.attr('alt') || '';
    if (!title || title.length < 3) return;

    const link = titleEl.is('a') ? titleEl.attr('href') : $(el).find('a').first().attr('href');

    const parsed = parseMCSTitle(title);
    if (!parsed) return;

    const priceEl = $(el).find('.price, .item-price, .our-price').first();
    const priceText = priceEl.text();
    const pricing: PricingEntry[] = [];
    const priceMatch = priceText.match(/\$\s*([\d,]+\.?\d{0,2})/);
    if (priceMatch) {
      const gradeMatch = $(el).text().match(/(NM|VF|FN|VG|GD|FR|PR|CGC\s*\d+\.?\d?)/i);
      const grade = gradeMatch ? normalizeGrade(gradeMatch[1]) : 'RAW';
      pricing.push({ grade, price: parseFloat(priceMatch[1].replace(/,/g, '')), source: 'mycomicshop' });
    }

    const fullImg = src.startsWith('http') ? src : `https://www.mycomicshop.com${src}`;
    const fullLink = link ? (link.startsWith('http') ? link : `https://www.mycomicshop.com${link}`) : config.baseUrl;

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

function normalizeGrade(grade: string): string {
  const g = grade.toUpperCase().trim();
  if (g.startsWith('CGC')) return g.replace(/CGC\s*/i, '');
  const gradeMap: Record<string, string> = {
    NM: '9.4', 'NM+': '9.6', 'NM-': '9.2', VF: '8.0', 'VF+': '8.5', 'VF-': '7.5',
    FN: '6.0', 'FN+': '6.5', 'FN-': '5.5', VG: '4.0', 'VG+': '4.5', 'VG-': '3.5',
    GD: '2.0', 'GD+': '2.5', 'GD-': '1.5', FR: '1.0', PR: '0.5',
  };
  return gradeMap[g] || 'RAW';
}

function parseMCSTitle(title: string): { series: string; issue: string; year?: number; variant?: string } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;
  const issueMatch = title.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';
  const variantMatch = title.match(/\(([^)]*(?:variant|cover|edition|printing|newsstand)[^)]*)\)/i);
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
