import * as cheerio from 'cheerio';
import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const leagueOfComicGeeksAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { publishers, dateRanges, searchTerms } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (searchTerms && searchTerms.length > 0) {
      const term = searchTerms[idx % searchTerms.length];
      try {
        const url = `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(term)}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractComics($, candidates, batchSize, config);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[LOCG:${config.id}] ${err.message}`);
      }
    }

    if (publishers && publishers.length > 0 && candidates.length < batchSize) {
      const pub = publishers[idx % publishers.length];
      try {
        const page = Math.floor(idx / (publishers?.length || 1)) + 1;
        const url = `https://leagueofcomicgeeks.com/comics/${pub.toLowerCase().replace(/\s+/g, '-')}?page=${page}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractComics($, candidates, batchSize, config);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[LOCG:${config.id}] ${err.message}`);
      }
    }

    if (dateRanges && dateRanges.length > 0 && candidates.length < batchSize) {
      const dateRange = dateRanges[idx % dateRanges.length];
      try {
        const url = `https://leagueofcomicgeeks.com/comics/new-comics/${dateRange}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractComics($, candidates, batchSize, config);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[LOCG:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractComics($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig) {
  const selectors = [
    '.comic-cell', '.comic-item', '.search-result', 'li[data-comic]',
    'a[href*="/comic/"]', '.comic-cover-art',
  ];

  for (const sel of selectors) {
    $(sel).each((i, el) => {
      if (candidates.length >= batchSize) return false;

      const img = $(el).find('img').first();
      const imgSrc = img.attr('src') || img.attr('data-src') || img.attr('data-original') || '';
      if (!imgSrc || imgSrc.includes('placeholder')) return;

      const titleEl = $(el).find('.title, .comic-title, h3, h4, .name').first();
      let title = titleEl.text().trim() || img.attr('alt') || '';
      if (!title || title.length < 3) return;

      const link = $(el).is('a') ? $(el).attr('href') : $(el).find('a').first().attr('href');
      const fullLink = link ? (link.startsWith('http') ? link : `https://leagueofcomicgeeks.com${link}`) : '';
      const fullImg = imgSrc.startsWith('http') ? imgSrc : `https://leagueofcomicgeeks.com${imgSrc}`;

      const s3Match = imgSrc.match(/s3\.amazonaws\.com\/comicgeeks/);
      const finalImg = s3Match ? imgSrc : fullImg;

      const parsed = parseLOCGTitle(title);
      if (!parsed) return;

      const pubEl = $(el).find('.publisher, .pub').first();
      const publisher = pubEl.text().trim() || detectPublisher(parsed.series);

      candidates.push({
        title: parsed.series,
        issueNumber: parsed.issue,
        publisher,
        year: parsed.year || 2020,
        variant: parsed.variant,
        imageUrl: finalImg,
        sourceId: config.id,
        sourceUrl: fullLink || `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(title)}`,
      });
    });
    if (candidates.length >= batchSize) break;
  }
}

function parseLOCGTitle(title: string): { series: string; issue: string; year?: number; variant?: string } | null {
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

function detectPublisher(text: string): string {
  const t = text.toLowerCase();
  if (/marvel|spider|x-men|avenger|hulk|iron.?man|captain|thor|wolverine|deadpool|venom/.test(t)) return 'Marvel';
  if (/batman|superman|wonder.?woman|flash|green.?lantern|justice|aquaman|nightwing|harley|dc/.test(t)) return 'DC Comics';
  if (/spawn|walking.?dead|invincible|saga|image/.test(t)) return 'Image Comics';
  if (/dark.?horse|hellboy/.test(t)) return 'Dark Horse';
  if (/idw|transformers|tmnt/.test(t)) return 'IDW';
  if (/boom/.test(t)) return 'BOOM! Studios';
  return 'Independent';
}
