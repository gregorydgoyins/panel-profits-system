import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();
const UA = 'PanelProfits-Ingestion/2.0 (comic-cover-archive)';

const JUNK_TITLE_PATTERNS = [
  /\bpc\s*mag/i,
  /\bsports?\s+illustrated/i,
  /\bcalendar\b/i,
  /\btech[\s-]?rental/i,
  /\bitec\b/i,
  /\bmaclean/i,
  /\bwriter['']?s?\s+market/i,
  /\bmagazine\b.*\b(vol|issue|january|february|march|april|may|june|july|august|september|october|november|december|\d{4}-\d{2})\b/i,
  /\blog\s*in\s+magazine/i,
  /\bcomptiq\b/i,
  /電撃/,
  /ログイン/,
  /ファミ(リー)?コン(ピュータ)?/,
  /\bfamily\s+computer\s+magazine/i,
  /\bgekkan\s+pc\b/i,
  /\bauthorship\s+contract/i,
  /\bcontract\s+by\b/i,
  /\bpc\s+engine\b/i,
  /\bbyte\s+magazine/i,
  /\binfoworld\b/i,
  /\bmacworld\b/i,
  /\bcomputer\s+shopper/i,
  /\bnewsweek\b/i,
  /\btime\s+magazine/i,
  /\blife\s+magazine/i,
  /\bpeople\s+magazine/i,
  /\brolling\s+stone\b/i,
  /\bplayboy\b/i,
  /\bcosmopolitan\b/i,
  /\bvogue\b/i,
  /\besquire\b/i,
  /\bfortune\b/i,
  /\bforbes\b/i,
  /\bbarron/i,
  /\bwall\s+street\b/i,
  /\bnational\s+geographic\b/i,
  /\bscientific\s+american/i,
  /\bpopular\s+(mechanics|science)/i,
  /\breader['']?s?\s+digest/i,
  /\btv\s+guide/i,
  /\bgood\s+housekeeping/i,
  /\bbetter\s+homes/i,
  /Весёлые\s+картинки/,
  /\bвесел/i,
  /\bMarea\b.*\bîntoarcere/i,
  /\b2013\s+writer/i,
  /\bLOGiN\b/,
  /\bMSX\s+magazine/i,
  /\btechnical\s+(manual|report|bulletin|journal)/i,
  /\bannual\s+report\b/i,
  /\bcatalog(ue)?\b/i,
  /\bnewsletter\b/i,
  /\bproceedings?\b/i,
  /\bhandbook\b/i,
  /\btextbook\b/i,
  /\bworkbook\b/i,
  /\bsyllabus\b/i,
  /\bthesis\b/i,
  /\bdissertation\b/i,
];

const COMIC_SIGNALS = [
  /\bcomic/i,
  /\b(super\s*hero|villain)/i,
  /#\s*\d+/,
  /\bissue\s*#?\s*\d+/i,
  /\bvol\.?\s*\d+/i,
  /\bannual\b/i,
  /\bspecial\b/i,
  /\bgraphic\s+novel/i,
  /\btrade\s+paperback/i,
  /\btpb\b/i,
  /\bomnibus\b/i,
  /\baction\s+comics/i,
  /\bdetective\s+comics/i,
  /\bamazing\s+(spider|fantasy)/i,
  /\buncanny\b/i,
  /\bincredible\b/i,
  /\binvincible\b/i,
  /\bmighty\b/i,
  /\bsensation(al)?\s+comics/i,
  /\bjourney\s+into\s+mystery/i,
  /\btales\s+(of|to|from)\s+(suspense|astonish|the\s+crypt)/i,
];

function isLikelyNotComic(title: string, subject: string, description: string): boolean {
  const combined = `${title} ${subject} ${description}`;

  for (const pattern of JUNK_TITLE_PATTERNS) {
    if (pattern.test(title)) return true;
  }

  for (const pattern of COMIC_SIGNALS) {
    if (pattern.test(combined)) return false;
  }

  if (/\b\d{4}-\d{2}-\d{2}\b/.test(title) && !/comic|marvel|dc\b/i.test(combined)) {
    return true;
  }

  return false;
}

export const internetArchiveAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { collection, searchQuery, dateRange, mediatype } = config.config;

    const offset = offsetTracker.get(config.id) || 0;

    try {
      let query = '';
      if (collection) {
        query = `collection:${collection}`;
      } else if (searchQuery) {
        query = searchQuery;
      } else {
        return [];
      }

      if (dateRange) {
        query += ` date:[${dateRange[0]} TO ${dateRange[1]}]`;
      }
      query += ` mediatype:${mediatype || 'texts'}`;

      const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl=identifier,title,creator,date,subject,description,publisher&rows=${batchSize}&page=${Math.floor(offset / batchSize) + 1}&output=json&sort[]=downloads+desc`;

      const response = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) return [];

      const data = await response.json();
      const docs = data?.response?.docs || [];

      if (docs.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, offset + docs.length);

      for (const item of docs) {
        const candidate = processItem(item, config);
        if (candidate) candidates.push(candidate);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(`[IA:${config.id}] ${err.message}`);
      }
    }

    return candidates;
  },
};

function processItem(item: any, config: SourceConfig): CoverCandidate | null {
  const title = item.title || '';
  const identifier = item.identifier || '';
  if (!title || !identifier) return null;

  const subject = Array.isArray(item.subject) ? item.subject.join(' ') : (item.subject || '');
  const description = typeof item.description === 'string' ? item.description : '';

  if (isLikelyNotComic(title, subject, description)) {
    return null;
  }

  const parsed = parseTitle(title);
  if (!parsed) return null;

  const coverUrl = `https://archive.org/services/img/${identifier}`;
  const year = extractYear(item.date || '');
  if (year < 1938 || year > 2025) return null;

  return {
    title: parsed.series,
    issueNumber: parsed.issue,
    publisher: parsed.publisher || guessPublisher(title, item.publisher || '', subject),
    year,
    imageUrl: coverUrl,
    sourceId: config.id,
    sourceUrl: `https://archive.org/details/${identifier}`,
    writers: item.creator ? (Array.isArray(item.creator) ? item.creator : [item.creator]) : [],
  };
}

function parseTitle(title: string): { series: string; issue: string; publisher?: string } | null {
  const issuePatterns = [
    /(.+?)\s*#\s*(\d+)/i,
    /(.+?)\s*(?:no|number|issue)\s*\.?\s*(\d+)/i,
    /(.+?)\s+(\d{1,4})\s*$/,
    /(.+?)\s*v\d+\s*#?\s*(\d+)/i,
    /(.+?)\s*\((\d{1,4})\)\s*$/,
  ];

  for (const pattern of issuePatterns) {
    const match = title.match(pattern);
    if (match) {
      const series = match[1].replace(/[\[\(].*?[\]\)]/g, '').trim();
      const issue = match[2];
      if (series.length > 2 && series.length < 100) {
        return { series, issue };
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

function guessPublisher(title: string, publisher: string, subject: string): string {
  const t = `${title} ${publisher} ${subject}`.toLowerCase();
  const map: [string, string[]][] = [
    ['DC Comics', ['batman', 'superman', 'wonder woman', 'flash', 'green lantern', 'justice', 'action comics', 'detective comics', 'adventure comics', 'sensation comics', 'all star', 'all american', 'dc comics']],
    ['Timely/Marvel', ['captain america', 'human torch', 'sub-mariner', 'marvel mystery', 'young allies', 'all winners', 'marvel comics', 'timely']],
    ['Fawcett', ['captain marvel', 'whiz', 'wow comics', 'master comics', 'spy smasher', 'fawcett']],
    ['Quality Comics', ['plastic man', 'blackhawk', 'spirit', 'national comics', 'crack comics', 'hit comics', 'quality']],
    ['Fiction House', ['planet comics', 'wings', 'jungle comics', 'rangers', 'fight comics', 'jumbo comics', 'sheena', 'fiction house']],
    ['Fox Features', ['blue beetle', 'phantom lady', 'wonderworld', 'mystery men', 'green mask', 'fox feature']],
    ['Dell Comics', ['walt disney', 'looney tunes', 'tom and jerry', 'four color', 'dell']],
    ['EC Comics', ['tales from the crypt', 'vault of horror', 'weird science', 'weird fantasy', 'haunt of fear', 'crime suspenstories', 'ec comics']],
    ['Harvey Comics', ['casper', 'richie rich', 'hot stuff', 'baby huey', 'sad sack', 'harvey']],
    ['Lev Gleason', ['daredevil', 'silver streak', 'crime does not pay', 'boy comics', 'lev gleason']],
    ['Charlton Comics', ['charlton', 'captain atom', 'blue beetle charlton', 'question']],
    ['Archie Comics', ['archie', 'jughead', 'betty', 'veronica', 'sabrina']],
    ['Atlas Comics', ['atlas', 'atlas comics']],
    ['ACG', ['adventures into the unknown', 'forbidden worlds', 'unknown worlds']],
    ['Standard Comics', ['standard', 'better', 'nedor']],
  ];

  for (const [pub, keywords] of map) {
    if (keywords.some((k) => t.includes(k))) return pub;
  }
  return 'Public Domain';
}
