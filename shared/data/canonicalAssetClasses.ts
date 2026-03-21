export type AssetCategory = 'financial' | 'creative_ip' | 'alternative';

export interface CanonicalAssetClass {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: AssetCategory;
  description: string;
  typicalVolatility: number;
  tradingHours: string;
  roundLotSize: number;
}

export const CANONICAL_ASSET_CLASSES: CanonicalAssetClass[] = [
  {
    id: 'A1',
    code: 'EQUITY',
    name: 'Public Equities',
    shortName: 'Equities',
    category: 'financial',
    description: 'Stocks, publishers, media conglomerates',
    typicalVolatility: 0.02,
    tradingHours: '09:30-16:00 ET',
    roundLotSize: 100
  },
  {
    id: 'A2',
    code: 'PRIVATE',
    name: 'Private Equity / Pre-IPO',
    shortName: 'Private Equity',
    category: 'financial',
    description: 'Venture, late-stage, private placements',
    typicalVolatility: 0.05,
    tradingHours: 'OTC',
    roundLotSize: 1
  },
  {
    id: 'A3',
    code: 'BOND',
    name: 'Bonds',
    shortName: 'Bonds',
    category: 'financial',
    description: 'Government, corporate, junk bonds',
    typicalVolatility: 0.005,
    tradingHours: '08:00-17:00 ET',
    roundLotSize: 1000
  },
  {
    id: 'A4',
    code: 'DERIV',
    name: 'Derivatives',
    shortName: 'Derivatives',
    category: 'financial',
    description: 'Options, swaps, structured exposure',
    typicalVolatility: 0.08,
    tradingHours: '09:30-16:00 ET',
    roundLotSize: 100
  },
  {
    id: 'A5',
    code: 'FUTURE',
    name: 'Futures & Commodities',
    shortName: 'Futures',
    category: 'financial',
    description: 'Energy, metals, agriculture',
    typicalVolatility: 0.03,
    tradingHours: '18:00-17:00 ET (nearly 24h)',
    roundLotSize: 1
  },
  {
    id: 'A6',
    code: 'FX',
    name: 'Currencies / FX',
    shortName: 'FX',
    category: 'financial',
    description: 'Sovereign currencies, macro plays',
    typicalVolatility: 0.01,
    tradingHours: '24/5',
    roundLotSize: 10000
  },
  {
    id: 'A7',
    code: 'FUND',
    name: 'Funds',
    shortName: 'Funds',
    category: 'financial',
    description: 'Hedge funds, mutual funds, index funds',
    typicalVolatility: 0.015,
    tradingHours: 'NAV Daily',
    roundLotSize: 1
  },
  {
    id: 'A8',
    code: 'STRUCT',
    name: 'Structured Products',
    shortName: 'Structured',
    category: 'financial',
    description: 'ETFs, ETNs, CDO-style instruments',
    typicalVolatility: 0.02,
    tradingHours: '09:30-16:00 ET',
    roundLotSize: 100
  },
  {
    id: 'A9',
    code: 'CHAR',
    name: 'Character IP',
    shortName: 'Characters',
    category: 'creative_ip',
    description: 'Heroes, villains, teams',
    typicalVolatility: 0.04,
    tradingHours: 'Continuous',
    roundLotSize: 100
  },
  {
    id: 'A10',
    code: 'CREATOR',
    name: 'Creator IP',
    shortName: 'Creators',
    category: 'creative_ip',
    description: 'Writers, artists, showrunners; reputation-weighted',
    typicalVolatility: 0.06,
    tradingHours: 'Continuous',
    roundLotSize: 100
  },
  {
    id: 'A11',
    code: 'KEY',
    name: 'Key Issues',
    shortName: 'Key Issues',
    category: 'creative_ip',
    description: 'First appearances, grails, canon pivots',
    typicalVolatility: 0.05,
    tradingHours: 'Continuous',
    roundLotSize: 1
  },
  {
    id: 'A12',
    code: 'FRAN',
    name: 'Franchises / Universes',
    shortName: 'Franchises',
    category: 'creative_ip',
    description: 'Cross-media narrative containers',
    typicalVolatility: 0.025,
    tradingHours: 'Continuous',
    roundLotSize: 100
  },
  {
    id: 'A13',
    code: 'ADAPT',
    name: 'Adaptations',
    shortName: 'Adaptations',
    category: 'creative_ip',
    description: 'Film, TV, games tied to IP',
    typicalVolatility: 0.07,
    tradingHours: 'Continuous',
    roundLotSize: 100
  },
  {
    id: 'A14',
    code: 'LICENSE',
    name: 'Licensing & Merch Rights',
    shortName: 'Licensing',
    category: 'creative_ip',
    description: 'Downstream monetization instruments',
    typicalVolatility: 0.03,
    tradingHours: 'Continuous',
    roundLotSize: 100
  },
  {
    id: 'A15',
    code: 'CRYPTO',
    name: 'Cryptocurrencies / Digital Assets',
    shortName: 'Crypto',
    category: 'alternative',
    description: 'Digital currencies and tokens',
    typicalVolatility: 0.10,
    tradingHours: '24/7',
    roundLotSize: 1
  },
  {
    id: 'A16',
    code: 'NFT',
    name: 'NFTs / Digital Collectibles',
    shortName: 'NFTs',
    category: 'alternative',
    description: 'Digital art and collectibles',
    typicalVolatility: 0.15,
    tradingHours: '24/7',
    roundLotSize: 1
  },
  {
    id: 'A17',
    code: 'REAL',
    name: 'Real Assets',
    shortName: 'Real Assets',
    category: 'alternative',
    description: 'Physical comics, art, props',
    typicalVolatility: 0.02,
    tradingHours: 'Auction-based',
    roundLotSize: 1
  },
  {
    id: 'A18',
    code: 'REP',
    name: 'Reputation Instruments',
    shortName: 'Reputation',
    category: 'alternative',
    description: 'Sentiment, influence, trust indices',
    typicalVolatility: 0.04,
    tradingHours: 'Continuous',
    roundLotSize: 100
  },
  {
    id: 'A19',
    code: 'INDEX',
    name: 'Synthetic Indices',
    shortName: 'Indices',
    category: 'alternative',
    description: 'CE50, PPIX, universe baskets',
    typicalVolatility: 0.015,
    tradingHours: 'Continuous',
    roundLotSize: 1
  },
  {
    id: 'A20',
    code: 'IPOPT',
    name: 'Options on IP',
    shortName: 'IP Options',
    category: 'alternative',
    description: 'Derivatives on Characters, Creators, Franchises',
    typicalVolatility: 0.12,
    tradingHours: 'Continuous',
    roundLotSize: 100
  }
];

export const ASSET_CLASSES_BY_CATEGORY: Record<AssetCategory, CanonicalAssetClass[]> = {
  financial: CANONICAL_ASSET_CLASSES.filter(a => a.category === 'financial'),
  creative_ip: CANONICAL_ASSET_CLASSES.filter(a => a.category === 'creative_ip'),
  alternative: CANONICAL_ASSET_CLASSES.filter(a => a.category === 'alternative')
};

export function getAssetClassById(id: string): CanonicalAssetClass | undefined {
  return CANONICAL_ASSET_CLASSES.find(a => a.id === id);
}

export function getAssetClassByCode(code: string): CanonicalAssetClass | undefined {
  return CANONICAL_ASSET_CLASSES.find(a => a.code === code);
}
