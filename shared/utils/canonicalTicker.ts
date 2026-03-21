/**
 * CANONICAL TICKER SYMBOL SYSTEM (v2 - LOCKED)
 * 
 * Rules (STRICT):
 * - Volume 1 is NEVER written (implied)
 * - Publication year of Volume 1 is IMPLIED
 * - If Volume != 1: Append `v{VOL}{YEAR}` - BOTH required
 * - Ticker length target: 6-14 chars
 * - Machine parsing order: CLASS → SYMBOL → ISSUE → VOLUME → YEAR → STRIKE → EXPIRY
 * 
 * Format: {CLASS}-{SYMBOL}[{ISSUE}][v{VOL}{YEAR}][-{MODIFIERS}]
 */

export type AssetClassPrefix =
  | 'STK'   // Stock (individual comics/items) - ANCHOR ASSETS
  | 'CHR'   // Character (funds, not equity)
  | 'CRT'   // Creator (second-order funds)
  | 'FRN'   // Franchise (hard-capped derivatives)
  | 'ETF'   // Publisher ETFs
  | 'GEN'   // Genre ETFs
  | 'IDX'   // Market Indexes
  | 'BND'   // Bonds (IP-backed)
  | 'BDF'   // Bond Funds
  | 'OPT'   // Options (100-share lots)
  | 'LEAP'  // LEAPS (long-term options)
  | 'FUT'   // Futures
  | 'NAR'   // Narrative Derivatives
  | 'MED'   // Media/Adaptation Derivatives
  | 'LOC'   // Locations/Strongholds
  | 'ART'   // Artifacts/Unique Items
  | 'PEG'   // Currency Pegs (internal)
  | 'SYN'   // Synthetic Notes
  | 'CMP';  // Composite Exposure Instruments

export const ASSET_CLASS_LABELS: Record<AssetClassPrefix, string> = {
  STK: 'Stock',
  CHR: 'Character',
  CRT: 'Creator',
  FRN: 'Franchise',
  ETF: 'Publisher ETF',
  GEN: 'Genre ETF',
  IDX: 'Index',
  BND: 'Bond',
  BDF: 'Bond Fund',
  OPT: 'Option',
  LEAP: 'LEAP',
  FUT: 'Future',
  NAR: 'Narrative',
  MED: 'Media',
  LOC: 'Location',
  ART: 'Artifact',
  PEG: 'Currency Peg',
  SYN: 'Synthetic',
  CMP: 'Composite'
};

export const SERIES_CODES: Record<string, string> = {
  'amazing spider-man': 'ASM',
  'spectacular spider-man': 'SSM',
  'ultimate spider-man': 'USM',
  'web of spider-man': 'WSM',
  'spider-man': 'SPDR',
  'detective comics': 'DETC',
  'action comics': 'ACTC',
  'batman': 'BATM',
  'superman': 'SUPM',
  'wonder woman': 'WNDR',
  'justice league': 'JLA',
  'uncanny x-men': 'UXM',
  'x-men': 'XMEN',
  'avengers': 'AVNG',
  'fantastic four': 'FF',
  'incredible hulk': 'HULK',
  'iron man': 'IRON',
  'captain america': 'CAP',
  'thor': 'THOR',
  'daredevil': 'DARE',
  'flash': 'FLSH',
  'green lantern': 'GL',
  'aquaman': 'AQUA',
  'walking dead': 'WADE',
  'spawn': 'SPAW',
  'saga': 'SAGA',
  'invincible': 'INVC',
  'teenage mutant ninja turtles': 'TMNT',
  'transformers': 'TFRM',
  'gi joe': 'GIJ',
  'star wars': 'STRW',
  'archie': 'ARCH',
  'conan': 'CONN',
  'swamp thing': 'SWMP',
  'hellboy': 'HELL',
  'sandman': 'SAND',
  'preacher': 'PRCH',
  'watchmen': 'WCHM',
  'sin city': 'SINC',
  '300': 'THRE',
  'bone': 'BONE',
  'cerebus': 'CERB',
  'tales from the crypt': 'TFTC',
  'ec comics': 'ECCM',
  'mad magazine': 'MAD',
  'heavy metal': 'HMTL',
  'amazing fantasy': 'AMFA',
};

interface TickerInput {
  seriesName: string;
  issueNumber?: number;
  volume?: number;
  year?: number;
  assetClass?: AssetClassPrefix;
  grade?: number;
  optionType?: 'C' | 'P';
  strike?: number;
  expiry?: string;
}

interface ParsedTicker {
  prefix: AssetClassPrefix;
  seriesCode: string;
  issueNumber?: number;
  volume: number;
  year?: number;
  grade?: number;
  optionType?: 'C' | 'P';
  strike?: number;
  expiry?: string;
  isValid: boolean;
  displayName: string;
  assetType: string;
}

function normalizeSeriesName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^the\s+/i, '')
    .replace(/[^\w\s]/g, '')
    .trim();
}

export function getSeriesCode(seriesName: string): string {
  const normalized = normalizeSeriesName(seriesName);
  
  if (SERIES_CODES[normalized]) {
    return SERIES_CODES[normalized];
  }
  
  for (const [key, code] of Object.entries(SERIES_CODES)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return code;
    }
  }
  
  const words = normalized.split(/\s+/).filter(w => w.length > 0);
  if (words.length >= 2) {
    return words.map(w => w[0].toUpperCase()).slice(0, 4).join('');
  }
  
  return normalized.toUpperCase().replace(/[AEIOU]/g, '').slice(0, 4) || 
         normalized.toUpperCase().slice(0, 4);
}

export function generateCanonicalTicker(input: TickerInput): string {
  const {
    seriesName,
    issueNumber,
    volume = 1,
    year,
    assetClass = 'STK',
    grade,
    optionType,
    strike,
    expiry
  } = input;
  
  const seriesCode = getSeriesCode(seriesName);
  
  let ticker = `${assetClass}-${seriesCode}`;
  
  if (issueNumber !== undefined) {
    ticker += `${issueNumber}`;
  }
  
  if (volume !== 1) {
    if (!year) {
      throw new Error(`Volume ${volume} requires a year. Format: v${volume}${year}`);
    }
    ticker += `v${volume}${year}`;
  }
  
  if (assetClass === 'OPT' || assetClass === 'LEAP') {
    if (optionType && strike && expiry) {
      ticker += `-${optionType}${strike}-${expiry}`;
    }
  }
  
  if (grade !== undefined && grade > 0 && assetClass === 'STK') {
    const gradeStr = grade.toFixed(1).replace('.', '');
    ticker += `-${gradeStr}`;
  }
  
  return ticker;
}

export function parseCanonicalTicker(ticker: string): ParsedTicker {
  const gradePattern = /-(\d{2})$/;
  const gradeMatch = ticker.match(gradePattern);
  let grade: number | undefined;
  let tickerWithoutGrade = ticker;
  
  if (gradeMatch) {
    grade = parseInt(gradeMatch[1]) / 10;
    tickerWithoutGrade = ticker.replace(gradePattern, '');
  }
  
  const optionPattern = /-([CP])(\d+(?:\.\d+)?)-(\d{4})$/;
  const optionMatch = tickerWithoutGrade.match(optionPattern);
  let optionType: 'C' | 'P' | undefined;
  let strike: number | undefined;
  let expiry: string | undefined;
  
  if (optionMatch) {
    optionType = optionMatch[1] as 'C' | 'P';
    strike = parseFloat(optionMatch[2]);
    expiry = optionMatch[3];
    tickerWithoutGrade = tickerWithoutGrade.replace(optionPattern, '');
  }
  
  const volumePattern = /v(\d+)(\d{4})$/;
  const volumeMatch = tickerWithoutGrade.match(volumePattern);
  let volume = 1;
  let year: number | undefined;
  let baseTickerPart = tickerWithoutGrade;
  
  if (volumeMatch) {
    volume = parseInt(volumeMatch[1]);
    year = parseInt(volumeMatch[2]);
    baseTickerPart = tickerWithoutGrade.replace(volumePattern, '');
  }
  
  const mainPattern = /^([A-Z]{2,4})-([A-Z0-9]{2,6})(\d*)$/;
  const mainMatch = baseTickerPart.match(mainPattern);
  
  if (!mainMatch) {
    return {
      prefix: 'STK',
      seriesCode: 'UNKN',
      volume: 1,
      isValid: false,
      displayName: ticker,
      assetType: 'stock'
    };
  }
  
  const prefix = mainMatch[1] as AssetClassPrefix;
  const seriesCode = mainMatch[2];
  const issueNumber = mainMatch[3] ? parseInt(mainMatch[3]) : undefined;
  
  let displayName = seriesCode;
  let assetType = ASSET_CLASS_LABELS[prefix] || 'Unknown';
  
  if (issueNumber !== undefined) {
    displayName = `${seriesCode} #${issueNumber}`;
    if (volume !== 1) {
      displayName = `${seriesCode} Vol ${volume} #${issueNumber} (${year})`;
    }
  }
  
  if (grade !== undefined) {
    displayName += ` [${grade.toFixed(1)}]`;
  }
  
  if (optionType) {
    displayName += ` ${optionType === 'C' ? 'Call' : 'Put'} $${strike} ${expiry}`;
  }
  
  return {
    prefix,
    seriesCode,
    issueNumber,
    volume,
    year,
    grade,
    optionType,
    strike,
    expiry,
    isValid: true,
    displayName,
    assetType
  };
}

export function isVolume1Ticker(ticker: string): boolean {
  return !ticker.includes('v');
}

export function formatTickerForDisplay(ticker: string): string {
  const parsed = parseCanonicalTicker(ticker);
  if (!parsed.isValid) return ticker;
  return parsed.displayName;
}

export function validateTicker(ticker: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  const prefixMatch = ticker.match(/^([A-Z]{2,4})-/);
  if (!prefixMatch) {
    errors.push('Missing or invalid asset class prefix (e.g., STK-, CHR-)');
  } else {
    const prefix = prefixMatch[1];
    if (!ASSET_CLASS_LABELS[prefix as AssetClassPrefix]) {
      errors.push(`Unknown asset class prefix: ${prefix}`);
    }
  }
  
  const volumePattern = /v(\d+)(\d{4})/;
  const hasVolume = ticker.match(/v\d/);
  
  if (hasVolume) {
    const match = ticker.match(volumePattern);
    if (!match) {
      errors.push('Volume notation requires both volume number and year: vXYYYY');
    } else {
      const vol = parseInt(match[1]);
      const yr = parseInt(match[2]);
      
      if (vol === 1) {
        errors.push('Volume 1 should NOT be written (it is implied)');
      }
      if (yr < 1900 || yr > 2100) {
        errors.push(`Year ${yr} seems invalid`);
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

export const CANONICAL_EXAMPLES = [
  { ticker: 'STK-SAGA1', description: 'Saga #1 (Vol 1 implied)' },
  { ticker: 'STK-ASM129', description: 'Amazing Spider-Man #129 (Vol 1 implied)' },
  { ticker: 'STK-SAGA1v22018', description: 'Saga Vol 2 #1 (2018)' },
  { ticker: 'STK-SAGA1-98', description: 'Saga #1 CGC 9.8' },
  { ticker: 'CHR-SPDR', description: 'Spider-Man Character Fund' },
  { ticker: 'CHR-SPAWN', description: 'Spawn Character Fund' },
  { ticker: 'CRT-BENDIS', description: 'Brian Bendis Creator Fund' },
  { ticker: 'CRT-KIRBY', description: 'Jack Kirby Creator Fund' },
  { ticker: 'FRN-MARVEL', description: 'Marvel Franchise' },
  { ticker: 'FRN-WALKINGD', description: 'Walking Dead Franchise' },
  { ticker: 'ETF-IMAGE', description: 'Image Comics Publisher ETF' },
  { ticker: 'ETF-DC', description: 'DC Comics Publisher ETF' },
  { ticker: 'GEN-HORROR', description: 'Horror Genre ETF' },
  { ticker: 'GEN-SCIFI', description: 'Sci-Fi Genre ETF' },
  { ticker: 'IDX-CE50', description: 'Comic Elite 50 Index' },
  { ticker: 'IDX-PPIX100', description: 'Panel Profits Index 100' },
  { ticker: 'BND-SAGA2030', description: 'Saga IP Bond 2030' },
  { ticker: 'BND-BATMAN2028', description: 'Batman IP Bond 2028' },
  { ticker: 'BDF-IMAGECORE', description: 'Image Core Bond Fund' },
  { ticker: 'OPT-SAGA1-C45-0625', description: 'Saga #1 Call $45 Jun 2025' },
  { ticker: 'OPT-SPAWN1-P30-0926', description: 'Spawn #1 Put $30 Sep 2026' },
  { ticker: 'LEAP-SAGA1-C60-2027', description: 'Saga #1 LEAP Call $60 2027' },
  { ticker: 'FUT-MARVEL-Q42025', description: 'Marvel Q4 2025 Future' },
  { ticker: 'NAR-SAGA', description: 'Saga Narrative Derivative' },
  { ticker: 'NAR-KRAVEN', description: 'Kraven Narrative Derivative' },
  { ticker: 'MED-SAGA', description: 'Saga Media/Adaptation Derivative' },
  { ticker: 'MED-BATMAN', description: 'Batman Media Derivative' },
  { ticker: 'LOC-GOTHAM', description: 'Gotham Location Asset' },
  { ticker: 'LOC-WAKANDA', description: 'Wakanda Location Asset' },
  { ticker: 'ART-MJOLNIR', description: 'Mjolnir Artifact' },
  { ticker: 'ART-INFINITYG', description: 'Infinity Gauntlet Artifact' },
  { ticker: 'PEG-PANELUSD', description: 'Panel USD Currency Peg' },
  { ticker: 'SYN-MARVELBASKET', description: 'Marvel Synthetic Basket' },
  { ticker: 'CMP-SPAWNCORE', description: 'Spawn Core Composite' },
];
