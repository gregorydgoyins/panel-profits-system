export type SourceType = 'publisher' | 'auction' | 'retailer' | 'archive' | 'creator' | 'fan';

export interface SourceConfig {
  domain: string;
  sourceType: SourceType;
  region: string;
  trustNotes: string;
  imagePatterns: RegExp[];
  coverUrlBuilder?: (seriesName: string, issueNumber: string) => string | null;
}

export const SOURCE_ADAPTERS: Record<string, SourceConfig> = {
  'comics.org': {
    domain: 'comics.org',
    sourceType: 'archive',
    region: 'US',
    trustNotes: 'Grand Comics Database - community maintained, high accuracy for cover scans',
    imagePatterns: [
      /\/covers\/[a-z0-9\/]+\.(jpg|jpeg|png|gif|webp)/i,
      /files\.comics\.org\/img\/gcd\/covers_by_id\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'leagueofcomicgeeks.com': {
    domain: 'leagueofcomicgeeks.com',
    sourceType: 'archive',
    region: 'US',
    trustNotes: 'Community database with user-submitted covers, generally reliable for modern comics',
    imagePatterns: [
      /\/comic\/cover\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
      /\/uploads\/comics\/[a-z0-9-]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'heritage.com': {
    domain: 'heritage.com',
    sourceType: 'auction',
    region: 'US',
    trustNotes: 'Heritage Auctions - professional scans, often high-grade verified copies',
    imagePatterns: [
      /\/Archives\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
      /d1lfxha3ugu3d4\.cloudfront\.net\/images\/auctions\/[0-9a-z]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'gocollect.com': {
    domain: 'gocollect.com',
    sourceType: 'archive',
    region: 'US',
    trustNotes: 'GoCollect database - pricing focused, covers may be user-submitted',
    imagePatterns: [
      /\/covers\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'marvel.com': {
    domain: 'marvel.com',
    sourceType: 'publisher',
    region: 'US',
    trustNotes: 'Official Marvel publisher source - canonical for Marvel titles',
    imagePatterns: [
      /\/i\/cb\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
      /terrigen-cdn\.[a-z0-9-]+\.ssl\.cf1\.rackcdn\.com\/[a-z0-9_-]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'dc.com': {
    domain: 'dc.com',
    sourceType: 'publisher',
    region: 'US',
    trustNotes: 'Official DC publisher source - canonical for DC titles',
    imagePatterns: [
      /\/sites\/default\/files\/[a-z0-9-]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'comicartfans.com': {
    domain: 'comicartfans.com',
    sourceType: 'fan',
    region: 'US',
    trustNotes: 'Fan site with original art scans - useful for creator portraits and promotional art',
    imagePatterns: [
      /\/GalleryPiece\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'comixology.com': {
    domain: 'comixology.com',
    sourceType: 'retailer',
    region: 'US',
    trustNotes: 'Digital retailer - official publisher-provided covers',
    imagePatterns: [
      /\/comics\/covers\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'manga-news.com': {
    domain: 'manga-news.com',
    sourceType: 'archive',
    region: 'FR',
    trustNotes: 'French manga database - covers for international editions',
    imagePatterns: [
      /\/images\/couv\/[a-z0-9-]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
  'whakoom.com': {
    domain: 'whakoom.com',
    sourceType: 'archive',
    region: 'ES',
    trustNotes: 'Spanish comics database - covers for Spanish editions',
    imagePatterns: [
      /\/covers\/[0-9]+\.(jpg|jpeg|png|gif|webp)/i,
    ],
  },
};

export function getSourceAdapter(domain: string): SourceConfig | null {
  const normalizedDomain = domain.replace(/^www\./, '').toLowerCase();
  return SOURCE_ADAPTERS[normalizedDomain] || null;
}

export function inferSourceType(domain: string): SourceType {
  const adapter = getSourceAdapter(domain);
  if (adapter) return adapter.sourceType;
  
  if (domain.includes('auction') || domain.includes('heritage') || domain.includes('comiclink')) {
    return 'auction';
  }
  if (domain.includes('shop') || domain.includes('store') || domain.includes('buy')) {
    return 'retailer';
  }
  if (domain.includes('wiki') || domain.includes('database') || domain.includes('archive')) {
    return 'archive';
  }
  if (domain.includes('marvel') || domain.includes('dc.com') || domain.includes('image')) {
    return 'publisher';
  }
  
  return 'fan';
}

export function inferRegion(domain: string): string {
  const adapter = getSourceAdapter(domain);
  if (adapter) return adapter.region;
  
  if (domain.endsWith('.jp') || domain.endsWith('.co.jp')) return 'JP';
  if (domain.endsWith('.uk') || domain.endsWith('.co.uk')) return 'UK';
  if (domain.endsWith('.fr')) return 'FR';
  if (domain.endsWith('.de')) return 'DE';
  if (domain.endsWith('.es')) return 'ES';
  if (domain.endsWith('.it')) return 'IT';
  if (domain.endsWith('.br')) return 'BR';
  if (domain.endsWith('.mx')) return 'MX';
  if (domain.endsWith('.au')) return 'AU';
  if (domain.endsWith('.ca')) return 'CA';
  
  return 'US';
}

export function getTrustNotes(domain: string): string {
  const adapter = getSourceAdapter(domain);
  if (adapter) return adapter.trustNotes;
  return 'Unknown source - requires manual verification';
}

export function isValidImageUrl(url: string, domain: string): boolean {
  const adapter = getSourceAdapter(domain);
  if (!adapter) return true;
  
  return adapter.imagePatterns.some(pattern => pattern.test(url));
}

export function getAllSupportedDomains(): string[] {
  return Object.keys(SOURCE_ADAPTERS);
}
