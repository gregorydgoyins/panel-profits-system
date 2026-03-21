const PUBLISHER_CODES: Record<string, string> = {
  'marvel': 'MRV',
  'marvel comics': 'MRV',
  'dc': 'DC',
  'dc comics': 'DC',
  'image': 'IMG',
  'image comics': 'IMG',
  'dark horse': 'DH',
  'dark horse comics': 'DH',
  'idw': 'IDW',
  'idw publishing': 'IDW',
  'boom': 'BOM',
  'boom! studios': 'BOM',
  'dynamite': 'DYN',
  'dynamite entertainment': 'DYN',
  'valiant': 'VAL',
  'valiant entertainment': 'VAL',
  'archie': 'ARC',
  'archie comics': 'ARC',
  'oni': 'ONI',
  'oni press': 'ONI',
  'aftershock': 'AFS',
  'aftershock comics': 'AFS',
  'titan': 'TIT',
  'titan comics': 'TIT',
  'vertigo': 'VRT',
  'wildstorm': 'WLD',
  'top cow': 'TCW',
  'avatar': 'AVT',
  'avatar press': 'AVT',
  'fantagraphics': 'FTG',
  'drawn & quarterly': 'DAQ',
  'first': 'FST',
  'first comics': 'FST',
  'eclipse': 'ECL',
  'eclipse comics': 'ECL',
  'malibu': 'MAL',
  'malibu comics': 'MAL',
  'comico': 'CMO',
  'dell': 'DEL',
  'dell comics': 'DEL',
  'gold key': 'GKY',
  'charlton': 'CHR',
  'charlton comics': 'CHR',
  'harvey': 'HVY',
  'harvey comics': 'HVY',
  'atlas': 'ATL',
  'atlas comics': 'ATL',
  'timely': 'TML',
  'timely comics': 'TML',
  'fawcett': 'FWC',
  'fawcett comics': 'FWC',
  'quality': 'QTY',
  'quality comics': 'QTY',
  'fiction house': 'FCH',
  'ec': 'EC',
  'ec comics': 'EC',
  'mlj': 'MLJ',
  'mlj magazines': 'MLJ',
  'centaur': 'CNT',
  'centaur publications': 'CNT',
  'fox': 'FOX',
  'fox feature syndicate': 'FOX',
  'ace': 'ACE',
  'ace magazines': 'ACE',
  'lev gleason': 'LVG',
  'lev gleason publications': 'LVG',
  'default': 'IND',
};

const ERA_CODES: Record<string, string> = {
  'platinum age': 'P',
  'platinum': 'P',
  'golden age': 'G',
  'golden': 'G',
  'silver age': 'S',
  'silver': 'S',
  'bronze age': 'B',
  'bronze': 'B',
  'copper age': 'C',
  'copper': 'C',
  'modern age': 'M',
  'modern': 'M',
  'indie age': 'I',
  'indie': 'I',
  'default': 'X',
};

const VARIANT_CODES: Record<string, string> = {
  'regular': '00',
  'standard': '00',
  'newsstand': 'NS',
  'direct': 'DR',
  'variant': 'VR',
  'virgin': 'VG',
  'incentive': 'IN',
  'sketch': 'SK',
  'blank': 'BL',
  'foil': 'FL',
  'chromium': 'CR',
  'hologram': 'HG',
  'glow': 'GW',
  'die-cut': 'DC',
  'gatefold': 'GF',
  'wraparound': 'WR',
  'lenticular': 'LT',
  'embossed': 'EM',
  'metallic': 'MT',
  '2nd print': '2P',
  '3rd print': '3P',
  '4th print': '4P',
  'reprint': 'RP',
  'ashcan': 'AS',
  'preview': 'PV',
  'retailer': 'RT',
  'convention': 'CV',
  'sdcc': 'SD',
  'nycc': 'NY',
  'exclusive': 'EX',
  'limited': 'LM',
  'gold': 'GD',
  'silver': 'SV',
  'platinum': 'PT',
  'signed': 'SG',
  'cgc': 'CG',
  'cbcs': 'CB',
  'default': '00',
};

const ASSET_TYPE_PREFIXES: Record<string, string> = {
  'stock': '',
  'bond': 'BD',
  'etf': 'EF',
  'derivative': 'DV',
  'gadget': 'GD',
  'location': 'LC',
  'franchise': 'FR',
  'superhero': 'SH',
  'superteam': 'ST',
  'keyissue': 'KY',
};

function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function getPublisherCode(publisher: string): string {
  const normalized = normalizeString(publisher);
  return PUBLISHER_CODES[normalized] || PUBLISHER_CODES['default'];
}

function getEraCode(era: string | undefined): string {
  if (!era) return ERA_CODES['default'];
  const normalized = normalizeString(era);
  return ERA_CODES[normalized] || ERA_CODES['default'];
}

function getVariantCode(variant: string | undefined): string {
  if (!variant) return VARIANT_CODES['default'];
  const normalized = normalizeString(variant);
  
  for (const [key, code] of Object.entries(VARIANT_CODES)) {
    if (normalized.includes(normalizeString(key))) {
      return code;
    }
  }
  return VARIANT_CODES['default'];
}

function generateSeriesHash(series: string): string {
  const consonants = 'BCDFGHJKLMNPQRSTVWXYZ';
  const normalized = series
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/THE|AND|OF|A|AN/g, '');
  
  if (normalized.length === 0) return 'XXX';
  
  let hash = '';
  let charSum = 0;
  
  for (let i = 0; i < normalized.length; i++) {
    charSum += normalized.charCodeAt(i) * (i + 1);
  }
  
  for (const char of normalized) {
    if (consonants.includes(char) && hash.length < 2) {
      hash += char;
    }
  }
  
  while (hash.length < 3) {
    hash += consonants[charSum % consonants.length];
    charSum = Math.floor(charSum / consonants.length) + 1;
  }
  
  return hash.substring(0, 3);
}

function formatIssueNumber(issueNumber: string | number): string {
  const numStr = String(issueNumber).replace(/^#/, '').trim();
  
  const match = numStr.match(/^(\d+)/);
  if (match) {
    const num = parseInt(match[1]);
    if (num < 10) return num.toString();
    if (num < 100) return num.toString();
    if (num < 1000) return num.toString();
    return num.toString();
  }
  
  if (numStr.toLowerCase().includes('annual')) return 'AN1';
  if (numStr.toLowerCase().includes('special')) return 'SP1';
  if (numStr.toLowerCase().includes('giant')) return 'GT1';
  
  return 'X';
}

export interface TickerGenerationInput {
  publisher?: string;
  series: string;
  issueNumber: string | number;
  variant?: string;
  era?: string;
  assetType?: string;
}

export interface GeneratedTicker {
  symbol: string;
  components: {
    prefix: string;
    publisherCode: string;
    seriesHash: string;
    issueNumber: string;
    variantCode: string;
    eraCode: string;
  };
  displayName: string;
}

export function generateTickerSymbol(input: TickerGenerationInput): GeneratedTicker {
  const publisherCode = getPublisherCode(input.publisher || 'independent');
  const seriesHash = generateSeriesHash(input.series);
  const issueNum = formatIssueNumber(input.issueNumber);
  const variantCode = getVariantCode(input.variant);
  const eraCode = getEraCode(input.era);
  const prefix = ASSET_TYPE_PREFIXES[input.assetType || 'stock'] || '';
  
  const parts = [publisherCode, seriesHash, issueNum];
  
  if (variantCode !== '00') {
    parts.push(variantCode);
  }
  
  parts.push(eraCode);
  
  let symbol = parts.join('-');
  if (prefix) {
    symbol = `${prefix}-${symbol}`;
  }
  
  return {
    symbol,
    components: {
      prefix,
      publisherCode,
      seriesHash,
      issueNumber: issueNum,
      variantCode,
      eraCode,
    },
    displayName: `${input.series} #${input.issueNumber}`,
  };
}

export function generateBondTicker(name: string, yield_rate: number, maturityYear: number): string {
  const hash = generateSeriesHash(name);
  const yieldStr = Math.round(yield_rate * 10).toString().padStart(2, '0');
  const yearStr = maturityYear.toString().slice(-2);
  return `BD-${hash}-${yieldStr}Y-${yearStr}E`;
}

export function generateETFTicker(name: string, category: string): string {
  const hash = generateSeriesHash(name);
  const catCode = category.substring(0, 2).toUpperCase();
  return `EF-${hash}-${catCode}`;
}

export function generateDerivativeTicker(underlying: string, type: 'call' | 'put' | 'future', strike?: number, expiry?: string): string {
  const hash = generateSeriesHash(underlying);
  const typeCode = type === 'call' ? 'C' : type === 'put' ? 'P' : 'F';
  if (strike) {
    const strikeStr = strike >= 1000 ? `${Math.round(strike / 100)}H` : strike.toString();
    return `DV-${hash}-${typeCode}${strikeStr}`;
  }
  return `DV-${hash}-${typeCode}`;
}

export function generateGadgetTicker(name: string, category: string): string {
  const hash = generateSeriesHash(name);
  const catHash = generateSeriesHash(category).substring(0, 2);
  return `GD-${hash}-${catHash}`;
}

export function generateLocationTicker(name: string): string {
  const hash = generateSeriesHash(name);
  return `LC-${hash}`;
}

export function generateFranchiseTicker(name: string, publisher: string): string {
  const hash = generateSeriesHash(name);
  const pubCode = getPublisherCode(publisher);
  return `FR-${hash}-${pubCode}`;
}

export function generateHeroTicker(name: string, tier: string): string {
  const hash = generateSeriesHash(name);
  const tierCode = tier.includes('A') ? 'A' : tier.includes('B') ? 'B' : tier.includes('C') ? 'C' : 'X';
  return `SH-${hash}-${tierCode}`;
}

export function generateTeamTicker(name: string, publisher: string): string {
  const hash = generateSeriesHash(name);
  const pubCode = getPublisherCode(publisher);
  return `ST-${hash}-${pubCode}`;
}

export function decodeTickerSymbol(symbol: string): {
  assetType: string;
  publisher?: string;
  series?: string;
  issueNumber?: string;
  variant?: string;
  era?: string;
} {
  const parts = symbol.split('-');
  
  if (parts[0] === 'BD') return { assetType: 'bond' };
  if (parts[0] === 'EF') return { assetType: 'etf' };
  if (parts[0] === 'DV') return { assetType: 'derivative' };
  if (parts[0] === 'GD') return { assetType: 'gadget' };
  if (parts[0] === 'LC') return { assetType: 'location' };
  if (parts[0] === 'FR') return { assetType: 'franchise' };
  if (parts[0] === 'SH') return { assetType: 'superhero' };
  if (parts[0] === 'ST') return { assetType: 'superteam' };
  
  const publisherCode = parts[0];
  const publisher = Object.entries(PUBLISHER_CODES).find(([_, code]) => code === publisherCode)?.[0];
  
  return {
    assetType: 'stock',
    publisher,
    issueNumber: parts[2],
    era: Object.entries(ERA_CODES).find(([_, code]) => code === parts[parts.length - 1])?.[0],
  };
}

export const tickerRegistryService = {
  generateTickerSymbol,
  generateBondTicker,
  generateETFTicker,
  generateDerivativeTicker,
  generateGadgetTicker,
  generateLocationTicker,
  generateFranchiseTicker,
  generateHeroTicker,
  generateTeamTicker,
  decodeTickerSymbol,
  getPublisherCode,
  getEraCode,
  getVariantCode,
  PUBLISHER_CODES,
  ERA_CODES,
  VARIANT_CODES,
  ASSET_TYPE_PREFIXES,
};

export default tickerRegistryService;
