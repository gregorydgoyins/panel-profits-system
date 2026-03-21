import * as cheerio from 'cheerio';
import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const grandComicsDbAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, seriesIds, publisher: defaultPub } = config.config;

    const idx = offsetTracker.get(config.id) || 0;

    if (seriesIds && seriesIds.length > 0) {
      const seriesId = seriesIds[idx % seriesIds.length];
      const page = Math.floor(idx / seriesIds.length) + 1;
      try {
        const url = `https://www.comics.org/series/${seriesId}/covers/?page=${page}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractGCDCovers($, candidates, batchSize, config, defaultPub);
        }
        await sleep(1200);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[GCD:${config.id}] ${err.message}`);
      }
    }

    if (searchTerms && searchTerms.length > 0 && candidates.length < batchSize) {
      const term = searchTerms[idx % searchTerms.length];
      const page = Math.floor(idx / searchTerms.length) + 1;
      try {
        const url = `https://www.comics.org/searchNew/?q=${encodeURIComponent(term)}&search_object=issue&page=${page}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': UA, Accept: 'text/html' },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const html = await response.text();
          const $ = cheerio.load(html);
          extractGCDSearch($, candidates, batchSize, config, defaultPub);
        }
        await sleep(1200);
      } catch (err: any) {
        if (err.name !== 'AbortError') console.error(`[GCD:${config.id}] ${err.message}`);
      }
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function extractGCDCovers($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('img.cover_img, img[src*="images.comics.org"], .cover_image img').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const src = $(el).attr('src') || $(el).attr('data-src') || '';
    if (!src || src.includes('placeholder')) return;

    const alt = $(el).attr('alt') || '';
    const parent = $(el).closest('a, .cover_item, td, .issue_covers');
    const link = parent.is('a') ? parent.attr('href') : parent.find('a').first().attr('href');
    const captionText = parent.find('.issue_caption, .cover_caption, small, .issue_number').text().trim();

    const title = alt || captionText || '';
    if (!title || title.length < 2) return;

    const parsed = parseGCDTitle(title);
    if (!parsed) return;

    const fullImg = src.startsWith('http') ? src : `https://www.comics.org${src}`;
    const fullLink = link ? (link.startsWith('http') ? link : `https://www.comics.org${link}`) : config.baseUrl;

    candidates.push({
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: defaultPub || parsed.publisher || 'Independent',
      year: parsed.year || 2000,
      variant: parsed.variant,
      imageUrl: fullImg,
      sourceId: config.id,
      sourceUrl: fullLink,
    });
  });
}

function extractGCDSearch($: cheerio.CheerioAPI, candidates: CoverCandidate[], batchSize: number, config: SourceConfig, defaultPub?: string) {
  $('tr, .search_result, .issue_item').each((i, el) => {
    if (candidates.length >= batchSize) return false;

    const img = $(el).find('img').first();
    const src = img.attr('src') || img.attr('data-src') || '';
    if (!src || src.includes('placeholder') || src.includes('no_image')) return;

    const linkEl = $(el).find('a[href*="/issue/"]').first();
    const href = linkEl.attr('href') || '';
    const title = linkEl.text().trim() || img.attr('alt') || '';
    if (!title || title.length < 2) return;

    const parsed = parseGCDTitle(title);
    if (!parsed) return;

    const fullImg = src.startsWith('http') ? src : `https://www.comics.org${src}`;
    const fullLink = href.startsWith('http') ? href : `https://www.comics.org${href}`;

    candidates.push({
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: defaultPub || parsed.publisher || 'Independent',
      year: parsed.year || 2000,
      variant: parsed.variant,
      imageUrl: fullImg,
      sourceId: config.id,
      sourceUrl: fullLink,
    });
  });
}

function parseGCDTitle(title: string): { series: string; issue: string; publisher?: string; year?: number; variant?: string } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;

  const issueMatch = title.match(/#(\d+[\w]*)/);
  const issue = issueMatch ? issueMatch[1] : '1';

  const variantMatch = title.match(/\[([^\]]+)\]/);
  const variant = variantMatch ? variantMatch[1] : undefined;

  let series = title.replace(/#\d+[\w]*/g, '').replace(/\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  if (series.length < 2 || series.length > 150) return null;

  const pubMatch = title.match(/(?:Marvel|DC|Image|Dark Horse|IDW|Archie|EC|Charlton|Gold Key|Dell|Fawcett|Timely|Atlas|Quality|Fiction House|Fox|Harvey|ACG|Tower|Warren|Whitman|Gladstone|Gemstone|Fantagraphics|Drawn & Quarterly|Oni|Boom|Dynamite|Valiant|Viz|Kodansha|Shogakukan|Shueisha|Panini|Bonelli|Dargaud|Dupuis|Lombard|Casterman|Glénat|Soleil)/i);
  const publisher = pubMatch ? pubMatch[0] : undefined;

  return { series, issue, publisher, year, variant };
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
