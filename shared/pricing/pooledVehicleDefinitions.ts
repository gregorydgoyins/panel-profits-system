import { getPublisherETFMaxWeight, getPublisherTFVMultiplier } from './anchorDerivation.js';

export type ETFCategory = 'era' | 'publisher' | 'strategy' | 'broad_universe';
export type MutualFundStrategy = 'growth' | 'value' | 'distress';
export type IndexFundType = 'panel_500' | 'golden_age' | 'silver_age' | 'bronze_age' | 'copper_age' | 'modern_age';
export type REITType = 'equity' | 'mortgage' | 'hybrid';

export interface ETFDefinition {
  id: string;
  name: string;
  ticker: string;
  category: ETFCategory;
  description: string;
  targetHoldings: number;
  selectionCriteria: ETFSelectionCriteria;
  rebalanceFrequency: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  managementFee: number;
  careerTierRequired: number;
}

export interface ETFSelectionCriteria {
  eras?: string[];
  publishers?: string[];
  minTFV?: number;
  maxTFV?: number;
  keyIssuesOnly?: boolean;
  gradingCompanies?: ('cgc' | 'pgx' | 'cbcs')[];
  gradeStates?: ('universal' | 'modified' | 'qualified' | 'signature')[];
  variantTypes?: ('raw' | 'graded')[];
  sortBy: 'tfv' | 'liquidity' | 'volume' | 'market_cap';
  sortOrder: 'asc' | 'desc';
}

export interface MutualFundDefinition {
  id: string;
  name: string;
  ticker: string;
  strategy: MutualFundStrategy;
  description: string;
  targetHoldings: number;
  managementFee: number;
  performanceFee: number;
  careerTierRequired: number;
}

export interface IndexFundDefinition {
  id: string;
  name: string;
  ticker: string;
  indexType: IndexFundType;
  description: string;
  targetHoldings: number;
  managementFee: number;
  careerTierRequired: number;
  methodology: string;
}

export interface REITDefinition {
  id: string;
  name: string;
  ticker: string;
  reitType: REITType;
  description: string;
  targetAssets: string[];
  dividendYield: number;
  managementFee: number;
  careerTierRequired: number;
}

export const CANONICAL_ETFS: ETFDefinition[] = [
  {
    id: 'etf-panel-broad',
    name: 'Panel Profits Total Market ETF',
    ticker: 'PPTM',
    category: 'broad_universe',
    description: 'Broad exposure to the entire comic equity universe across all eras and publishers',
    targetHoldings: 1000,
    selectionCriteria: {
      sortBy: 'market_cap',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.001,
    careerTierRequired: 3
  },
  {
    id: 'etf-golden-age',
    name: 'Golden Age Heroes ETF',
    ticker: 'GOLD',
    category: 'era',
    description: 'Premium exposure to 1938-1955 golden age comics - the birth of superheroes',
    targetHoldings: 200,
    selectionCriteria: {
      eras: ['golden age'],
      keyIssuesOnly: false,
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.002,
    careerTierRequired: 4
  },
  {
    id: 'etf-silver-age',
    name: 'Silver Age Revival ETF',
    ticker: 'SILV',
    category: 'era',
    description: 'Exposure to 1956-1970 silver age - Marvel revolution and DC reinvention',
    targetHoldings: 250,
    selectionCriteria: {
      eras: ['silver age'],
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.0018,
    careerTierRequired: 3
  },
  {
    id: 'etf-bronze-age',
    name: 'Bronze Age Legends ETF',
    ticker: 'BRNZ',
    category: 'era',
    description: 'Exposure to 1970-1985 bronze age - darker themes and anti-heroes',
    targetHoldings: 200,
    selectionCriteria: {
      eras: ['bronze age'],
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.0015,
    careerTierRequired: 3
  },
  {
    id: 'etf-copper-age',
    name: 'Copper Age Speculation ETF',
    ticker: 'COPR',
    category: 'era',
    description: 'Exposure to 1985-1992 copper age - speculation boom and indie rise',
    targetHoldings: 200,
    selectionCriteria: {
      eras: ['copper age'],
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.0012,
    careerTierRequired: 3
  },
  {
    id: 'etf-modern-age',
    name: 'Modern Age Growth ETF',
    ticker: 'MDRN',
    category: 'era',
    description: 'Exposure to 1992-present modern era - multimedia adaptations',
    targetHoldings: 300,
    selectionCriteria: {
      eras: ['modern'],
      sortBy: 'volume',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.001,
    careerTierRequired: 2
  },
  {
    id: 'etf-marvel',
    name: 'Marvel Universe ETF',
    ticker: 'MRVL',
    category: 'publisher',
    description: 'Concentrated exposure to Marvel Comics with P0 tier weighting',
    targetHoldings: 300,
    selectionCriteria: {
      publishers: ['Marvel Comics', 'Marvel'],
      sortBy: 'market_cap',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.0015,
    careerTierRequired: 3
  },
  {
    id: 'etf-dc',
    name: 'DC Universe ETF',
    ticker: 'DCUN',
    category: 'publisher',
    description: 'Concentrated exposure to DC Comics with P0 tier weighting',
    targetHoldings: 300,
    selectionCriteria: {
      publishers: ['DC Comics', 'DC'],
      sortBy: 'market_cap',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.0015,
    careerTierRequired: 3
  },
  {
    id: 'etf-image',
    name: 'Image Comics Growth ETF',
    ticker: 'IMGE',
    category: 'publisher',
    description: 'Exposure to Image Comics indie powerhouse with P1 tier weighting',
    targetHoldings: 150,
    selectionCriteria: {
      publishers: ['Image Comics', 'Image'],
      sortBy: 'volume',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.002,
    careerTierRequired: 4
  },
  {
    id: 'etf-indie-blend',
    name: 'Independent Publishers Blend ETF',
    ticker: 'INDE',
    category: 'publisher',
    description: 'Diversified exposure to P2-P4 tier independent publishers',
    targetHoldings: 200,
    selectionCriteria: {
      publishers: ['Dark Horse', 'IDW', 'Boom Studios', 'Dynamite', 'Valiant', 'Archie'],
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.0025,
    careerTierRequired: 4
  },
  {
    id: 'etf-key-issues',
    name: 'Key Issues Alpha ETF',
    ticker: 'KEYS',
    category: 'strategy',
    description: 'Concentrated portfolio of verified key issues - first appearances, deaths, origins',
    targetHoldings: 100,
    selectionCriteria: {
      keyIssuesOnly: true,
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.003,
    careerTierRequired: 5
  },
  {
    id: 'etf-cgc-premium',
    name: 'CGC Premium Grade ETF',
    ticker: 'CGCP',
    category: 'strategy',
    description: 'High-grade CGC certified comics - universal labels only',
    targetHoldings: 150,
    selectionCriteria: {
      gradingCompanies: ['cgc'],
      gradeStates: ['universal'],
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.002,
    careerTierRequired: 4
  },
  {
    id: 'etf-signature-series',
    name: 'Signature Series Collector ETF',
    ticker: 'SIGN',
    category: 'strategy',
    description: 'Authenticated signature comics across all grading companies',
    targetHoldings: 100,
    selectionCriteria: {
      gradeStates: ['signature'],
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'quarterly',
    managementFee: 0.0035,
    careerTierRequired: 5
  },
  {
    id: 'etf-raw-value',
    name: 'Raw Value Opportunity ETF',
    ticker: 'RAWV',
    category: 'strategy',
    description: 'Ungraded raw comics with grading upside potential',
    targetHoldings: 200,
    selectionCriteria: {
      variantTypes: ['raw'],
      minTFV: 50,
      sortBy: 'tfv',
      sortOrder: 'desc'
    },
    rebalanceFrequency: 'monthly',
    managementFee: 0.0012,
    careerTierRequired: 3
  }
];

export const CANONICAL_MUTUAL_FUNDS: MutualFundDefinition[] = [
  {
    id: 'mf-growth',
    name: 'Panel Profits Growth Fund',
    ticker: 'PPGF',
    strategy: 'growth',
    description: 'Actively managed growth-oriented portfolio seeking capital appreciation',
    targetHoldings: 150,
    managementFee: 0.015,
    performanceFee: 0.10,
    careerTierRequired: 4
  },
  {
    id: 'mf-value',
    name: 'Panel Profits Value Fund',
    ticker: 'PPVF',
    strategy: 'value',
    description: 'Value-oriented portfolio seeking underpriced comics with intrinsic value',
    targetHoldings: 100,
    managementFee: 0.012,
    performanceFee: 0.08,
    careerTierRequired: 4
  },
  {
    id: 'mf-distress',
    name: 'Panel Profits Distressed Opportunity Fund',
    ticker: 'PPDF',
    strategy: 'distress',
    description: 'Opportunistic fund targeting distressed assets and turnaround situations',
    targetHoldings: 75,
    managementFee: 0.02,
    performanceFee: 0.20,
    careerTierRequired: 6
  }
];

export const CANONICAL_INDEX_FUNDS: IndexFundDefinition[] = [
  {
    id: 'idx-panel-500',
    name: 'Panel 500 Index Fund',
    ticker: 'P500',
    indexType: 'panel_500',
    description: 'Tracks the 500 largest comics by market capitalization - the benchmark',
    targetHoldings: 500,
    managementFee: 0.0005,
    careerTierRequired: 2,
    methodology: 'Market-cap weighted selection of top 500 comics by TSP × outstanding shares'
  },
  {
    id: 'idx-golden',
    name: 'Golden Age Index Fund',
    ticker: 'GLDX',
    indexType: 'golden_age',
    description: 'Tracks all golden age comics (1938-1955) by market cap',
    targetHoldings: 250,
    managementFee: 0.0008,
    careerTierRequired: 3,
    methodology: 'Market-cap weighted selection of golden age comics'
  },
  {
    id: 'idx-silver',
    name: 'Silver Age Index Fund',
    ticker: 'SLVX',
    indexType: 'silver_age',
    description: 'Tracks all silver age comics (1956-1970) by market cap',
    targetHoldings: 300,
    managementFee: 0.0008,
    careerTierRequired: 3,
    methodology: 'Market-cap weighted selection of silver age comics'
  },
  {
    id: 'idx-bronze',
    name: 'Bronze Age Index Fund',
    ticker: 'BRNX',
    indexType: 'bronze_age',
    description: 'Tracks all bronze age comics (1970-1985) by market cap',
    targetHoldings: 250,
    managementFee: 0.0008,
    careerTierRequired: 3,
    methodology: 'Market-cap weighted selection of bronze age comics'
  },
  {
    id: 'idx-copper',
    name: 'Copper Age Index Fund',
    ticker: 'CPRX',
    indexType: 'copper_age',
    description: 'Tracks all copper age comics (1985-1992) by market cap',
    targetHoldings: 200,
    managementFee: 0.0006,
    careerTierRequired: 3,
    methodology: 'Market-cap weighted selection of copper age comics'
  },
  {
    id: 'idx-modern',
    name: 'Modern Age Index Fund',
    ticker: 'MDNX',
    indexType: 'modern_age',
    description: 'Tracks all modern age comics (1992-present) by market cap',
    targetHoldings: 400,
    managementFee: 0.0005,
    careerTierRequired: 2,
    methodology: 'Market-cap weighted selection of modern age comics'
  }
];

export const CANONICAL_REITS: REITDefinition[] = [
  {
    id: 'reit-equity',
    name: 'Panel Profits Equity REIT',
    ticker: 'PPRE',
    reitType: 'equity',
    description: 'Owns physical comic collections and earns income from lending and display fees',
    targetAssets: ['physical_collections', 'display_contracts'],
    dividendYield: 0.06,
    managementFee: 0.01,
    careerTierRequired: 5
  },
  {
    id: 'reit-mortgage',
    name: 'Panel Profits Mortgage REIT',
    ticker: 'PPMR',
    reitType: 'mortgage',
    description: 'Provides financing for comic acquisitions and earns interest income',
    targetAssets: ['acquisition_loans', 'secured_lending'],
    dividendYield: 0.08,
    managementFee: 0.012,
    careerTierRequired: 6
  },
  {
    id: 'reit-hybrid',
    name: 'Panel Profits Hybrid REIT',
    ticker: 'PPHR',
    reitType: 'hybrid',
    description: 'Balanced approach with both physical ownership and financing activities',
    targetAssets: ['physical_collections', 'acquisition_loans'],
    dividendYield: 0.07,
    managementFee: 0.011,
    careerTierRequired: 5
  }
];

export function getETFById(id: string): ETFDefinition | undefined {
  return CANONICAL_ETFS.find(etf => etf.id === id);
}

export function getETFByTicker(ticker: string): ETFDefinition | undefined {
  return CANONICAL_ETFS.find(etf => etf.ticker === ticker);
}

export function getETFsByCategory(category: ETFCategory): ETFDefinition[] {
  return CANONICAL_ETFS.filter(etf => etf.category === category);
}

export function getETFsForCareerTier(tier: number): ETFDefinition[] {
  return CANONICAL_ETFS.filter(etf => etf.careerTierRequired <= tier);
}

export function getMutualFundByTicker(ticker: string): MutualFundDefinition | undefined {
  return CANONICAL_MUTUAL_FUNDS.find(fund => fund.ticker === ticker);
}

export function getIndexFundByTicker(ticker: string): IndexFundDefinition | undefined {
  return CANONICAL_INDEX_FUNDS.find(fund => fund.ticker === ticker);
}

export function getREITByTicker(ticker: string): REITDefinition | undefined {
  return CANONICAL_REITS.find(reit => reit.ticker === ticker);
}

export function getAllPooledVehicles(): {
  etfs: ETFDefinition[];
  mutualFunds: MutualFundDefinition[];
  indexFunds: IndexFundDefinition[];
  reits: REITDefinition[];
  totalCount: number;
} {
  return {
    etfs: CANONICAL_ETFS,
    mutualFunds: CANONICAL_MUTUAL_FUNDS,
    indexFunds: CANONICAL_INDEX_FUNDS,
    reits: CANONICAL_REITS,
    totalCount: CANONICAL_ETFS.length + CANONICAL_MUTUAL_FUNDS.length + 
                CANONICAL_INDEX_FUNDS.length + CANONICAL_REITS.length
  };
}

export function getPooledVehicleCount(): {
  etfs: number;
  mutualFunds: number;
  indexFunds: number;
  reits: number;
  total: number;
} {
  return {
    etfs: CANONICAL_ETFS.length,
    mutualFunds: CANONICAL_MUTUAL_FUNDS.length,
    indexFunds: CANONICAL_INDEX_FUNDS.length,
    reits: CANONICAL_REITS.length,
    total: CANONICAL_ETFS.length + CANONICAL_MUTUAL_FUNDS.length + 
           CANONICAL_INDEX_FUNDS.length + CANONICAL_REITS.length
  };
}
