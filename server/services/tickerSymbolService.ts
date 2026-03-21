/**
 * PANEL PROFITS SYMBOL (PPS) SERVICE
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Simple, elegant ticker system inspired by NYSE/NASDAQ:
 * - 4-6 character root codes (like AAPL, MSFT)
 * - Compact suffixes for asset types and attributes
 * - Infinite unique symbols without collision
 * - Human-readable and memorable
 * 
 * Format: ROOT[-SUFFIX][.TYPE]
 * Examples:
 *   SPDR         - Spider-Man character stock
 *   CASM-129.G98 - Amazing Spider-Man #129, CGC 9.8
 *   SPDR.O7A2KC  - Spider-Man Jan 2027 $200 Call
 *   MRV.B31A5    - Marvel Bond 2031, 5% coupon
 *   GOLD.E       - Golden Age ETF
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════════════════
// CATEGORY PREFIXES (single char)
// ═══════════════════════════════════════════════════════════════════════════════

export const CATEGORY_PREFIX = {
  COMIC: 'C',      // Comic series/issues
  HERO: 'H',       // Heroes/characters
  VILLAIN: 'V',    // Villains
  CREATOR: 'R',    // Creators (artists/writers)
  GADGET: 'G',     // Gadgets/tech
  LOCATION: 'L',   // Locations
  TEAM: 'T',       // Teams
  PUBLISHER: 'P',  // Publishers
  INDEX: 'X',      // Market indices
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// ASSET TYPE SUFFIXES
// ═══════════════════════════════════════════════════════════════════════════════

export const TYPE_SUFFIX = {
  OPTION_CALL: 'C',
  OPTION_PUT: 'P',
  LEAP: 'L',
  BOND: 'B',
  ETF: 'E',
  FUTURE: 'F',
  WARRANT: 'W',
  NFT: 'N',
  FRACTIONAL: 'X',
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// CURATED ROOT SYMBOLS (marquee assets get memorable tickers)
// ═══════════════════════════════════════════════════════════════════════════════

const CURATED_ROOTS: Record<string, string> = {
  // Top Heroes (H prefix implied for character stocks)
  'spider-man': 'SPDR',
  'batman': 'BATM',
  'superman': 'SUPR',
  'iron man': 'IRNN',
  'captain america': 'CAPA',
  'wonder woman': 'WNDR',
  'wolverine': 'WLVR',
  'thor': 'THOR',
  'hulk': 'HULK',
  'flash': 'FLSH',
  'aquaman': 'AQMN',
  'black panther': 'BPNT',
  'deadpool': 'DPDL',
  'venom': 'VENM',
  
  // Top Villains
  'joker': 'JOKR',
  'thanos': 'THAN',
  'magneto': 'MAGN',
  'doctor doom': 'DOOM',
  'lex luthor': 'LXLR',
  'green goblin': 'GGRN',
  
  // Key Comic Series (C prefix)
  'amazing spider-man': 'ASM',
  'detective comics': 'DTC',
  'action comics': 'ACT',
  'uncanny x-men': 'UXM',
  'fantastic four': 'FF4',
  'avengers': 'AVG',
  'justice league': 'JLA',
  'x-men': 'XMN',
  'batman series': 'BAT',
  'superman series': 'SUP',
  'incredible hulk': 'IHK',
  'iron man series': 'IRM',
  'captain america series': 'CAP',
  'daredevil': 'DRD',
  'thor series': 'THR',
  'spawn': 'SPN',
  'walking dead': 'TWD',
  
  // Publishers
  'marvel': 'MRV',
  'dc': 'DC',
  'image': 'IMG',
  'dark horse': 'DRK',
  'idw': 'IDW',
  'boom': 'BOM',
  'valiant': 'VLT',
  
  // Gadgets
  'tesseract': 'TESS',
  'infinity gauntlet': 'INFY',
  'mjolnir': 'MJNR',
  "captain america's shield": 'SHLD',
  'iron man armor': 'ARMR',
  'web-shooters': 'WEBS',
  'eye of agamotto': 'AGMT',
  'batsuit': 'BATS',
  
  // Locations
  'wakanda': 'WKND',
  'gotham': 'GTHM',
  'metropolis': 'MTPL',
  'asgard': 'ASGD',
  'atlantis': 'ATLN',
  'latveria': 'LATV',
  'avengers mansion': 'AVMN',
  'avengers tower': 'AVTR',
  'xavier mansion': 'XMNS',
  'fortress of solitude': 'FRTS',
  
  // Eras (for ETFs)
  'golden age': 'GOLD',
  'silver age': 'SLVR',
  'bronze age': 'BRNZ',
  'copper age': 'CPPR',
  'modern age': 'MODN',
};

// ═══════════════════════════════════════════════════════════════════════════════
// BASE36 ENCODING (0-9, A-Z for compact representation)
// ═══════════════════════════════════════════════════════════════════════════════

const BASE36_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function toBase36(num: number, minLength: number = 1): string {
  if (num === 0) return '0'.padStart(minLength, '0');
  let result = '';
  let n = Math.abs(Math.floor(num));
  while (n > 0) {
    result = BASE36_CHARS[n % 36] + result;
    n = Math.floor(n / 36);
  }
  return result.padStart(minLength, '0');
}

function hashToBase36(str: string, length: number = 3): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return toBase36(Math.abs(hash), length).substring(0, length);
}

// Month encoding (1-12 → 1-C in base36, single char)
function encodeMonth(month: number): string {
  return BASE36_CHARS[month]; // 1=1, 2=2, ..., 10=A, 11=B, 12=C
}

// ═══════════════════════════════════════════════════════════════════════════════
// ROOT SYMBOL GENERATOR
// ═══════════════════════════════════════════════════════════════════════════════

export function getRootSymbol(name: string, category: keyof typeof CATEGORY_PREFIX = 'COMIC'): string {
  const nameLower = name.toLowerCase().trim();
  
  // Check curated list first
  if (CURATED_ROOTS[nameLower]) {
    return CURATED_ROOTS[nameLower];
  }
  
  // Generate deterministic 4-char code: PREFIX + 3-char hash
  const prefix = CATEGORY_PREFIX[category];
  const hash = hashToBase36(nameLower, 3);
  return `${prefix}${hash}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TICKER GENERATORS BY ASSET TYPE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Character/Hero Stock Ticker
 * Format: ROOT (4 chars)
 * Example: SPDR, BATM, HULK
 */
export function generateCharacterTicker(name: string): string {
  return getRootSymbol(name, 'HERO');
}

/**
 * Comic Issue Ticker (raw/ungraded)
 * Format: ROOT-ISSUE
 * Example: ASM-129, DTC-27, UXM-1
 */
export function generateComicTicker(series: string, issueNumber: string | number): string {
  const root = getRootSymbol(series, 'COMIC');
  const issue = toBase36(parseInt(String(issueNumber)) || 1, 1);
  return `${root}-${issue}`;
}

/**
 * Graded Comic Ticker
 * Format: ROOT-ISSUE.G##[K][S]
 * G## = Grade (98 = 9.8, 96 = 9.6)
 * K = Key issue flag
 * S = Signature Series
 * Example: ASM-129.G98K (Amazing Spider-Man #129, CGC 9.8, Key)
 */
export function generateGradedComicTicker(
  series: string,
  issueNumber: string | number,
  grade: number,
  isKey: boolean = false,
  isSignature: boolean = false
): string {
  const root = getRootSymbol(series, 'COMIC');
  const issue = toBase36(parseInt(String(issueNumber)) || 1, 1);
  const gradeCode = Math.round(grade * 10); // 9.8 → 98
  
  let ticker = `${root}-${issue}.G${gradeCode}`;
  if (isKey) ticker += 'K';
  if (isSignature) ticker += 'S';
  
  return ticker;
}

/**
 * Option Ticker
 * Format: ROOT.O[YY][M][STRIKE][C/P][L]
 * YY = Year (25, 26, 27)
 * M = Month (1-9, A=10, B=11, C=12)
 * STRIKE = Base36 encoded (strike/10)
 * C/P = Call/Put
 * L = LEAP flag (optional)
 * Example: SPDR.O7A2KC (Spider-Man Oct 2027 $200 Call) - 12 chars max
 */
export function generateOptionTicker(
  underlying: string,
  year: number,
  month: number,
  strikePrice: number,
  isCall: boolean,
  isLeap: boolean = false
): string {
  const root = getRootSymbol(underlying, 'HERO');
  const yy = String(year).slice(-1); // Last digit of year (2027 → 7)
  const m = encodeMonth(month);
  const strike = toBase36(Math.round(strikePrice / 10), 1); // $200 → 20 → K (no padding)
  const type = isCall ? 'C' : 'P';
  const leap = isLeap ? 'L' : '';
  
  return `${root}.O${yy}${m}${strike}${type}${leap}`;
}

/**
 * Bond Ticker
 * Format: ROOT.B[YY][COUPON]
 * YY = Maturity year (last 2 digits)
 * COUPON = Base36 encoded (coupon * 10)
 * Example: MRV.B315 (Marvel Bond 2031, 5% coupon) - 9 chars max
 */
export function generateBondTicker(
  issuer: string,
  maturityYear: number,
  couponRate: number
): string {
  const root = getRootSymbol(issuer, 'PUBLISHER');
  const yy = String(maturityYear).slice(-2);
  const coupon = toBase36(Math.round(couponRate * 10), 1); // 5.0% → 50 → 1E
  
  return `${root}.B${yy}${coupon}`;
}

/**
 * ETF Ticker
 * Format: ROOT.E
 * Example: MRV.E (Marvel ETF), GOLD.E (Golden Age ETF)
 */
export function generateETFTicker(name: string): string {
  const root = getRootSymbol(name, 'PUBLISHER');
  return `${root}.E`;
}

/**
 * Gadget Ticker
 * Format: ROOT (4 chars from gadget name)
 * Example: TESS, MJNR, SHLD
 */
export function generateGadgetTicker(name: string): string {
  return getRootSymbol(name, 'GADGET');
}

/**
 * Location Ticker
 * Format: ROOT (4 chars from location name)
 * Example: WKND, GTHM, ASGD
 */
export function generateLocationTicker(name: string): string {
  return getRootSymbol(name, 'LOCATION');
}

/**
 * Index Ticker
 * Format: X + NAME or curated
 * Example: XPPX (PPIX 100), XGLD (Golden Age Index)
 */
export function generateIndexTicker(name: string): string {
  const nameLower = name.toLowerCase();
  if (nameLower.includes('ppix') || nameLower.includes('panel profits')) return 'XPPX';
  if (nameLower.includes('golden')) return 'XGLD';
  if (nameLower.includes('silver')) return 'XSLV';
  if (nameLower.includes('bronze')) return 'XBRZ';
  if (nameLower.includes('hero')) return 'XHER';
  if (nameLower.includes('villain')) return 'XVIL';
  
  return `X${hashToBase36(nameLower, 3)}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// UNIVERSAL TICKER PARSER
// ═══════════════════════════════════════════════════════════════════════════════

export interface ParsedTicker {
  root: string;
  assetType: 'character' | 'comic' | 'graded' | 'option' | 'bond' | 'etf' | 'gadget' | 'location' | 'index' | 'unknown';
  issue?: number;
  grade?: number;
  isKey?: boolean;
  isSignature?: boolean;
  strikePrice?: number;
  expiryYear?: number;
  expiryMonth?: number;
  isCall?: boolean;
  isLeap?: boolean;
  couponRate?: number;
  maturityYear?: number;
}

export function parseTicker(ticker: string): ParsedTicker {
  const result: ParsedTicker = { root: '', assetType: 'unknown' };
  
  // Split by . first (instrument overlays)
  const [base, ...suffixes] = ticker.split('.');
  
  // Check for issue separator
  if (base.includes('-')) {
    const [root, issuePart] = base.split('-');
    result.root = root;
    result.issue = parseInt(issuePart, 36);
    
    // Check grade suffix
    const gradeSuffix = suffixes.find(s => s.startsWith('G'));
    if (gradeSuffix) {
      result.assetType = 'graded';
      const gradeMatch = gradeSuffix.match(/G(\d+)/);
      if (gradeMatch) result.grade = parseInt(gradeMatch[1]) / 10;
      result.isKey = gradeSuffix.includes('K');
      result.isSignature = gradeSuffix.includes('S');
    } else {
      result.assetType = 'comic';
    }
  } else {
    result.root = base;
    
    // Check suffix types
    const suffix = suffixes[0];
    if (!suffix) {
      // No suffix - character, gadget, or location
      if (base.startsWith('G')) result.assetType = 'gadget';
      else if (base.startsWith('L')) result.assetType = 'location';
      else if (base.startsWith('X')) result.assetType = 'index';
      else result.assetType = 'character';
    } else if (suffix.startsWith('O')) {
      result.assetType = 'option';
      // Parse: O[Y][M][STRIKE][C/P][L]
      const optMatch = suffix.match(/O(\d)([0-9A-C])([0-9A-Z]+)([CP])(L)?/);
      if (optMatch) {
        result.expiryYear = 2020 + parseInt(optMatch[1]);
        result.expiryMonth = parseInt(optMatch[2], 36);
        result.strikePrice = parseInt(optMatch[3], 36) * 10;
        result.isCall = optMatch[4] === 'C';
        result.isLeap = !!optMatch[5];
      }
    } else if (suffix.startsWith('B')) {
      result.assetType = 'bond';
      const bondMatch = suffix.match(/B(\d{2})([0-9A-Z]+)/);
      if (bondMatch) {
        result.maturityYear = 2000 + parseInt(bondMatch[1]);
        result.couponRate = parseInt(bondMatch[2], 36) / 10;
      }
    } else if (suffix === 'E') {
      result.assetType = 'etf';
    }
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DISPLAY HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

export function getTickerDisplayName(ticker: string): string {
  const parsed = parseTicker(ticker);
  
  switch (parsed.assetType) {
    case 'graded':
      return `${parsed.root} #${parsed.issue} ${parsed.grade?.toFixed(1)}${parsed.isKey ? ' KEY' : ''}${parsed.isSignature ? ' SS' : ''}`;
    case 'comic':
      return `${parsed.root} #${parsed.issue}`;
    case 'option':
      return `${parsed.root} ${parsed.isCall ? 'Call' : 'Put'} $${parsed.strikePrice}${parsed.isLeap ? ' LEAP' : ''}`;
    case 'bond':
      return `${parsed.root} ${parsed.couponRate?.toFixed(1)}% ${parsed.maturityYear}`;
    case 'etf':
      return `${parsed.root} ETF`;
    default:
      return ticker;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export const TickerSymbolService = {
  getRootSymbol,
  generateCharacterTicker,
  generateComicTicker,
  generateGradedComicTicker,
  generateOptionTicker,
  generateBondTicker,
  generateETFTicker,
  generateGadgetTicker,
  generateLocationTicker,
  generateIndexTicker,
  parseTicker,
  getTickerDisplayName,
  toBase36,
  CATEGORY_PREFIX,
  TYPE_SUFFIX,
  CURATED_ROOTS,
};

export default TickerSymbolService;
