import { CoverCandidate, CoverSource, SourceDefinition } from '../types.js';

const GOLDEN_AGE_COLLECTIONS = [
  'comics_library', 'digitalcomicmuseum', 'comic_books',
  'goldenagecomics', 'comicbookplus_collection', 'public_domain_comics',
  'classic_comics', 'golden_age_comics_collection', 'comics_collection',
  'fawcett_comics', 'quality_comics', 'fiction_house_comics',
  'fox_feature_syndicate', 'ace_comics', 'charlton_comics',
  'dell_comics', 'harvey_comics', 'standard_comics',
  'nedor_comics', 'lev_gleason', 'timely_comics',
];

const SEARCH_TERMS = [
  'comic book golden age', 'comic book silver age', 'superhero comic 1940s',
  'superhero comic 1950s', 'superhero comic 1960s', 'action adventure comic',
  'mystery comic book', 'horror comic book', 'romance comic book',
  'war comic book', 'western comic book', 'science fiction comic',
  'crime comic book', 'funny animal comic', 'jungle comic book',
  'captain marvel fawcett', 'plastic man quality', 'spirit eisner',
  'sheena fiction house', 'blackhawk quality comics', 'airboy hillman',
  'daredevil lev gleason', 'silver streak lev gleason',
  'blue beetle fox', 'phantom lady fox', 'wonderworld fox',
  'green mask fox', 'stuntman simon kirby', 'boy commandos',
  'star spangled comics', 'adventure comics golden age',
  'all american comics', 'sensation comics', 'comic cavalcade',
  'flash comics golden age', 'green lantern golden age',
  'walt disney comics', 'looney tunes comic', 'tom and jerry comic',
  'classics illustrated', 'famous funnies', 'popular comics',
  'feature comics', 'national comics', 'hit comics', 'crack comics',
  'planet comics', 'wings comics', 'rangers comics', 'fight comics',
  'jumbo comics', 'jungle comics', 'ka-zar comics',
];

let collectionIndex = 0;
let searchTermIndex = 0;

export class InternetArchiveSource implements CoverSource {
  definition: SourceDefinition = {
    id: 'internet-archive',
    name: 'Internet Archive',
    type: 'api',
    baseUrl: 'https://archive.org',
    enabled: true,
    priority: 70,
    config: { rateLimit: 2000, publicDomain: true },
  };

  getName(): string {
    return 'Internet Archive';
  }

  async discover(batchSize: number, _offset: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];

    try {
      const useCollection = collectionIndex % 3 === 0;

      if (useCollection) {
        const collection = GOLDEN_AGE_COLLECTIONS[collectionIndex % GOLDEN_AGE_COLLECTIONS.length];
        collectionIndex++;
        const items = await this.searchCollection(collection, batchSize);
        for (const item of items) {
          const candidate = this.processItem(item);
          if (candidate) candidates.push(candidate);
        }
      } else {
        const term = SEARCH_TERMS[searchTermIndex % SEARCH_TERMS.length];
        searchTermIndex++;
        collectionIndex++;
        const items = await this.searchByTerm(term, batchSize);
        for (const item of items) {
          const candidate = this.processItem(item);
          if (candidate) candidates.push(candidate);
        }
      }
    } catch (err: any) {
      console.error(`[IA] Discovery failed: ${err.message}`);
    }

    return candidates;
  }

  private async searchCollection(collection: string, limit: number): Promise<any[]> {
    const url = `https://archive.org/advancedsearch.php?q=collection:${collection}+mediatype:texts&fl=identifier,title,creator,date,subject,description&rows=${limit}&page=1&output=json`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'PanelProfits-Ingestion/1.0' },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data?.response?.docs || [];
  }

  private async searchByTerm(term: string, limit: number): Promise<any[]> {
    const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(term)}+mediatype:texts&fl=identifier,title,creator,date,subject,description&rows=${limit}&page=1&output=json`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'PanelProfits-Ingestion/1.0' },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data?.response?.docs || [];
  }

  private processItem(item: any): CoverCandidate | null {
    const title = item.title || '';
    const identifier = item.identifier || '';

    if (!title || !identifier) return null;

    const parsed = this.parseTitle(title);
    if (!parsed) return null;

    const coverUrl = `https://archive.org/services/img/${identifier}`;

    const year = this.extractYear(item.date || '');
    if (year < 1938 || year > 1985) return null;

    return {
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: parsed.publisher || this.guessPublisher(title),
      year,
      imageUrl: coverUrl,
      sourceId: 'internet-archive',
      sourceUrl: `https://archive.org/details/${identifier}`,
      writers: item.creator ? [item.creator] : [],
    };
  }

  private parseTitle(title: string): { series: string; issue: string; publisher?: string } | null {
    const issuePatterns = [
      /(.+?)\s*#\s*(\d+)/i,
      /(.+?)\s*(?:no|number|issue|vol)\s*\.?\s*(\d+)/i,
      /(.+?)\s+(\d{1,4})\s*$/,
      /(.+?)\s*v\d+\s*#?\s*(\d+)/i,
    ];

    for (const pattern of issuePatterns) {
      const match = title.match(pattern);
      if (match) {
        const series = match[1].replace(/[\[\(].*?[\]\)]/g, '').trim();
        const issue = match[2];
        if (series.length > 2 && series.length < 80) {
          return { series, issue };
        }
      }
    }

    const cleaned = title.replace(/[\[\(].*?[\]\)]/g, '').trim();
    if (cleaned.length > 3 && cleaned.length < 80) {
      return { series: cleaned, issue: '1' };
    }

    return null;
  }

  private extractYear(dateStr: string): number {
    const match = dateStr.match(/(\d{4})/);
    return match ? parseInt(match[1]) : 0;
  }

  private guessPublisher(title: string): string {
    const t = title.toLowerCase();
    const map: [string, string[]][] = [
      ['DC Comics', ['batman', 'superman', 'wonder woman', 'flash', 'green lantern', 'justice', 'action comics', 'detective comics', 'adventure comics', 'sensation comics', 'all star', 'all american']],
      ['Timely/Marvel', ['captain america', 'human torch', 'sub-mariner', 'marvel mystery', 'young allies', 'all winners', 'marvel comics']],
      ['Fawcett', ['captain marvel', 'whiz', 'wow comics', 'master comics', 'spy smasher']],
      ['Quality Comics', ['plastic man', 'blackhawk', 'spirit', 'national comics', 'crack comics', 'hit comics']],
      ['Fiction House', ['planet comics', 'wings', 'jungle', 'rangers', 'fight comics', 'jumbo comics', 'sheena']],
      ['Fox Features', ['blue beetle', 'phantom lady', 'wonderworld', 'mystery men', 'green mask']],
      ['Dell Comics', ['walt disney', 'looney tunes', 'tom and jerry', 'four color']],
      ['EC Comics', ['tales from the crypt', 'vault of horror', 'weird science', 'weird fantasy', 'haunt of fear', 'crime suspenstories']],
      ['Harvey Comics', ['casper', 'richie rich', 'hot stuff', 'baby huey', 'sad sack']],
      ['Lev Gleason', ['daredevil', 'silver streak', 'crime does not pay', 'boy comics']],
    ];

    for (const [pub, keywords] of map) {
      if (keywords.some((k) => t.includes(k))) return pub;
    }
    return 'Public Domain';
  }
}
