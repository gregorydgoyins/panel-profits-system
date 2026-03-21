import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'PanelProfits-Ingestion/2.0 (comic-cover-archive)';

export const dplaApiAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchQuery } = config.config;

    const offset = offsetTracker.get(config.id) || 0;
    const page = Math.floor(offset / batchSize) + 1;

    try {
      const url = `https://api.dp.la/v2/items?q=${encodeURIComponent(searchQuery || 'comic book')}&page_size=${batchSize}&page=${page}&sourceResource.type=image&api_key=`;

      const response = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      const data = await response.json();
      const docs = data.docs || [];

      if (docs.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, offset + docs.length);

      for (const doc of docs) {
        const candidate = processDoc(doc, config);
        if (candidate) candidates.push(candidate);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[DPLA:${config.id}] ${err.message}`);
      }
      offsetTracker.set(config.id, 0);
    }

    return candidates;
  },
};

function processDoc(doc: any, config: SourceConfig): CoverCandidate | null {
  const title = doc.sourceResource?.title?.[0] || doc.sourceResource?.title || '';
  if (!title || typeof title !== 'string') return null;

  const imageUrl = doc.object || '';
  if (!imageUrl) return null;

  const dateStr = doc.sourceResource?.date?.displayDate || doc.sourceResource?.date?.begin || '';
  const year = extractYear(dateStr);
  if (year < 1938 || year > 1980) return null;

  const parsed = parseTitle(title);
  if (!parsed) return null;

  return {
    title: parsed.series,
    issueNumber: parsed.issue,
    publisher: guessPublisher(title),
    year,
    imageUrl,
    sourceId: config.id,
    sourceUrl: doc.isShownAt || doc['@id'] || '',
  };
}

function parseTitle(title: string): { series: string; issue: string } | null {
  const issuePatterns = [
    /(.+?)\s*#\s*(\d+)/i,
    /(.+?)\s*(?:no|number|vol)\s*\.?\s*(\d+)/i,
  ];

  for (const pattern of issuePatterns) {
    const match = title.match(pattern);
    if (match) {
      const series = match[1].trim();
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
  const match = (dateStr || '').match(/(\d{4})/);
  return match ? parseInt(match[1]) : 0;
}

function guessPublisher(title: string): string {
  const t = title.toLowerCase();
  if (/marvel|spider|captain america/.test(t)) return 'Timely/Marvel';
  if (/batman|superman|dc|action comics/.test(t)) return 'DC Comics';
  return 'Public Domain';
}
