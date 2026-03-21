import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'PanelProfits-Ingestion/2.0 (comic-cover-archive)';

export const openLibraryAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { subject, searchQuery, publisher: pubFilter } = config.config;

    const offset = offsetTracker.get(config.id) || 0;

    try {
      let url: string;

      if (subject) {
        url = `https://openlibrary.org/subjects/${subject}.json?limit=${batchSize}&offset=${offset}`;
      } else if (searchQuery) {
        url = `https://openlibrary.org/search.json?q=${encodeURIComponent(searchQuery)}&limit=${batchSize}&offset=${offset}`;
      } else {
        return [];
      }

      const response = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      const data = await response.json();
      const works = data.works || data.docs || [];

      if (works.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, offset + works.length);

      for (const work of works) {
        const candidate = processWork(work, config, pubFilter);
        if (candidate) candidates.push(candidate);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[OL:${config.id}] ${err.message}`);
      }
      offsetTracker.set(config.id, 0);
    }

    return candidates;
  },
};

function processWork(work: any, config: SourceConfig, pubFilter?: string): CoverCandidate | null {
  const coverId = work.cover_id || work.cover_i;
  if (!coverId) return null;

  const title = work.title || '';
  if (!title) return null;

  const year = work.first_publish_year || 0;
  if (year < 1938 || year > 2025) return null;

  const coverUrl = `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
  const parsed = parseComicTitle(title);
  const authors = (work.authors || work.author_name || [])
    .map((a: any) => (typeof a === 'string' ? a : a.name))
    .filter(Boolean);
  const publisher = pubFilter || guessPublisher(title, work.subject || []);

  return {
    title: parsed.series,
    issueNumber: parsed.issue,
    publisher,
    year,
    writers: authors,
    imageUrl: coverUrl,
    sourceId: config.id,
    sourceUrl: `https://openlibrary.org${work.key || ''}`,
  };
}

function parseComicTitle(title: string): { series: string; issue: string } {
  const patterns = [
    /(.+?)\s*#\s*(\d+)/,
    /(.+?)\s*(?:vol|volume)\s*\.?\s*(\d+)/i,
    /(.+?)\s*(?:no|number)\s*\.?\s*(\d+)/i,
  ];
  for (const p of patterns) {
    const m = title.match(p);
    if (m) return { series: m[1].trim(), issue: m[2] };
  }
  return { series: title, issue: '1' };
}

function guessPublisher(title: string, subjects: string[]): string {
  const text = `${title} ${(Array.isArray(subjects) ? subjects : []).join(' ')}`.toLowerCase();
  if (text.includes('marvel') || text.includes('spider-man') || text.includes('x-men') || text.includes('avengers')) return 'Marvel';
  if (text.includes('dc') || text.includes('batman') || text.includes('superman') || text.includes('wonder woman')) return 'DC Comics';
  if (text.includes('image') || text.includes('spawn') || text.includes('walking dead')) return 'Image Comics';
  if (text.includes('dark horse') || text.includes('hellboy')) return 'Dark Horse';
  if (text.includes('manga') || text.includes('shonen') || text.includes('shojo')) return 'Manga';
  if (text.includes('vertigo') || text.includes('sandman')) return 'Vertigo';
  if (text.includes('idw') || text.includes('transformers')) return 'IDW';
  return 'Independent';
}
