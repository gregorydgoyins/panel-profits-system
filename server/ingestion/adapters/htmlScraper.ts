import * as cheerio from 'cheerio';
import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export const htmlScraperAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { urls, imageSelector, titleSelector, linkSelector, publisher: defaultPub, paginationPattern } = config.config;

    if (!urls || urls.length === 0) return [];

    const page = (offsetTracker.get(config.id) || 0);
    const urlIdx = page % urls.length;
    const pageNum = Math.floor(page / urls.length) + 1;

    let targetUrl = urls[urlIdx];
    if (paginationPattern) {
      targetUrl = targetUrl.replace('{page}', String(pageNum));
    }

    try {
      const response = await fetch(targetUrl, {
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, page + 1);
        return [];
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      const imgSelector = imageSelector || 'img[src*="cover"], img[src*="comic"], .product-image img, .comic-cover img';

      $(imgSelector).each((i, el) => {
        if (i >= batchSize) return false;

        const src = $(el).attr('src') || $(el).attr('data-src') || '';
        if (!src) return;
        if (src.includes('placeholder') || src.includes('no-image') || src.includes('loading') || src.includes('spacer')) return;

        const alt = $(el).attr('alt') || '';
        let title = alt;

        if (titleSelector) {
          const parent = $(el).closest('a, .product, .item, .comic, li, article');
          const titleEl = parent.find(titleSelector).first();
          if (titleEl.length) title = titleEl.text().trim();
        }
        if (!title) title = alt;
        if (!title || title.length < 3) return;

        let link = '';
        if (linkSelector) {
          const linkEl = $(el).closest(linkSelector);
          link = linkEl.attr('href') || '';
        } else {
          const parent = $(el).closest('a');
          link = parent.attr('href') || '';
        }

        const fullSrc = src.startsWith('http') ? src : new URL(src, config.baseUrl).href;
        const fullLink = link ? (link.startsWith('http') ? link : new URL(link, config.baseUrl).href) : targetUrl;

        const parsed = parseTitle(title);
        if (!parsed) return;

        candidates.push({
          title: parsed.series,
          issueNumber: parsed.issue,
          publisher: defaultPub || guessPublisher(title),
          year: parsed.year || 2000,
          imageUrl: fullSrc,
          sourceId: config.id,
          sourceUrl: fullLink,
        });
      });

      offsetTracker.set(config.id, page + 1);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[HTML:${config.id}] ${err.message}`);
      }
      offsetTracker.set(config.id, page + 1);
    }

    return candidates;
  },
};

function parseTitle(title: string): { series: string; issue: string; year?: number } | null {
  const yearMatch = title.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;

  const issuePatterns = [
    /(.+?)\s*#\s*(\d+)/i,
    /(.+?)\s*(?:no|number|issue|vol)\s*\.?\s*(\d+)/i,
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
  if (/marvel|spider.?man|x.?men|avengers|hulk|iron man/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder woman|justice/.test(t)) return 'DC Comics';
  if (/image|spawn|walking dead/.test(t)) return 'Image Comics';
  if (/dark horse|hellboy/.test(t)) return 'Dark Horse';
  if (/idw|transformers/.test(t)) return 'IDW';
  return 'Independent';
}
