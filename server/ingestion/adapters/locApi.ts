import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'PanelProfits-Ingestion/2.0 (comic-cover-archive)';

export const locApiAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchQuery, collection } = config.config;

    const offset = offsetTracker.get(config.id) || 0;
    const page = Math.floor(offset / batchSize) + 1;

    try {
      let url: string;

      if (collection) {
        url = `https://www.loc.gov/collections/${collection}/?fo=json&c=${batchSize}&sp=${page}&fa=original-format:periodical`;
      } else {
        url = `https://www.loc.gov/search/?q=${encodeURIComponent(searchQuery || 'comic book')}&fo=json&c=${batchSize}&sp=${page}&fa=original-format:periodical`;
      }

      const response = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      const data = await response.json();
      const results = data.results || [];

      if (results.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, offset + results.length);

      for (const item of results) {
        const candidate = processItem(item, config);
        if (candidate) candidates.push(candidate);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[LOC:${config.id}] ${err.message}`);
      }
      offsetTracker.set(config.id, 0);
    }

    return candidates;
  },
};

function processItem(item: any, config: SourceConfig): CoverCandidate | null {
  const title = item.title || '';
  if (!title) return null;

  const imageUrl = item.image_url?.[0] || item.image?.url;
  if (!imageUrl) return null;

  const year = extractYear(item.date || '');
  if (year < 1938 || year > 1980) return null;

  const parsed = parseTitle(title);
  if (!parsed) return null;

  const fullImageUrl = imageUrl.startsWith('//') ? `https:${imageUrl}` : imageUrl;

  return {
    title: parsed.series,
    issueNumber: parsed.issue,
    publisher: guessPublisher(title),
    year,
    imageUrl: fullImageUrl,
    sourceId: config.id,
    sourceUrl: item.url || item.id || '',
  };
}

function parseTitle(title: string): { series: string; issue: string } | null {
  const issuePatterns = [
    /(.+?)\s*#\s*(\d+)/i,
    /(.+?)\s*(?:no|number|vol)\s*\.?\s*(\d+)/i,
    /(.+?)\s+(\d{1,4})\s*$/,
  ];

  for (const pattern of issuePatterns) {
    const match = title.match(pattern);
    if (match) {
      const series = match[1].replace(/[\[\(].*?[\]\)]/g, '').trim();
      if (series.length > 2 && series.length < 100) {
        return { series, issue: match[2] };
      }
    }
  }

  const cleaned = title.replace(/[\[\(].*?[\]\)]/g, '').trim();
  if (cleaned.length > 3 && cleaned.length < 100) {
    return { series: cleaned, issue: '1' };
  }
  return null;
}

function extractYear(dateStr: string): number {
  const match = dateStr.match(/(\d{4})/);
  return match ? parseInt(match[1]) : 0;
}

function guessPublisher(title: string): string {
  const t = title.toLowerCase();
  if (/marvel|spider|x-men|avengers/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder woman/.test(t)) return 'DC Comics';
  return 'Public Domain';
}
