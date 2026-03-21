import { CoverCandidate } from './types.js';

const PUBLISHER_ALIASES: Record<string, string> = {
  'marvel comics': 'Marvel',
  'marvel entertainment': 'Marvel',
  'marvel comics group': 'Marvel',
  'timely comics': 'Marvel',
  'timely': 'Marvel',
  'atlas comics': 'Marvel',
  'atlas': 'Marvel',
  'dc': 'DC Comics',
  'dc entertainment': 'DC Comics',
  'national periodical publications': 'DC Comics',
  'national comics': 'DC Comics',
  'detective comics inc': 'DC Comics',
  'image': 'Image Comics',
  'dark horse comics': 'Dark Horse',
  'idw publishing': 'IDW',
  'archie comics': 'Archie',
  'archie comic publications': 'Archie',
  'ec': 'EC Comics',
  'entertaining comics': 'EC Comics',
  'fawcett': 'Fawcett Comics',
  'fawcett publications': 'Fawcett Comics',
  'fawcett comics': 'Fawcett Comics',
  'charlton': 'Charlton Comics',
  'charlton comics': 'Charlton Comics',
  'dell': 'Dell Comics',
  'dell comics': 'Dell Comics',
  'dell publishing': 'Dell Comics',
  'gold key': 'Gold Key',
  'gold key comics': 'Gold Key',
  'harvey': 'Harvey Comics',
  'harvey comics': 'Harvey Comics',
  'valiant entertainment': 'Valiant',
  'valiant comics': 'Valiant',
  'boom! studios': 'BOOM! Studios',
  'boom studios': 'BOOM! Studios',
  'dynamite': 'Dynamite Entertainment',
  'dynamite entertainment': 'Dynamite Entertainment',
  'oni press': 'Oni Press',
  'vertigo': 'DC Comics',
  'wildstorm': 'DC Comics',
  'top cow': 'Image Comics',
  'top cow productions': 'Image Comics',
  'unknown': 'Independent',
  '': 'Independent',
};

const CANONICAL_PUBLISHERS = new Set([
  'Marvel', 'DC Comics', 'Image Comics', 'Dark Horse', 'IDW',
  'Archie', 'EC Comics', 'Fawcett Comics', 'Charlton Comics',
  'Dell Comics', 'Gold Key', 'Harvey Comics', 'Valiant',
  'BOOM! Studios', 'Dynamite Entertainment', 'Oni Press',
  'Independent',
]);

export function correctMetadata(candidate: CoverCandidate): { corrected: CoverCandidate; fixes: number } {
  let fixes = 0;
  const corrected = { ...candidate };

  const cleanTitle = cleanString(corrected.title);
  if (cleanTitle !== corrected.title) {
    corrected.title = cleanTitle;
    fixes++;
  }

  if (!corrected.title || corrected.title.length < 2) {
    corrected.title = 'Unknown Title';
    fixes++;
  }

  const normalizedPub = normalizePublisher(corrected.publisher);
  if (normalizedPub !== corrected.publisher) {
    corrected.publisher = normalizedPub;
    fixes++;
  }

  const fixedIssue = normalizeIssueNumber(corrected.issueNumber);
  if (fixedIssue !== corrected.issueNumber) {
    corrected.issueNumber = fixedIssue;
    fixes++;
  }

  if (corrected.year) {
    const fixedYear = validateYear(corrected.year);
    if (fixedYear !== corrected.year) {
      corrected.year = fixedYear;
      fixes++;
    }
  }

  if (corrected.variant) {
    corrected.variant = cleanString(corrected.variant);
  }

  if (corrected.coverArtist) {
    corrected.coverArtist = cleanString(corrected.coverArtist);
  }

  if (corrected.writers) {
    corrected.writers = corrected.writers.map(w => cleanString(w)).filter(w => w.length > 0);
  }

  if (corrected.artists) {
    corrected.artists = corrected.artists.map(a => cleanString(a)).filter(a => a.length > 0);
  }

  return { corrected, fixes };
}

function normalizePublisher(publisher: string): string {
  if (!publisher) return 'Independent';

  if (CANONICAL_PUBLISHERS.has(publisher)) return publisher;

  const lower = publisher.toLowerCase().trim();
  const alias = PUBLISHER_ALIASES[lower];
  if (alias) return alias;

  for (const [key, val] of Object.entries(PUBLISHER_ALIASES)) {
    if (lower.includes(key) && key.length > 3) return val;
  }

  return publisher.trim();
}

function normalizeIssueNumber(issue: string): string {
  if (!issue) return '1';

  let cleaned = issue.trim().replace(/^#/, '');

  if (!cleaned || cleaned === '0') return '1';

  cleaned = cleaned.replace(/^0+(\d)/, '$1');

  if (/^\d+[a-zA-Z]?$/.test(cleaned)) return cleaned;

  const numMatch = cleaned.match(/(\d+)/);
  if (numMatch) return numMatch[1];

  return cleaned || '1';
}

function validateYear(year: number): number {
  if (year >= 1930 && year <= 2026) return year;

  if (year > 2026 && year < 2100) return 2025;

  if (year > 100 && year < 1930) return 0;

  if (year >= 30 && year <= 99) return 1900 + year;

  if (year >= 0 && year <= 29) return 2000 + year;

  return 0;
}

function cleanString(str: string): string {
  if (!str) return '';
  return str
    .replace(/\s+/g, ' ')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/^\s+|\s+$/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}
