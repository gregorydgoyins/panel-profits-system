import * as cheerio from 'cheerio';
import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const comicBookPlusAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { publisher, category, baseSearchUrl } = config.config;

    const page = (offsetTracker.get(config.id) || 0) + 1;

    try {
      const searchUrl = baseSearchUrl
        ? `${baseSearchUrl}&page=${page}`
        : `https://comicbookplus.com/?cid=${encodeURIComponent(category || 'All')}&page=${page}`;

      const response = await fetch(searchUrl, {
        headers: { 'User-Agent': UA, Accept: 'text/html' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      const items: { title: string; coverUrl: string; pageUrl: string }[] = [];

      $('a[href*="/dlid/"]').each((_, el) => {
        const href = $(el).attr('href') || '';
        const img = $(el).find('img').first();
        const src = img.attr('src') || img.attr('data-src') || '';
        const alt = img.attr('alt') || $(el).text().trim() || '';

        if (src && alt && href) {
          items.push({
            title: alt,
            coverUrl: src.startsWith('http') ? src : `https://comicbookplus.com${src}`,
            pageUrl: href.startsWith('http') ? href : `https://comicbookplus.com${href}`,
          });
        }
      });

      if (items.length === 0) {
        $('img[src*="cover"], img[src*="thumb"]').each((_, el) => {
          const src = $(el).attr('src') || '';
          const alt = $(el).attr('alt') || '';
          const parent = $(el).closest('a');
          const href = parent.attr('href') || '';

          if (src && alt) {
            items.push({
              title: alt,
              coverUrl: src.startsWith('http') ? src : `https://comicbookplus.com${src}`,
              pageUrl: href ? (href.startsWith('http') ? href : `https://comicbookplus.com${href}`) : searchUrl,
            });
          }
        });
      }

      if (items.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, page);

      for (const item of items.slice(0, batchSize)) {
        const parsed = parseTitle(item.title);
        if (!parsed) continue;

        candidates.push({
          title: parsed.series,
          issueNumber: parsed.issue,
          publisher: publisher || guessPublisher(item.title),
          year: parsed.year || 1950,
          imageUrl: item.coverUrl,
          sourceId: config.id,
          sourceUrl: item.pageUrl,
        });
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[CBP:${config.id}] ${err.message}`);
      }
      offsetTracker.set(config.id, 0);
    }

    return candidates;
  },
};

function parseTitle(title: string): { series: string; issue: string; year?: number } | null {
  const yearMatch = title.match(/(\d{4})/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;
  if (year && (year < 1938 || year > 1970)) return null;

  const issuePatterns = [
    /(.+?)\s*#\s*(\d+)/i,
    /(.+?)\s*(?:no|number|issue|vol)\s*\.?\s*(\d+)/i,
    /(.+?)\s+(\d{1,4})\s*$/,
  ];

  for (const pattern of issuePatterns) {
    const match = title.match(pattern);
    if (match) {
      const series = match[1].replace(/[\[\(].*?[\]\)]/g, '').trim();
      if (series.length > 2 && series.length < 100) {
        return { series, issue: match[2], year };
      }
    }
  }

  const cleaned = title.replace(/[\[\(].*?[\]\)]/g, '').trim();
  if (cleaned.length > 3 && cleaned.length < 100) {
    return { series: cleaned, issue: '1', year };
  }
  return null;
}

function guessPublisher(title: string): string {
  const t = title.toLowerCase();
  if (/fawcett|captain marvel|whiz|spy smasher/.test(t)) return 'Fawcett';
  if (/quality|plastic man|blackhawk|spirit/.test(t)) return 'Quality Comics';
  if (/fiction house|planet comics|wings|jungle|sheena/.test(t)) return 'Fiction House';
  if (/fox|blue beetle|phantom lady/.test(t)) return 'Fox Features';
  if (/dc|batman|superman|action comics|detective/.test(t)) return 'DC Comics';
  if (/timely|marvel|captain america|human torch/.test(t)) return 'Timely/Marvel';
  if (/dell|walt disney|looney/.test(t)) return 'Dell Comics';
  if (/harvey|casper|richie rich/.test(t)) return 'Harvey Comics';
  if (/charlton/.test(t)) return 'Charlton Comics';
  if (/ec|tales from|vault of|weird science/.test(t)) return 'EC Comics';
  return 'Public Domain';
}
