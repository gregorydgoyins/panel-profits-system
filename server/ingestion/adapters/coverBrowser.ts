import * as cheerio from 'cheerio';
import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const coverBrowserAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { seriesSlugs, publisher: defaultPub } = config.config;

    if (!seriesSlugs || seriesSlugs.length === 0) return [];

    const idx = offsetTracker.get(config.id) || 0;
    const slugIdx = idx % seriesSlugs.length;
    const page = Math.floor(idx / seriesSlugs.length) + 1;
    const slug = seriesSlugs[slugIdx];

    try {
      const url = `https://www.coverbrowser.com/covers/${slug}/${page}`;
      const response = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'text/html' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, idx + 1);
        return [];
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      $('img[src*="/image/"], .cover img, a img').each((i, el) => {
        if (candidates.length >= batchSize) return false;

        const src = $(el).attr('src') || '';
        if (!src || src.includes('logo') || src.includes('banner') || src.includes('ad')) return;

        const alt = $(el).attr('alt') || '';
        const parent = $(el).closest('a');
        const href = parent.attr('href') || '';

        const title = alt || slug.replace(/-/g, ' ');
        const issueMatch = alt.match(/#?(\d+)/);
        const issue = issueMatch ? issueMatch[1] : String(i + 1 + (page - 1) * 20);

        const seriesName = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

        const fullImg = src.startsWith('http') ? src : `https://www.coverbrowser.com${src}`;
        const fullLink = href ? (href.startsWith('http') ? href : `https://www.coverbrowser.com${href}`) : url;

        candidates.push({
          title: seriesName,
          issueNumber: issue,
          publisher: defaultPub || detectPub(seriesName),
          year: 2000,
          imageUrl: fullImg,
          sourceId: config.id,
          sourceUrl: fullLink,
        });
      });

      await sleep(1500);
    } catch (err: any) {
      if (err.name !== 'AbortError') console.error(`[CB:${config.id}] ${err.message}`);
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function detectPub(text: string): string {
  const t = text.toLowerCase();
  if (/marvel|spider|x-men|avenger|hulk|iron.?man|captain|thor/.test(t)) return 'Marvel';
  if (/batman|superman|wonder.?woman|flash|green.?lantern|justice|dc/.test(t)) return 'DC Comics';
  if (/spawn|walking.?dead|image/.test(t)) return 'Image Comics';
  if (/dark.?horse|hellboy/.test(t)) return 'Dark Horse';
  if (/archie|jughead|betty/.test(t)) return 'Archie';
  if (/disney|mickey|donald|uncle.?scrooge/.test(t)) return 'Disney';
  return 'Independent';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
