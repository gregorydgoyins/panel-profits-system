import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'PanelProfits-Ingestion/2.0 (comic-cover-archive)';

export const wikiCommonsAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchQuery, category } = config.config;

    const offset = offsetTracker.get(config.id) || 0;

    try {
      let items: any[] = [];

      if (category) {
        items = await searchByCategory(category, batchSize, offset);
      } else if (searchQuery) {
        items = await searchFiles(searchQuery, batchSize, offset);
      }

      if (items.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, offset + items.length);

      for (const item of items) {
        const candidate = await processItem(item, config);
        if (candidate) candidates.push(candidate);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[WC:${config.id}] ${err.message}`);
      }
    }

    return candidates;
  },
};

async function searchFiles(query: string, limit: number, offset: number): Promise<any[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=6&format=json&srlimit=${limit}&sroffset=${offset}`;

  const response = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return [];
  const data = await response.json();
  return data?.query?.search || [];
}

async function searchByCategory(category: string, limit: number, offset: number): Promise<any[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=Category:${encodeURIComponent(category)}&cmtype=file&cmlimit=${limit}&format=json`;

  const response = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return [];
  const data = await response.json();
  return data?.query?.categorymembers || [];
}

async function processItem(item: any, config: SourceConfig): Promise<CoverCandidate | null> {
  const title = item.title || '';
  if (!title) return null;

  const cleanTitle = title.replace(/^File:/, '').replace(/\.\w+$/, '');
  const parsed = parseTitle(cleanTitle);
  if (!parsed) return null;

  const pageTitle = encodeURIComponent(title);
  const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${pageTitle}&prop=imageinfo&iiprop=url|size|mime&format=json`;

  try {
    const response = await fetch(infoUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const pages = data?.query?.pages || {};
    const page = Object.values(pages)[0] as any;
    const imageInfo = page?.imageinfo?.[0];

    if (!imageInfo?.url) return null;
    if (!imageInfo.mime?.startsWith('image/')) return null;
    if (imageInfo.size < 10000) return null;

    return {
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: parsed.publisher || guessPublisher(cleanTitle),
      year: parsed.year || 1960,
      imageUrl: imageInfo.url,
      sourceId: config.id,
      sourceUrl: `https://commons.wikimedia.org/wiki/${title}`,
    };
  } catch {
    return null;
  }
}

function parseTitle(title: string): { series: string; issue: string; publisher?: string; year?: number } | null {
  const yearMatch = title.match(/(\d{4})/);
  const year = yearMatch ? parseInt(yearMatch[1]) : undefined;
  if (year && (year < 1938 || year > 2025)) return null;

  const issuePatterns = [
    /(.+?)\s*#\s*(\d+)/i,
    /(.+?)\s*(?:no|number|issue|vol)\s*\.?\s*(\d+)/i,
    /(.+?)\s+(\d{1,4})\s*(?:\(|$)/,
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

  const cleaned = title.replace(/[\[\(].*?[\]\)]/g, '').replace(/\d{4}/g, '').trim();
  if (cleaned.length > 3 && cleaned.length < 100) {
    return { series: cleaned, issue: '1', year };
  }
  return null;
}

function guessPublisher(title: string): string {
  const t = title.toLowerCase();
  if (/marvel|spider.?man|x.?men|avengers/.test(t)) return 'Marvel';
  if (/dc|batman|superman|wonder woman/.test(t)) return 'DC Comics';
  if (/image|spawn|walking dead/.test(t)) return 'Image Comics';
  return 'Independent';
}
