import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { sql } from 'drizzle-orm';
import * as cheerio from 'cheerio';

function getDb() {
  const client = dbPool;
  return drizzle(client);
}

// ========== TYPES ==========

interface SeriesManifest {
  series: string;
  publisher: string;
  totalIssues: number;
  firstIssue: number;
  lastIssue: number;
  annuals?: number;
  specials?: number;
  variants?: VariantInfo[];
  source: string;
  confidence: number;
}

interface VariantInfo {
  issueNumber: string;
  variantType: 'newsstand' | 'direct' | 'price_variant' | 'retailer_incentive' | 'second_print' | 'foreign';
  region?: string; // 'US', 'UK', 'Canada', 'Australia', 'Italy', 'France', 'Germany'
  priceCode?: string; // '9d', '10p', '35c', etc.
  ratio?: string; // '1:10', '1:25', '1:100' for incentive variants
}

interface GapReport {
  series: string;
  publisher: string;
  expectedIssues: number;
  catalogedIssues: number;
  missingIssues: number[];
  missingVariants: VariantInfo[];
  coveragePercent: number;
  status: 'complete' | 'incomplete' | 'needs_review';
}

interface PublisherCompleteness {
  publisher: string;
  era: string;
  totalSeriesExpected: number;
  totalSeriesCataloged: number;
  totalIssuesExpected: number;
  totalIssuesCataloged: number;
  totalVariantsExpected: number;
  totalVariantsCataloged: number;
  completionPercent: number;
  status: 'in_progress' | 'verified_complete' | 'needs_review';
  gapReport: GapReport[];
  lastVerified: Date;
}

// ========== SOURCE ADAPTERS ==========

class ComicVineAdapter {
  private apiKey: string | null;
  
  constructor() {
    this.apiKey = process.env.COMICVINE_API_KEY || null;
  }
  
  async getSeriesManifest(seriesName: string, publisher: string): Promise<SeriesManifest | null> {
    if (!this.apiKey) {
      console.log('[ComicVine] No API key - skipping');
      return null;
    }
    
    try {
      const query = encodeURIComponent(`${seriesName} ${publisher}`);
      const url = `https://comicvine.gamespot.com/api/search/?api_key=${this.apiKey}&format=json&query=${query}&resources=volume&limit=1`;
      
      const response = await fetch(url, {
        headers: { 'User-Agent': 'PanelProfits/1.0' }
      });
      
      if (!response.ok) return null;
      
      const data = await response.json();
      const volume = data.results?.[0];
      
      if (!volume) return null;
      
      return {
        series: volume.name,
        publisher: volume.publisher?.name || publisher,
        totalIssues: volume.count_of_issues || 0,
        firstIssue: 1,
        lastIssue: volume.count_of_issues || 0,
        source: 'comicvine',
        confidence: 0.9
      };
    } catch (error) {
      console.error('[ComicVine] Error:', error);
      return null;
    }
  }
}

class GCDAdapter {
  async getSeriesManifest(seriesName: string, publisher: string): Promise<SeriesManifest | null> {
    try {
      const query = encodeURIComponent(seriesName);
      const url = `https://www.comics.org/search/advanced/process/?target=series&series_name=${query}`;
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html'
        }
      });
      
      if (response.status === 403) {
        console.log('[GCD] Blocked by Cloudflare');
        return null;
      }
      
      const html = await response.text();
      const $ = cheerio.load(html);
      
      // Parse issue count from GCD results
      const issueCountText = $('td:contains("issues")').first().text();
      const match = issueCountText.match(/(\d+)\s*issues/);
      const totalIssues = match ? parseInt(match[1]) : 0;
      
      if (totalIssues === 0) return null;
      
      return {
        series: seriesName,
        publisher,
        totalIssues,
        firstIssue: 1,
        lastIssue: totalIssues,
        source: 'gcd',
        confidence: 0.95
      };
    } catch (error) {
      return null;
    }
  }
}

class WikipediaAdapter {
  async getSeriesManifest(seriesName: string, publisher: string): Promise<SeriesManifest | null> {
    try {
      const query = encodeURIComponent(`${seriesName} comic book`);
      const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${query}&format=json&origin=*`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      const pageTitle = data.query?.search?.[0]?.title;
      if (!pageTitle) return null;
      
      // Fetch the page content
      const pageUrl = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}&format=json&origin=*`;
      const pageResponse = await fetch(pageUrl);
      const pageData = await pageResponse.json();
      
      const html = pageData.parse?.text?.['*'] || '';
      const $ = cheerio.load(html);
      
      // Look for issue count in infobox
      const issuesText = $('th:contains("No. of issues")').next('td').text();
      const match = issuesText.match(/(\d+)/);
      const totalIssues = match ? parseInt(match[1]) : 0;
      
      if (totalIssues === 0) return null;
      
      return {
        series: seriesName,
        publisher,
        totalIssues,
        firstIssue: 1,
        lastIssue: totalIssues,
        source: 'wikipedia',
        confidence: 0.7
      };
    } catch (error) {
      return null;
    }
  }
}

// ========== ERA-SPECIFIC SERIES MANIFESTS (Authoritative) ==========
// Focus: Golden Age (1938-1956) and Silver Age (1956-1970) ONLY

const ERA_MANIFESTS: Record<string, Record<string, SeriesManifest>> = {
  'Golden Age': {
    // DC Comics - Golden Age (1938-1956)
    'Action Comics': {
      series: 'Action Comics',
      publisher: 'DC Comics',
      totalIssues: 220,  // #1 (1938) - #220 (1956)
      firstIssue: 1,
      lastIssue: 220,
      source: 'authoritative',
      confidence: 1.0
    },
    'Detective Comics': {
      series: 'Detective Comics',
      publisher: 'DC Comics',
      totalIssues: 235,  // #1 (1937) - #235 (1956)
      firstIssue: 1,
      lastIssue: 235,
      source: 'authoritative',
      confidence: 1.0
    },
    'Batman': {
      series: 'Batman',
      publisher: 'DC Comics',
      totalIssues: 100,  // #1 (1940) - #100 (1956)
      firstIssue: 1,
      lastIssue: 100,
      source: 'authoritative',
      confidence: 1.0
    },
    'Superman': {
      series: 'Superman',
      publisher: 'DC Comics',
      totalIssues: 105,  // #1 (1939) - #105 (1956)
      firstIssue: 1,
      lastIssue: 105,
      source: 'authoritative',
      confidence: 1.0
    },
    'Wonder Woman': {
      series: 'Wonder Woman',
      publisher: 'DC Comics',
      totalIssues: 85,   // #1 (1942) - #85 (1956)
      firstIssue: 1,
      lastIssue: 85,
      source: 'authoritative',
      confidence: 1.0
    },
    'Flash Comics': {
      series: 'Flash Comics',
      publisher: 'DC Comics',
      totalIssues: 104,  // #1 (1940) - #104 (1949)
      firstIssue: 1,
      lastIssue: 104,
      source: 'authoritative',
      confidence: 1.0
    },
    'Green Lantern': {
      series: 'Green Lantern',
      publisher: 'DC Comics',
      totalIssues: 38,   // #1 (1941) - #38 (1949)
      firstIssue: 1,
      lastIssue: 38,
      source: 'authoritative',
      confidence: 1.0
    },
    'All-Star Comics': {
      series: 'All-Star Comics',
      publisher: 'DC Comics',
      totalIssues: 57,   // #1 (1940) - #57 (1951)
      firstIssue: 1,
      lastIssue: 57,
      source: 'authoritative',
      confidence: 1.0
    },
    'Adventure Comics': {
      series: 'Adventure Comics',
      publisher: 'DC Comics',
      totalIssues: 220,  // #32 (1938) - #252 (1956) - ~220 issues
      firstIssue: 32,
      lastIssue: 252,
      source: 'authoritative',
      confidence: 1.0
    },
    'Sensation Comics': {
      series: 'Sensation Comics',
      publisher: 'DC Comics',
      totalIssues: 109,  // #1 (1942) - #109 (1952)
      firstIssue: 1,
      lastIssue: 109,
      source: 'authoritative',
      confidence: 1.0
    },
    // Timely/Marvel - Golden Age
    'Captain America Comics': {
      series: 'Captain America Comics',
      publisher: 'Timely Comics',
      totalIssues: 75,   // #1 (1941) - #75 (1950)
      firstIssue: 1,
      lastIssue: 75,
      source: 'authoritative',
      confidence: 1.0
    },
    'Marvel Mystery Comics': {
      series: 'Marvel Mystery Comics',
      publisher: 'Timely Comics',
      totalIssues: 92,   // #1 (1939) - #92 (1949)
      firstIssue: 1,
      lastIssue: 92,
      source: 'authoritative',
      confidence: 1.0
    },
    'Human Torch': {
      series: 'Human Torch',
      publisher: 'Timely Comics',
      totalIssues: 38,   // #2 (1940) - #38 (1954)
      firstIssue: 2,
      lastIssue: 38,
      source: 'authoritative',
      confidence: 1.0
    },
    'Sub-Mariner Comics': {
      series: 'Sub-Mariner Comics',
      publisher: 'Timely Comics',
      totalIssues: 42,   // #1 (1941) - #42 (1955)
      firstIssue: 1,
      lastIssue: 42,
      source: 'authoritative',
      confidence: 1.0
    },
    // Fawcett Comics - Golden Age
    'Whiz Comics': {
      series: 'Whiz Comics',
      publisher: 'Fawcett Comics',
      totalIssues: 155,  // #2 (1940) - #155 (1953)
      firstIssue: 2,
      lastIssue: 155,
      source: 'authoritative',
      confidence: 1.0
    },
    'Captain Marvel Adventures': {
      series: 'Captain Marvel Adventures',
      publisher: 'Fawcett Comics',
      totalIssues: 150,  // #1 (1941) - #150 (1953)
      firstIssue: 1,
      lastIssue: 150,
      source: 'authoritative',
      confidence: 1.0
    },
    'Marvel Family': {
      series: 'Marvel Family',
      publisher: 'Fawcett Comics',
      totalIssues: 89,   // #1 (1945) - #89 (1954)
      firstIssue: 1,
      lastIssue: 89,
      source: 'authoritative',
      confidence: 1.0
    },
    // Quality Comics - Golden Age
    'Police Comics': {
      series: 'Police Comics',
      publisher: 'Quality Comics',
      totalIssues: 127,  // #1 (1941) - #127 (1953)
      firstIssue: 1,
      lastIssue: 127,
      source: 'authoritative',
      confidence: 1.0
    },
    'Plastic Man': {
      series: 'Plastic Man',
      publisher: 'Quality Comics',
      totalIssues: 64,   // #1 (1943) - #64 (1956)
      firstIssue: 1,
      lastIssue: 64,
      source: 'authoritative',
      confidence: 1.0
    },
    'Blackhawk': {
      series: 'Blackhawk',
      publisher: 'Quality Comics',
      totalIssues: 107,  // #9 (1944) - #107 (1956) at Quality
      firstIssue: 9,
      lastIssue: 107,
      source: 'authoritative',
      confidence: 1.0
    },
    // EC Comics - Golden Age
    'Tales from the Crypt': {
      series: 'Tales from the Crypt',
      publisher: 'EC Comics',
      totalIssues: 27,   // #20 (1950) - #46 (1955)
      firstIssue: 20,
      lastIssue: 46,
      source: 'authoritative',
      confidence: 1.0
    },
    'Vault of Horror': {
      series: 'Vault of Horror',
      publisher: 'EC Comics',
      totalIssues: 29,   // #12 (1950) - #40 (1955)
      firstIssue: 12,
      lastIssue: 40,
      source: 'authoritative',
      confidence: 1.0
    },
    'Weird Science': {
      series: 'Weird Science',
      publisher: 'EC Comics',
      totalIssues: 22,   // #12 (1950) - #22 (1953)
      firstIssue: 12,
      lastIssue: 22,
      source: 'authoritative',
      confidence: 1.0
    },
    'Weird Fantasy': {
      series: 'Weird Fantasy',
      publisher: 'EC Comics',
      totalIssues: 22,   // #13 (1950) - #22 (1953)
      firstIssue: 13,
      lastIssue: 22,
      source: 'authoritative',
      confidence: 1.0
    }
  },
  
  'Silver Age': {
    // DC Comics - Silver Age (1956-1970)
    'Action Comics': {
      series: 'Action Comics',
      publisher: 'DC Comics',
      totalIssues: 175,  // #221 (1956) - #395 (1970)
      firstIssue: 221,
      lastIssue: 395,
      source: 'authoritative',
      confidence: 1.0
    },
    'Detective Comics': {
      series: 'Detective Comics',
      publisher: 'DC Comics',
      totalIssues: 170,  // #236 (1956) - #405 (1970)
      firstIssue: 236,
      lastIssue: 405,
      source: 'authoritative',
      confidence: 1.0
    },
    'Batman': {
      series: 'Batman',
      publisher: 'DC Comics',
      totalIssues: 127,  // #101 (1956) - #227 (1970)
      firstIssue: 101,
      lastIssue: 227,
      source: 'authoritative',
      confidence: 1.0
    },
    'Superman': {
      series: 'Superman',
      publisher: 'DC Comics',
      totalIssues: 127,  // #106 (1956) - #233 (1970)
      firstIssue: 106,
      lastIssue: 233,
      source: 'authoritative',
      confidence: 1.0
    },
    'Wonder Woman': {
      series: 'Wonder Woman',
      publisher: 'DC Comics',
      totalIssues: 107,  // #86 (1956) - #192 (1970)
      firstIssue: 86,
      lastIssue: 192,
      source: 'authoritative',
      confidence: 1.0
    },
    'The Flash': {
      series: 'The Flash',
      publisher: 'DC Comics',
      totalIssues: 95,   // #105 (1959) - #200 (1970)
      firstIssue: 105,
      lastIssue: 200,
      source: 'authoritative',
      confidence: 1.0
    },
    'Green Lantern': {
      series: 'Green Lantern',
      publisher: 'DC Comics',
      totalIssues: 76,   // #1 (1960) - #76 (1970)
      firstIssue: 1,
      lastIssue: 76,
      source: 'authoritative',
      confidence: 1.0
    },
    'Justice League of America': {
      series: 'Justice League of America',
      publisher: 'DC Comics',
      totalIssues: 83,   // #1 (1960) - #83 (1970)
      firstIssue: 1,
      lastIssue: 83,
      source: 'authoritative',
      confidence: 1.0
    },
    'Brave and the Bold': {
      series: 'Brave and the Bold',
      publisher: 'DC Comics',
      totalIssues: 66,   // #25 (1959) - #91 (1970) - key Silver Age
      firstIssue: 25,
      lastIssue: 91,
      source: 'authoritative',
      confidence: 1.0
    },
    // Marvel Comics - Silver Age
    'Amazing Spider-Man': {
      series: 'Amazing Spider-Man',
      publisher: 'Marvel Comics',
      totalIssues: 90,   // #1 (1963) - #90 (1970)
      firstIssue: 1,
      lastIssue: 90,
      source: 'authoritative',
      confidence: 1.0
    },
    'Fantastic Four': {
      series: 'Fantastic Four',
      publisher: 'Marvel Comics',
      totalIssues: 105,  // #1 (1961) - #105 (1970)
      firstIssue: 1,
      lastIssue: 105,
      source: 'authoritative',
      confidence: 1.0
    },
    'X-Men': {
      series: 'X-Men',
      publisher: 'Marvel Comics',
      totalIssues: 66,   // #1 (1963) - #66 (1970)
      firstIssue: 1,
      lastIssue: 66,
      source: 'authoritative',
      confidence: 1.0
    },
    'Avengers': {
      series: 'Avengers',
      publisher: 'Marvel Comics',
      totalIssues: 83,   // #1 (1963) - #83 (1970)
      firstIssue: 1,
      lastIssue: 83,
      source: 'authoritative',
      confidence: 1.0
    },
    'Thor': {
      series: 'Thor',
      publisher: 'Marvel Comics',
      totalIssues: 83,   // Journey into Mystery #83 (1962) - Thor #183 (1970)
      firstIssue: 83,
      lastIssue: 183,
      source: 'authoritative',
      confidence: 1.0
    },
    'Iron Man': {
      series: 'Iron Man',
      publisher: 'Marvel Comics',
      totalIssues: 33,   // #1 (1968) - #33 (1970)
      firstIssue: 1,
      lastIssue: 33,
      source: 'authoritative',
      confidence: 1.0
    },
    'Captain America': {
      series: 'Captain America',
      publisher: 'Marvel Comics',
      totalIssues: 33,   // #100 (1968) - #133 (1970)
      firstIssue: 100,
      lastIssue: 133,
      source: 'authoritative',
      confidence: 1.0
    },
    'Daredevil': {
      series: 'Daredevil',
      publisher: 'Marvel Comics',
      totalIssues: 72,   // #1 (1964) - #72 (1970)
      firstIssue: 1,
      lastIssue: 72,
      source: 'authoritative',
      confidence: 1.0
    },
    'Incredible Hulk': {
      series: 'Incredible Hulk',
      publisher: 'Marvel Comics',
      totalIssues: 6,    // #1 (1962) - #6 (1963) original run
      firstIssue: 1,
      lastIssue: 6,
      source: 'authoritative',
      confidence: 1.0
    },
    'Tales of Suspense': {
      series: 'Tales of Suspense',
      publisher: 'Marvel Comics',
      totalIssues: 60,   // #39 (1963) - #99 (1968) - Iron Man/Cap
      firstIssue: 39,
      lastIssue: 99,
      source: 'authoritative',
      confidence: 1.0
    },
    'Tales to Astonish': {
      series: 'Tales to Astonish',
      publisher: 'Marvel Comics',
      totalIssues: 65,   // #35 (1962) - #101 (1968) - Ant-Man/Hulk
      firstIssue: 35,
      lastIssue: 101,
      source: 'authoritative',
      confidence: 1.0
    },
    'Strange Tales': {
      series: 'Strange Tales',
      publisher: 'Marvel Comics',
      totalIssues: 67,   // #101 (1962) - #168 (1968) - Dr. Strange/Nick Fury
      firstIssue: 101,
      lastIssue: 168,
      source: 'authoritative',
      confidence: 1.0
    },
    // Charlton Comics - Silver Age
    'Blue Beetle': {
      series: 'Blue Beetle',
      publisher: 'Charlton Comics',
      totalIssues: 5,    // #1 (1967) - #5 (1968)
      firstIssue: 1,
      lastIssue: 5,
      source: 'authoritative',
      confidence: 1.0
    },
    'Captain Atom': {
      series: 'Captain Atom',
      publisher: 'Charlton Comics',
      totalIssues: 89,   // #78 (1965) - #89 (1967)
      firstIssue: 78,
      lastIssue: 89,
      source: 'authoritative',
      confidence: 1.0
    },
    'The Question': {
      series: 'The Question',
      publisher: 'Charlton Comics',
      totalIssues: 4,    // Backup in Blue Beetle #1-5 + Mysterious Suspense #1
      firstIssue: 1,
      lastIssue: 4,
      source: 'authoritative',
      confidence: 1.0
    }
  }
};

// Legacy fallback for backward compatibility
const AUTHORITATIVE_MANIFESTS: Record<string, SeriesManifest> = {
  ...ERA_MANIFESTS['Golden Age'],
  ...ERA_MANIFESTS['Silver Age']
};

// ========== FOREIGN PUBLISHERS ==========

const FOREIGN_PUBLISHERS = {
  'UK': {
    'IPC Magazines': ['2000 AD', 'Battle Picture Weekly', 'Action', 'Starlord'],
    'DC Thomson': ['The Beano', 'The Dandy', 'Commando', 'Warlord'],
    'Marvel UK': ['Mighty World of Marvel', 'Spider-Man Comics Weekly', 'The Avengers']
  },
  'Australia': {
    'K.G. Murray': ['Super Adventure Comic', 'Super Giant', 'All Favourites Comic'],
    'Horwitz Publications': ['Adventure Comics', 'Planet Comics', 'Doomed']
  },
  'Italy': {
    'Edizioni Corno': ['L\'Uomo Ragno', 'I Fantastici Quattro', 'Gli Albi dei Super-Eroi'],
    'Panini Comics': ['Marvel Italia']
  },
  'France': {
    'Editions Lug': ['Strange', 'Spidey', 'Nova', 'Titans'],
    'Semic': ['Fantastiques', 'Vengeur']
  },
  'Germany': {
    'Williams Verlag': ['Hit Comics', 'Superman', 'Batman'],
    'Condor': ['Die Spinne', 'Die Fantastischen Vier']
  },
  'Mexico': {
    'Editorial Novaro': ['Superman', 'Batman', 'Aventuras de la Vida Real']
  }
};

// ========== PRICE VARIANT DEFINITIONS ==========

const PRICE_VARIANTS: Record<string, VariantInfo[]> = {
  // UK Pence variants (1960s-1980s)
  'UK_PENCE': [
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '9d' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '10d' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '1s' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '5p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '10p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '12p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '15p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '20p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '25p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '30p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '40p' },
    { issueNumber: '*', variantType: 'price_variant', region: 'UK', priceCode: '50p' }
  ],
  // Canadian price variants
  'CANADA': [
    { issueNumber: '*', variantType: 'price_variant', region: 'Canada', priceCode: '75¢' },
    { issueNumber: '*', variantType: 'price_variant', region: 'Canada', priceCode: '95¢' },
    { issueNumber: '*', variantType: 'price_variant', region: 'Canada', priceCode: '$1.00' },
    { issueNumber: '*', variantType: 'price_variant', region: 'Canada', priceCode: '$1.25' }
  ],
  // Australian price variants
  'AUSTRALIA': [
    { issueNumber: '*', variantType: 'price_variant', region: 'Australia', priceCode: '12c' },
    { issueNumber: '*', variantType: 'price_variant', region: 'Australia', priceCode: '15c' },
    { issueNumber: '*', variantType: 'price_variant', region: 'Australia', priceCode: '20c' }
  ]
};

// ========== COMPLETENESS VERIFICATION SERVICE ==========

class CompletenessVerificationService {
  private comicVine: ComicVineAdapter;
  private gcd: GCDAdapter;
  private wikipedia: WikipediaAdapter;
  
  constructor() {
    this.comicVine = new ComicVineAdapter();
    this.gcd = new GCDAdapter();
    this.wikipedia = new WikipediaAdapter();
  }
  
  // Get authoritative issue count for a series from multiple sources
  async getSeriesManifest(series: string, publisher: string): Promise<SeriesManifest> {
    // Check authoritative manifests first
    if (AUTHORITATIVE_MANIFESTS[series]) {
      return AUTHORITATIVE_MANIFESTS[series];
    }
    
    // Try multiple sources in parallel
    const [comicVine, gcd, wikipedia] = await Promise.all([
      this.comicVine.getSeriesManifest(series, publisher),
      this.gcd.getSeriesManifest(series, publisher),
      this.wikipedia.getSeriesManifest(series, publisher)
    ]);
    
    // Merge results, prefer highest confidence
    const manifests = [comicVine, gcd, wikipedia].filter(Boolean) as SeriesManifest[];
    
    if (manifests.length === 0) {
      // Fallback: estimate from known patterns
      return {
        series,
        publisher,
        totalIssues: 200, // Conservative estimate
        firstIssue: 1,
        lastIssue: 200,
        source: 'estimated',
        confidence: 0.3
      };
    }
    
    // Take highest issue count from trusted sources
    manifests.sort((a, b) => {
      if (b.confidence !== a.confidence) return b.confidence - a.confidence;
      return b.totalIssues - a.totalIssues;
    });
    
    return manifests[0];
  }
  
  // Check completeness of a series in our catalog
  async checkSeriesCompleteness(series: string, publisher: string): Promise<GapReport> {
    const db = getDb();
    
    // Get authoritative manifest
    const manifest = await this.getSeriesManifest(series, publisher);
    
    // Get cataloged issues from database
    const result = await db.query(sql`
      SELECT DISTINCT issue_number 
      FROM comic_issues 
      WHERE series = ${series} 
      AND cover_image_url IS NOT NULL
      ORDER BY issue_number
    `);
    
    const catalogedIssues = new Set(
      (result.rows as { issue_number: string }[])
        .map(r => parseInt(r.issue_number))
        .filter(n => !isNaN(n))
    );
    
    // Find missing issues
    const missingIssues: number[] = [];
    for (let i = manifest.firstIssue; i <= manifest.lastIssue; i++) {
      if (!catalogedIssues.has(i)) {
        missingIssues.push(i);
      }
    }
    
    const coveragePercent = ((manifest.totalIssues - missingIssues.length) / manifest.totalIssues) * 100;
    
    let status: 'complete' | 'incomplete' | 'needs_review' = 'incomplete';
    if (coveragePercent >= 99) status = 'complete';
    else if (coveragePercent >= 90) status = 'needs_review';
    
    return {
      series,
      publisher,
      expectedIssues: manifest.totalIssues,
      catalogedIssues: catalogedIssues.size,
      missingIssues,
      missingVariants: [], // TODO: Check variant coverage
      coveragePercent: Math.round(coveragePercent * 100) / 100,
      status
    };
  }
  
  // Check completeness for an entire publisher
  async checkPublisherCompleteness(publisher: string, era: string): Promise<PublisherCompleteness> {
    const db = getDb();
    
    // Get all series for this publisher from our catalog
    const seriesResult = await db.query(sql`
      SELECT DISTINCT series, COUNT(*) as issue_count
      FROM comic_issues
      WHERE publisher = ${publisher}
      AND era = ${era}
      AND cover_image_url IS NOT NULL
      GROUP BY series
    `);
    
    const catalogedSeries = seriesResult.rows as { series: string; issue_count: string }[];
    
    let totalIssuesExpected = 0;
    let totalIssuesCataloged = 0;
    const gapReports: GapReport[] = [];
    
    // Check each series
    for (const { series, issue_count } of catalogedSeries) {
      const gapReport = await this.checkSeriesCompleteness(series, publisher);
      gapReports.push(gapReport);
      
      totalIssuesExpected += gapReport.expectedIssues;
      totalIssuesCataloged += parseInt(issue_count);
    }
    
    const completionPercent = totalIssuesExpected > 0 
      ? (totalIssuesCataloged / totalIssuesExpected) * 100 
      : 0;
    
    let status: 'in_progress' | 'verified_complete' | 'needs_review' = 'in_progress';
    if (completionPercent >= 99) status = 'verified_complete';
    else if (completionPercent >= 80) status = 'needs_review';
    
    return {
      publisher,
      era,
      totalSeriesExpected: catalogedSeries.length, // TODO: Get authoritative series count
      totalSeriesCataloged: catalogedSeries.length,
      totalIssuesExpected,
      totalIssuesCataloged,
      totalVariantsExpected: 0, // TODO: Calculate variant expectations
      totalVariantsCataloged: 0,
      completionPercent: Math.round(completionPercent * 100) / 100,
      status,
      gapReport: gapReports,
      lastVerified: new Date()
    };
  }
  
  // Get issues beyond 199 cap using pagination/alternative sources
  async fetchExtendedIssues(series: string, publisher: string, startIssue: number): Promise<void> {
    console.log(`[Completeness] Fetching extended issues for ${series} starting at #${startIssue}`);
    
    const manifest = await this.getSeriesManifest(series, publisher);
    
    if (manifest.totalIssues <= 199) {
      console.log(`[Completeness] ${series} has only ${manifest.totalIssues} issues, no extension needed`);
      return;
    }
    
    console.log(`[Completeness] ${series} has ${manifest.totalIssues} issues - need to fetch #${startIssue}-${manifest.lastIssue}`);
    
    // Strategy 1: Try Cover Browser pagination (if supported)
    // Strategy 2: Use ComicVine API for individual issue covers
    // Strategy 3: Use Internet Archive for public domain
    // Strategy 4: Use MyComicShop for available covers
    
    // For now, log the gap - actual fetching will be implemented based on source availability
    const gap = manifest.totalIssues - startIssue + 1;
    console.log(`[Completeness] GAP IDENTIFIED: ${series} missing ~${gap} issues from #${startIssue} to #${manifest.lastIssue}`);
  }
  
  // Run full completeness check for all publishers in an era
  async runFullCompletenessCheck(era: string): Promise<PublisherCompleteness[]> {
    const db = getDb();
    
    // Get all publishers in this era
    const publisherResult = await db.query(sql`
      SELECT DISTINCT publisher
      FROM comic_issues
      WHERE era = ${era}
      AND publisher IS NOT NULL
      AND publisher != 'Unknown'
    `);
    
    const publishers = (publisherResult.rows as { publisher: string }[]).map(r => r.publisher);
    
    console.log(`[Completeness] Checking ${publishers.length} publishers in ${era}...`);
    
    const results: PublisherCompleteness[] = [];
    
    for (const publisher of publishers) {
      const completeness = await this.checkPublisherCompleteness(publisher, era);
      results.push(completeness);
      
      console.log(`[Completeness] ${publisher}: ${completeness.completionPercent}% complete (${completeness.totalIssuesCataloged}/${completeness.totalIssuesExpected} issues)`);
    }
    
    return results;
  }
  
  // Get foreign publisher list
  getForeignPublishers(): typeof FOREIGN_PUBLISHERS {
    return FOREIGN_PUBLISHERS;
  }
  
  // Get price variant definitions
  getPriceVariants(): typeof PRICE_VARIANTS {
    return PRICE_VARIANTS;
  }
}

export const completenessVerificationService = new CompletenessVerificationService();
