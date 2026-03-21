import { CoverCandidate, CoverSource, SourceDefinition } from '../types.js';

const COMIC_SUBJECTS = [
  'comic_books', 'graphic_novels', 'superhero_comics', 'marvel_comics',
  'dc_comics', 'underground_comics', 'golden_age_comics', 'silver_age_comics',
  'bronze_age_comics', 'manga', 'indie_comics', 'horror_comics',
  'war_comics', 'western_comics', 'romance_comics', 'science_fiction_comics',
  'funny_animal_comics', 'crime_comics', 'adventure_comics',
];

let subjectIndex = 0;
let pageOffset = 0;

export class OpenLibrarySource implements CoverSource {
  definition: SourceDefinition = {
    id: 'open-library',
    name: 'Open Library',
    type: 'api',
    baseUrl: 'https://openlibrary.org',
    enabled: true,
    priority: 50,
    config: { rateLimit: 2000, publicDomain: true },
  };

  getName(): string {
    return 'Open Library';
  }

  async discover(batchSize: number, _offset: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const subject = COMIC_SUBJECTS[subjectIndex % COMIC_SUBJECTS.length];

    try {
      const url = `https://openlibrary.org/subjects/${subject}.json?limit=${batchSize}&offset=${pageOffset}`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'PanelProfits-Ingestion/1.0' },
      });

      if (!response.ok) {
        subjectIndex++;
        pageOffset = 0;
        return [];
      }

      const data = await response.json();
      const works = data.works || [];

      if (works.length === 0) {
        subjectIndex++;
        pageOffset = 0;
        return [];
      }

      pageOffset += works.length;

      for (const work of works) {
        const candidate = this.processWork(work);
        if (candidate) candidates.push(candidate);
      }
    } catch (err: any) {
      console.error(`[OL] Discovery failed: ${err.message}`);
      subjectIndex++;
      pageOffset = 0;
    }

    return candidates;
  }

  private processWork(work: any): CoverCandidate | null {
    const coverId = work.cover_id;
    if (!coverId) return null;

    const title = work.title || '';
    if (!title) return null;

    const year = work.first_publish_year || 0;
    if (year < 1938 || year > 2025) return null;

    const coverUrl = `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
    const parsed = this.parseComicTitle(title);

    const authors = (work.authors || []).map((a: any) => a.name).filter(Boolean);
    const publisher = this.guessPublisher(title, work.subject || []);

    return {
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher,
      year,
      writers: authors,
      imageUrl: coverUrl,
      sourceId: 'open-library',
      sourceUrl: `https://openlibrary.org${work.key || ''}`,
    };
  }

  private parseComicTitle(title: string): { series: string; issue: string } {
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

  private guessPublisher(title: string, subjects: string[]): string {
    const text = `${title} ${subjects.join(' ')}`.toLowerCase();
    if (text.includes('marvel') || text.includes('spider-man') || text.includes('x-men')) return 'Marvel';
    if (text.includes('dc') || text.includes('batman') || text.includes('superman')) return 'DC Comics';
    if (text.includes('image') || text.includes('spawn')) return 'Image Comics';
    if (text.includes('dark horse') || text.includes('hellboy')) return 'Dark Horse';
    if (text.includes('manga') || text.includes('shonen') || text.includes('shojo')) return 'Manga';
    return 'Independent';
  }
}
