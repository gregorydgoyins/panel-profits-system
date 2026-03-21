import * as cheerio from 'cheerio';
import { CoverCandidate, PricingEntry } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const gocollectAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, publisher: defaultPub } = config.config;

    if (!searchTerms || searchTerms.length === 0) return [];

    const idx = offsetTracker.get(config.id) || 0;
    const termsToQuery = Math.min(4, searchTerms.length);

    for (let t = 0; t < termsToQuery; t++) {
      const term = searchTerms[(idx + t) % searchTerms.length];
      try {
        const page = Math.floor((idx + t) / searchTerms.length) + 1;
        const url = `https://gocollect.com/comics?q=${encodeURIComponent(term)}&page=${page}`;

        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) continue;

        const html = await response.text();
        const $ = cheerio.load(html);

        $('a[href*="/comic/"], .comic-card, .search-result').each((i, el) => {
          if (candidates.length >= batchSize) return false;

          const link = $(el).is('a') ? $(el) : $(el).find('a').first();
          const href = link.attr('href') || '';
          const img = $(el).find('img').first();
          const imgSrc = img.attr('src') || img.attr('data-src') || '';
          const titleText = img.attr('alt') || link.text().trim() || '';

          if (!imgSrc || imgSrc.includes('placeholder') || !titleText) return;

          const parsed = parseGCTitle(titleText);
          if (!parsed) return;

          const fullImg = imgSrc.startsWith('http') ? imgSrc : `https://gocollect.com${imgSrc}`;
          const fullLink = href.startsWith('http') ? href : `https://gocollect.com${href}`;

          candidates.push({
            title: parsed.series,
            issueNumber: parsed.issue,
            publisher: defaultPub || parsed.publisher,
            year: parsed.year || 2000,
            variant: parsed.variant,
            imageUrl: fullImg,
            sourceId: config.id,
            sourceUrl: fullLink,
          });
        });

        await sleep(1500);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error(`[GC:${config.id}] ${err.message}`);
        }
      }
    }
    offsetTracker.set(config.id, idx + termsToQuery);
    return candidates;
  },
};

export async function scrapeGCPrices(detailUrl: string): Promise<PricingEntry[]> {
  const entries: PricingEntry[] = [];
  try {
    const response = await fetch(detailUrl, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return entries;

    const html = await response.text();
    const $ = cheerio.load(html);

    $('tr, .grade-row, .price-row, [data-grade]').each((_, el) => {
      const text = $(el).text();
      const gradeMatch = text.match(/(\d+\.?\d?)\s*(?:grade|cgc|cbcs)?/i);
      const priceMatch = text.match(/\$\s*([\d,]+\.?\d{0,2})/);
      if (gradeMatch && priceMatch) {
        const grade = gradeMatch[1];
        const price = parseFloat(priceMatch[1].replace(/,/g, ''));
        if (price > 0 && parseFloat(grade) >= 0.5 && parseFloat(grade) <= 10.0) {
          entries.push({ grade, price, source: 'gocollect' });
        }
      }
    });

    const rawMatch = html.match(/raw[^$]*\$\s*([\d,]+\.?\d{0,2})/i);
    if (rawMatch) {
      entries.push({ grade: 'RAW', price: parseFloat(rawMatch[1].replace(/,/g, '')), source: 'gocollect' });
    }
  } catch {}
  return entries;
}

function parseGCTitle(title: string): { series: string; issue: string; publisher: string; year?: number; variant?: string } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;

  const issueMatch = title.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';

  const variantMatch = title.match(/\(([^)]*(?:variant|cover|edition|newsstand|ratio|virgin|foil|sketch|sdcc|nycc)[^)]*)\)/i);
  const variant = variantMatch ? variantMatch[1] : undefined;

  let series = title
    .replace(/#\d+[\w]*/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (series.length < 2 || series.length > 120) return null;

  const publisher = detectPub(series + ' ' + title);
  return { series, issue, publisher, year, variant };
}

function detectPub(text: string): string {
  const t = text.toLowerCase();
  if (/marvel|spider.?man|x.?men|avengers|hulk|iron.?man|captain.?america|thor|wolverine|deadpool|venom/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder.?woman|flash|green.?lantern|justice|aquaman|nightwing|harley/.test(t)) return 'DC Comics';
  if (/image|spawn|walking.?dead|invincible|saga/.test(t)) return 'Image Comics';
  if (/dark.?horse|hellboy/.test(t)) return 'Dark Horse';
  if (/idw|transformers|tmnt/.test(t)) return 'IDW';
  if (/boom/.test(t)) return 'BOOM! Studios';
  if (/dynamite/.test(t)) return 'Dynamite';
  if (/valiant/.test(t)) return 'Valiant';
  return 'Independent';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
