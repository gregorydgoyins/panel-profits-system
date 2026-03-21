/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PANEL PROFITS - STANDALONE PORTABLE PRICING ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Complete pricing module for Linode backend integration
 * Extracted from October 9-10, 2025 Replit version
 * 
 * Features:
 * - Era-based float mechanics and scarcity calculation
 * - Grading company modifiers (CGC, CBCS, PGX)
 * - Signature series and label type handling
 * - Franchise tier weighting system
 * - Complete PPIX 100 scoring formulas
 * - Full ticker symbol generation for all asset classes
 * - Price constraints: $50 - $6,000 range
 * 
 * Compatible with: Vercel (frontend), Linode (backend), Supabase (database), Upstash (cache)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 1: TYPE DEFINITIONS
// ═══════════════════════════════════════════════════════════════════════════════

export type ComicEra = 'golden' | 'silver' | 'bronze' | 'copper' | 'modern';
export type MangaEra = 'tezuka' | 'shonen' | 'digital';
export type GradingCompany = 'CGC' | 'CBCS' | 'PGX';
export type LabelType = 'Universal' | 'Restored' | 'Signature Series' | 'Qualified';
export type OptionType = 'C' | 'P'; // Call or Put
export type MonthCode = 'JAN' | 'FEB' | 'MAR' | 'APR' | 'MAY' | 'JUN' | 'JUL' | 'AUG' | 'SEP' | 'OCT' | 'NOV' | 'DEC';

/**
 * COMPLETE ASSET CLASS TYPES
 * Covers all financial instruments in Panel Profits universe
 */
export type AssetCategory = 
  // Comic Book Core Assets
  | 'HER'   // Heroes/Superheroes
  | 'VIL'   // Villains/Supervillains
  | 'SID'   // Sidekicks
  | 'HEN'   // Henchmen
  | 'GAD'   // Gadgets/Technology
  | 'LOC'   // Locations/Places
  | 'KEY'   // Key Comic Issues
  | 'CRT'   // Creators (Artists/Writers)
  | 'TEM'   // Teams
  | 'PUB'   // Publishers
  // Financial Instruments
  | 'ETF'   // Exchange-Traded Funds
  | 'OPT'   // Options (Calls/Puts)
  | 'BND'   // Bonds (Corporate, Creator, Publisher)
  | 'LEAP'  // Long-Term Equity Anticipation Securities (>1 year options)
  | 'DRV'   // Derivatives (General)
  | 'FUT'   // Futures Contracts
  | 'WRNT'  // Warrants
  | 'SPAC'  // Special Purpose Acquisition Companies (Themed)
  | 'PREF'  // Preferred Stock
  | 'CONV'  // Convertible Bonds
  // Digital/Alternative Assets
  | 'NFT'   // NFT-Backed Comic Assets
  | 'TOK'   // Tokenized Comic Shares
  | 'FRAC'  // Fractional Ownership
  // Index Products
  | 'IDX'   // Market Indices (PPIX 100, Era Indices)
  | 'SECT'; // Sector/Themed Indices

export type InstrumentType = 
  | 'common_stock' 
  | 'preferred_stock' 
  | 'corporate_bond' 
  | 'government_bond'
  | 'creator_bond'
  | 'publisher_bond'
  | 'specialty_bond'
  | 'etf' 
  | 'equity_option' 
  | 'index_option'
  | 'warrant'
  | 'futures'
  | 'leap'
  | 'nft'
  | 'fractional';

export type CreditRating = 'AAA' | 'AA+' | 'AA' | 'AA-' | 'A+' | 'A' | 'A-' | 'BBB+' | 'BBB' | 'BBB-' | 'BB+' | 'BB' | 'B' | 'CCC' | 'D';

export interface PricingResult {
  basePrice: number;
  adjustedPrice: number;
  marketCap: number;
  float: number;
  scarcityMultiplier: number;
  gradeMultiplier: number;
  graderMultiplier: number;
  labelMultiplier: number;
  franchiseTierWeight: number;
  era: ComicEra | MangaEra;
  confidence: number;
  priceFloor: number;
  priceCeiling: number;
}

export interface FloatCalculation {
  floatEstimate: number;
  printRun: number;
  survivalRate: number;
  confidenceLevel: number;
  era: ComicEra;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 2: CONFIGURATION CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * PRICE CONSTRAINTS
 * All asset prices are constrained to this range
 */
export const PRICE_CONSTRAINTS = {
  MIN_PRICE: 50,
  MAX_PRICE: 6000,
  DEFAULT_PRICE: 100
};

/**
 * ERA CONFIGURATIONS
 * Base market values and supply caps by comic book era
 */
export const ERA_CONFIGS: Record<ComicEra, {
  baseMarketValue: number;
  totalSupply: number;
  sharesPerCopy: number;
  yearStart: number;
  yearEnd: number;
  confidenceMin: number;
  confidenceMax: number;
  survivalRateMin: number;
  survivalRateMax: number;
}> = {
  golden: {
    baseMarketValue: 1_050_000_000,
    totalSupply: 3_000,
    sharesPerCopy: 100,
    yearStart: 1938,
    yearEnd: 1955,
    confidenceMin: 0.10,
    confidenceMax: 0.25,
    survivalRateMin: 0.05,
    survivalRateMax: 0.15
  },
  silver: {
    baseMarketValue: 800_000_000,
    totalSupply: 8_000,
    sharesPerCopy: 100,
    yearStart: 1956,
    yearEnd: 1970,
    confidenceMin: 0.25,
    confidenceMax: 0.50,
    survivalRateMin: 0.10,
    survivalRateMax: 0.25
  },
  bronze: {
    baseMarketValue: 750_000_000,
    totalSupply: 15_000,
    sharesPerCopy: 100,
    yearStart: 1971,
    yearEnd: 1985,
    confidenceMin: 0.50,
    confidenceMax: 0.75,
    survivalRateMin: 0.25,
    survivalRateMax: 0.40
  },
  copper: {
    baseMarketValue: 400_000_000,
    totalSupply: 18_000,
    sharesPerCopy: 100,
    yearStart: 1986,
    yearEnd: 1999,
    confidenceMin: 0.75,
    confidenceMax: 0.90,
    survivalRateMin: 0.40,
    survivalRateMax: 0.55
  },
  modern: {
    baseMarketValue: 300_000_000,
    totalSupply: 20_000,
    sharesPerCopy: 100,
    yearStart: 2000,
    yearEnd: 2025,
    confidenceMin: 0.95,
    confidenceMax: 0.99,
    survivalRateMin: 0.60,
    survivalRateMax: 0.80
  }
};

/**
 * MANGA ERA CONFIGURATIONS
 */
export const MANGA_ERA_CONFIGS: Record<MangaEra, {
  baseMarketValue: number;
  totalSupply: number;
  yearStart: number;
  yearEnd: number;
}> = {
  tezuka: {
    baseMarketValue: 850_000_000,
    totalSupply: 10_000,
    yearStart: 1945,
    yearEnd: 1970
  },
  shonen: {
    baseMarketValue: 500_000_000,
    totalSupply: 12_000,
    yearStart: 1970,
    yearEnd: 1999
  },
  digital: {
    baseMarketValue: 250_000_000,
    totalSupply: 18_000,
    yearStart: 2000,
    yearEnd: 2025
  }
};

/**
 * GRADING COMPANY MODIFIERS
 * CGC is baseline (1.0), others adjusted relative to CGC market perception
 */
export const GRADING_COMPANY_MODIFIERS: Record<GradingCompany, number> = {
  CGC: 1.0,    // Industry standard (baseline)
  CBCS: 0.90,  // 90% of CGC value
  PGX: 0.75    // 75% of CGC value
};

/**
 * LABEL TYPE MODIFIERS
 */
export const LABEL_TYPE_MODIFIERS: Record<LabelType, number> = {
  'Universal': 1.0,           // Blue label - baseline
  'Signature Series': 1.30,   // Yellow label - 30% premium for authenticated signatures
  'Restored': 0.60,           // Purple label - 40% discount for restoration
  'Qualified': 0.85           // Green label - 15% discount for noted defects
};

/**
 * GRADE PRICE MULTIPLIERS
 * Applied to base price based on CGC numeric grade
 */
export const GRADE_MULTIPLIERS: Record<string, number> = {
  '10.0': 20.0,
  '9.9': 17.0,
  '9.8': 15.0,
  '9.6': 10.0,
  '9.4': 7.0,
  '9.2': 5.0,
  '9.0': 4.0,
  '8.5': 3.0,
  '8.0': 2.5,
  '7.5': 2.2,
  '7.0': 2.0,
  '6.5': 1.7,
  '6.0': 1.5,
  '5.5': 1.3,
  '5.0': 1.2,
  '4.5': 1.1,
  '4.0': 1.0,
  '3.5': 0.9,
  '3.0': 0.8,
  '2.5': 0.7,
  '2.0': 0.6,
  '1.5': 0.5,
  '1.0': 0.4,
  '0.5': 0.3
};

/**
 * FRANCHISE TIER WEIGHTS
 * Premium/discount based on character popularity and media presence
 */
export const FRANCHISE_TIERS: Record<1 | 2 | 3 | 4, {
  weight: number;
  description: string;
  examples: string[];
}> = {
  1: {
    weight: 1.35,
    description: 'Top-tier iconic characters with massive media presence',
    examples: ['Superman', 'Batman', 'Spider-Man', 'Wonder Woman', 'Iron Man', 'Captain America']
  },
  2: {
    weight: 1.15,
    description: 'Popular characters with significant media adaptations',
    examples: ['Miles Morales', 'Aquaman', 'Flash', 'Black Panther', 'Wolverine', 'Deadpool']
  },
  3: {
    weight: 0.90,
    description: 'Supporting characters and legacy heroes',
    examples: ['Robin', 'Bucky', 'Kid Flash', 'War Machine', 'Batgirl', 'She-Hulk']
  },
  4: {
    weight: 0.75,
    description: 'Minor characters, henchmen, and deep-cut heroes',
    examples: ['Henchmen', 'Minor villains', 'One-shot characters', 'Regional heroes']
  }
};

/**
 * CREATOR TIER WEIGHTS
 */
export const CREATOR_TIERS: Record<1 | 2 | 3 | 4, {
  weight: number;
  description: string;
  examples: string[];
}> = {
  1: {
    weight: 1.40,
    description: 'Legendary creators who defined the medium',
    examples: ['Stan Lee', 'Jack Kirby', 'Bob Kane', 'Bill Finger', 'Jerry Siegel', 'Joe Shuster']
  },
  2: {
    weight: 1.22,
    description: 'Highly influential modern masters',
    examples: ['Chris Claremont', 'Frank Miller', 'Todd McFarlane', 'Jim Lee', "Gabriele Dell'Otto"]
  },
  3: {
    weight: 1.10,
    description: 'Established professionals with strong followings',
    examples: ['Adam Hughes', 'Alex Ross', 'Fiona Staples', 'Scott Snyder', 'Brian Azzarello']
  },
  4: {
    weight: 0.80,
    description: 'Emerging or lesser-known creators',
    examples: ['New artists', 'Indie creators', 'Unknown writers']
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 3: TICKER SYMBOL FORMATS - COMPLETE LEGEND
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * COMPLETE TICKER SYMBOL FORMAT LEGEND
 * 
 * ┌────────────────────────────────────────────────────────────────────────────┐
 * │                         PANEL PROFITS TICKER LEGEND                        │
 * ├────────────────────────────────────────────────────────────────────────────┤
 * │ ASSET CLASS          │ FORMAT                        │ EXAMPLE             │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ COMIC BOOK ASSETS                                                          │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ Character Stock      │ TICKER                        │ BATM, SPDR, SUPR    │
 * │ Character (Period)   │ TICKER.PERIOD                 │ BATM.89, SPDR.NWH   │
 * │ Hierarchical         │ SERIES.YY.CATEGORY.INDEX      │ DC.39.HER.1         │
 * │ Key Issue            │ TITLE.#ISSUE                  │ ASM.#129            │
 * │ Graded Comic         │ TITLE.#ISSUE.GRADER.GRADE     │ ASM.#1.CGC.9.8      │
 * │ Signature Series     │ TITLE.#ISSUE.GRADER.GRADE.SS  │ ASM.#1.CGC.9.8.SS   │
 * │ Restored             │ TITLE.#ISSUE.GRADER.GRADE.R   │ XMEN.#1.CGC.9.6.R   │
 * │ Qualified            │ TITLE.#ISSUE.GRADER.GRADE.Q   │ FF.#52.CGC.9.4.Q    │
 * │ Creator Stock        │ CREATOR_CODE                  │ SLEE, JKRB, TMFR    │
 * │ Publisher Stock      │ PUBLISHER_CODE                │ MRV, DC, IMG, DRK   │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ OPTIONS & DERIVATIVES                                                      │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ Call Option          │ BASE.MMM.YYYY.STRIKE.C        │ BATM.MAR.2025.100.C │
 * │ Put Option           │ BASE.MMM.YYYY.STRIKE.P        │ SPDR.JUN.2025.150.P │
 * │ LEAP (>1yr)          │ BASE.MMM.YYYY.STRIKE.C.LEAP   │ BATM.JAN.2027.200.C.LEAP │
 * │ Future               │ BASE.MMM.YYYY.FUT             │ MRV.DEC.2025.FUT    │
 * │ Warrant              │ BASE.WRNT.YYYY                │ BATM.WRNT.2026      │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ BONDS                                                                      │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ Corporate Bond       │ BASE.MMM.YYYY.COUPON          │ MRV.DEC.2030.5.0    │
 * │ Creator Bond         │ CREATOR.BND.YYYY.COUPON       │ TMFR.BND.2029.4.2   │
 * │ Publisher Bond       │ PUB.BND.YYYY.COUPON           │ MRV.BND.2027.3.0    │
 * │ Specialty Bond       │ THEME.SPB.YYYY.COUPON         │ GOLD.SPB.2030.5.2   │
 * │ Convertible Bond     │ BASE.CONV.YYYY.COUPON         │ BATM.CONV.2028.4.5  │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ ETFs & FUNDS                                                               │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ Publisher ETF        │ PUB.ETF                       │ MRV.ETF, DC.ETF     │
 * │ Era ETF              │ ERA.ETF                       │ GOLD.ETF, SLVR.ETF  │
 * │ Theme ETF            │ THEME                         │ MCU, DCEU, EVIL     │
 * │ Index ETF            │ INDEX.ETF                     │ CMTI, PPIX          │
 * │ Sector ETF           │ SECTOR.ETF                    │ VIL.ETF, HER.ETF    │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ DIGITAL/ALTERNATIVE                                                        │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ NFT-Backed           │ BASE.NFT                      │ BATM.NFT, ASM1.NFT  │
 * │ Tokenized Share      │ BASE.TOK                      │ SUPR.TOK            │
 * │ Fractional           │ BASE.FRAC                     │ AC1.FRAC            │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ INDICES                                                                    │
 * ├──────────────────────┼───────────────────────────────┼─────────────────────┤
 * │ Market Index         │ INDEX_NAME                    │ PPIX100, CMI        │
 * │ Era Index            │ ERA.IDX                       │ GOLD.IDX, BRNZ.IDX  │
 * │ Sector Index         │ SECTOR.IDX                    │ HER.IDX, VIL.IDX    │
 * └──────────────────────┴───────────────────────────────┴─────────────────────┘
 */

export const TICKER_FORMATS = {
  // Comic Book Assets
  CHARACTER_STOCK: 'TICKER',                           // BATM, SPDR
  CHARACTER_PERIOD: 'TICKER.PERIOD',                   // BATM.89
  HIERARCHICAL: 'SERIES.YY.CATEGORY.INDEX',            // DC.39.HER.1
  KEY_ISSUE: 'TITLE.#ISSUE',                           // ASM.#129
  GRADED_COMIC: 'TITLE.#ISSUE.GRADER.GRADE',           // ASM.#1.CGC.9.8
  GRADED_SS: 'TITLE.#ISSUE.GRADER.GRADE.SS',           // ASM.#1.CGC.9.8.SS
  GRADED_RESTORED: 'TITLE.#ISSUE.GRADER.GRADE.R',      // XMEN.#1.CGC.9.6.R
  GRADED_QUALIFIED: 'TITLE.#ISSUE.GRADER.GRADE.Q',     // FF.#52.CGC.9.4.Q
  
  // Options & Derivatives
  CALL_OPTION: 'BASE.MMM.YYYY.STRIKE.C',               // BATM.MAR.2025.100.C
  PUT_OPTION: 'BASE.MMM.YYYY.STRIKE.P',                // SPDR.JUN.2025.150.P
  LEAP: 'BASE.MMM.YYYY.STRIKE.TYPE.LEAP',              // BATM.JAN.2027.200.C.LEAP
  FUTURE: 'BASE.MMM.YYYY.FUT',                         // MRV.DEC.2025.FUT
  WARRANT: 'BASE.WRNT.YYYY',                           // BATM.WRNT.2026
  
  // Bonds
  CORPORATE_BOND: 'BASE.MMM.YYYY.COUPON',              // MRV.DEC.2030.5.0
  CREATOR_BOND: 'CREATOR.BND.YYYY.COUPON',             // TMFR.BND.2029.4.2
  PUBLISHER_BOND: 'PUB.BND.YYYY.COUPON',               // MRV.BND.2027.3.0
  SPECIALTY_BOND: 'THEME.SPB.YYYY.COUPON',             // GOLD.SPB.2030.5.2
  CONVERTIBLE_BOND: 'BASE.CONV.YYYY.COUPON',           // BATM.CONV.2028.4.5
  
  // ETFs & Funds
  PUBLISHER_ETF: 'PUB.ETF',                            // MRV.ETF, DC.ETF
  ERA_ETF: 'ERA.ETF',                                  // GOLD.ETF, SLVR.ETF
  THEME_ETF: 'THEME',                                  // MCU, DCEU, EVIL
  INDEX_ETF: 'INDEX.ETF',                              // CMTI, PPIX
  SECTOR_ETF: 'SECTOR.ETF',                            // VIL.ETF, HER.ETF
  
  // Digital/Alternative
  NFT_BACKED: 'BASE.NFT',                              // BATM.NFT
  TOKENIZED: 'BASE.TOK',                               // SUPR.TOK
  FRACTIONAL: 'BASE.FRAC',                             // AC1.FRAC
  
  // Indices
  MARKET_INDEX: 'INDEX_NAME',                          // PPIX100, CMI
  ERA_INDEX: 'ERA.IDX',                                // GOLD.IDX
  SECTOR_INDEX: 'SECTOR.IDX'                           // HER.IDX
};

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 4: PPIX 100 SCORING FORMULAS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * TOTAL COMIC SCORE (TCS)
 * Primary valuation formula for comic book assets
 * 
 * Formula: TCS = (S × 0.30) + (CI × 0.25) + (II × 0.20) + (FP × 0.15) + (SI × 0.10)
 */
export function calculateTotalComicScore(params: {
  scarcity: number;           // S: Rarity, CGC census, print run estimates (0-100)
  culturalImpact: number;     // CI: Relevance in pop culture and media (0-100)
  industryInnovation: number; // II: Originality in format/character/storytelling (0-100)
  financialPerformance: number; // FP: Pricing trends, auction history (0-100)
  secondaryInfluencers: number; // SI: News, media, crossovers, anniversaries (0-100)
}): number {
  const { scarcity, culturalImpact, industryInnovation, financialPerformance, secondaryInfluencers } = params;
  
  return (
    (scarcity * 0.30) +
    (culturalImpact * 0.25) +
    (industryInnovation * 0.20) +
    (financialPerformance * 0.15) +
    (secondaryInfluencers * 0.10)
  );
}

/**
 * CHARACTER SCORE (CS)
 * Valuation formula for individual character stocks
 * 
 * Formula: CS = (CR × 0.4) + (NI × 0.3) + (MAI × 0.3)
 */
export function calculateCharacterScore(params: {
  culturalRelevance: number;  // CR: Character fame and influence (0-100)
  narrativeImportance: number; // NI: Centrality to stories and arcs (0-100)
  mediaAdaptationImpact: number; // MAI: Use in movies, games, shows (0-100)
}): number {
  const { culturalRelevance, narrativeImportance, mediaAdaptationImpact } = params;
  
  return (
    (culturalRelevance * 0.40) +
    (narrativeImportance * 0.30) +
    (mediaAdaptationImpact * 0.30)
  );
}

/**
 * CREATOR BOND SCORE (CRE)
 * Valuation formula for creator-backed bonds
 * 
 * Formula: CRE = (L × 0.4) + (O × 0.3) + (P × 0.3)
 */
export function calculateCreatorBondScore(params: {
  legacy: number;      // L: Historical influence and critical acclaim (0-100)
  output: number;      // O: Volume and quality of published work (0-100)
  popularity: number;  // P: Fan engagement and brand recognition (0-100)
}): number {
  const { legacy, output, popularity } = params;
  
  return (
    (legacy * 0.40) +
    (output * 0.30) +
    (popularity * 0.30)
  );
}

/**
 * PANEL PROFIT SCORE (PPS)
 * Scores individual panels based on cultural and market relevance
 * 
 * Formula: PPS = (VN × 0.4) + (RC × 0.2) + (MI × 0.2) + (RA × 0.1) + (N × 0.1)
 */
export function calculatePanelProfitScore(params: {
  visualNotoriety: number;   // VN: How iconic/recognizable the panel is (0-100)
  repeatCitation: number;    // RC: Frequency of reference across media (0-100)
  mediaInfluence: number;    // MI: Use in film or TV adaptations (0-100)
  rarity: number;            // RA: Uniqueness or limited access (0-100)
  newsRelevance: number;     // N: Current event or topical usage (0-100)
}): number {
  const { visualNotoriety, repeatCitation, mediaInfluence, rarity, newsRelevance } = params;
  
  return (
    (visualNotoriety * 0.40) +
    (repeatCitation * 0.20) +
    (mediaInfluence * 0.20) +
    (rarity * 0.10) +
    (newsRelevance * 0.10)
  );
}

/**
 * COMIC BUNDLE/ETF SCORE (BS)
 * Scores comic funds or bundles
 * 
 * Formula: BS = (Σ TCS of all items / N) + Relevance Modifier
 */
export function calculateBundleScore(params: {
  comicScores: number[];     // TCS scores for each item
  relevanceModifier: number; // Bonus for current buzz, media tie-ins, anniversaries (0-20)
}): number {
  const { comicScores, relevanceModifier } = params;
  
  if (comicScores.length === 0) return 0;
  
  const averageScore = comicScores.reduce((sum, score) => sum + score, 0) / comicScores.length;
  return averageScore + relevanceModifier;
}

/**
 * VARIANT MODIFIER (VM)
 * Adjusts score for variant covers
 * 
 * Formula: VM = (Artist Popularity × 0.3) + (Print Ratio Scarcity × 0.5) + (Media Boost × 0.2)
 */
export function calculateVariantModifier(params: {
  artistPopularity: number;    // Demand for the variant artist's work (0-100)
  printRatioScarcity: number;  // Rarity factor from print run (e.g., 1:100 = 100) (0-100)
  mediaBoost: number;          // Presence in news, trailers, fandom trends (0-100)
}): number {
  const { artistPopularity, printRatioScarcity, mediaBoost } = params;
  
  return (
    (artistPopularity * 0.30) +
    (printRatioScarcity * 0.50) +
    (mediaBoost * 0.20)
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 5: FLOAT MECHANICS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * FLOAT CALCULATION
 * Estimates surviving, tradable copies with uncertainty weighting
 * 
 * Master Formula: floatEstimate = printRun × survivalRate × (1 + (1 - confidenceLevel))
 */
export function calculateFloat(params: {
  printRun: number;
  year: number;
  era?: ComicEra;
  customSurvivalRate?: number;
  customConfidence?: number;
}): FloatCalculation {
  const { printRun, year, customSurvivalRate, customConfidence } = params;
  
  const era = params.era || determineEra(year);
  const eraConfig = ERA_CONFIGS[era];
  
  const survivalRate = customSurvivalRate ?? 
    (eraConfig.survivalRateMin + eraConfig.survivalRateMax) / 2;
  
  const confidenceLevel = customConfidence ?? 
    (eraConfig.confidenceMin + eraConfig.confidenceMax) / 2;
  
  const floatEstimate = Math.floor(
    printRun * survivalRate * (1 + (1 - confidenceLevel))
  );
  
  return {
    floatEstimate,
    printRun,
    survivalRate,
    confidenceLevel,
    era
  };
}

/**
 * Determine comic era from publication year
 */
export function determineEra(year: number): ComicEra {
  if (year <= 1955) return 'golden';
  if (year <= 1970) return 'silver';
  if (year <= 1985) return 'bronze';
  if (year <= 1999) return 'copper';
  return 'modern';
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 6: CORE PRICING ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * MAIN PRICING FUNCTION
 * Calculates asset price with all modifiers applied
 */
export function calculateAssetPrice(params: {
  basePrice: number;
  grade?: string;
  grader?: GradingCompany;
  labelType?: LabelType;
  franchiseTier?: 1 | 2 | 3 | 4;
  era?: ComicEra;
  printRun?: number;
  year?: number;
}): PricingResult {
  const {
    basePrice,
    grade = '9.0',
    grader = 'CGC',
    labelType = 'Universal',
    franchiseTier = 2,
    era = 'modern',
    printRun = 100000,
    year = 2000
  } = params;
  
  const gradeMultiplier = GRADE_MULTIPLIERS[grade] ?? 1.0;
  const graderMultiplier = GRADING_COMPANY_MODIFIERS[grader];
  const labelMultiplier = LABEL_TYPE_MODIFIERS[labelType];
  const franchiseWeight = FRANCHISE_TIERS[franchiseTier].weight;
  
  const eraConfig = ERA_CONFIGS[era];
  const floatCalc = calculateFloat({ printRun, year, era });
  
  const scarcityMultiplier = Math.min(2.0, eraConfig.totalSupply / floatCalc.floatEstimate);
  
  let adjustedPrice = basePrice 
    * gradeMultiplier 
    * graderMultiplier 
    * labelMultiplier 
    * franchiseWeight
    * scarcityMultiplier;
  
  adjustedPrice = Math.max(PRICE_CONSTRAINTS.MIN_PRICE, Math.min(PRICE_CONSTRAINTS.MAX_PRICE, adjustedPrice));
  adjustedPrice = Math.round(adjustedPrice * 100) / 100;
  
  const marketCap = adjustedPrice * floatCalc.floatEstimate;
  
  return {
    basePrice,
    adjustedPrice,
    marketCap,
    float: floatCalc.floatEstimate,
    scarcityMultiplier,
    gradeMultiplier,
    graderMultiplier,
    labelMultiplier,
    franchiseTierWeight: franchiseWeight,
    era,
    confidence: floatCalc.confidenceLevel,
    priceFloor: PRICE_CONSTRAINTS.MIN_PRICE,
    priceCeiling: PRICE_CONSTRAINTS.MAX_PRICE
  };
}

/**
 * WEIGHTED MARKET CAP CALCULATION
 * Uses real PriceCharting data and CGC census for accurate valuation
 */
export function calculateWeightedMarketCap(params: {
  gradeDistribution: Array<{ grade: string; population: number; price: number }>;
  totalFloat: number;
}): number {
  const { gradeDistribution, totalFloat } = params;
  
  let weightedSum = 0;
  let totalPopulation = 0;
  
  for (const { grade, population, price } of gradeDistribution) {
    const gradeMultiplier = GRADE_MULTIPLIERS[grade] ?? 1.0;
    weightedSum += population * price * gradeMultiplier;
    totalPopulation += population;
  }
  
  if (totalPopulation === 0) return 0;
  
  const weightedAvgPrice = weightedSum / totalPopulation;
  return weightedAvgPrice * totalFloat;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 7: TICKER GENERATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generate base ticker from character/title name
 */
export function generateBaseTicker(name: string, targetLength: number = 4): string {
  let cleaned = name
    .replace(/^(THE|AN|A)\s+/i, '')
    .replace(/'S\b/i, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  
  if (cleaned.length === 0) return 'XXXX';
  if (cleaned.length <= targetLength) return cleaned.padEnd(targetLength, 'X');
  
  const firstChar = cleaned[0];
  const rest = cleaned.substring(1);
  const consonants = rest.replace(/[AEIOU]/g, '');
  
  let result = firstChar + consonants;
  
  if (result.length > targetLength) {
    result = result.substring(0, targetLength);
  }
  
  if (result.length < targetLength) {
    const vowels = rest.replace(/[^AEIOU]/g, '');
    result = result + vowels.substring(0, targetLength - result.length);
    result = result.padEnd(targetLength, 'X');
  }
  
  return result;
}

/**
 * Generate hierarchical ticker: SERIES.YEAR.CATEGORY.INDEX
 */
export function generateHierarchicalTicker(params: {
  series: string;
  year: number;
  category: AssetCategory;
  index: number;
}): string {
  const { series, year, category, index } = params;
  
  const seriesCode = generateSeriesCode(series);
  const yearCode = String(year).slice(-2);
  
  return `${seriesCode}.${yearCode}.${category}.${index}`;
}

/**
 * Generate series code from series name
 */
function generateSeriesCode(series: string): string {
  const cleaned = series
    .replace(/^(THE|AN|A)\s+/i, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '');
  
  const words = cleaned.split(/\s+/).filter(w => w.length > 0);
  
  if (words.length >= 2) {
    const acronym = words.slice(0, 3).map(w => w[0]).join('');
    if (acronym.length >= 2) return acronym;
  }
  
  return generateBaseTicker(words.join(''), 3).substring(0, 3);
}

/**
 * Generate graded comic symbol
 */
export function generateGradedSymbol(params: {
  title: string;
  issue: string;
  grader: GradingCompany;
  grade: string;
  labelType?: LabelType;
}): string {
  const { title, issue, grader, grade, labelType = 'Universal' } = params;
  
  const titleCode = title
    .replace(/[^a-zA-Z0-9]/g, '')
    .substring(0, 8)
    .toUpperCase();
  
  let symbol = `${titleCode}.#${issue}.${grader}.${grade}`;
  
  if (labelType !== 'Universal') {
    const labelSuffix: Record<string, string> = {
      'Restored': 'R',
      'Signature Series': 'SS',
      'Qualified': 'Q'
    };
    symbol += `.${labelSuffix[labelType]}`;
  }
  
  return symbol;
}

/**
 * Generate option ticker
 */
export function generateOptionTicker(params: {
  baseTicker: string;
  month: MonthCode;
  year: number;
  strikePrice: number;
  type: OptionType;
  isLEAP?: boolean;
}): string {
  const { baseTicker, month, year, strikePrice, type, isLEAP = false } = params;
  const strike = strikePrice.toFixed(0);
  
  if (isLEAP) {
    return `${baseTicker}.${month}.${year}.${strike}.${type}.LEAP`;
  }
  
  return `${baseTicker}.${month}.${year}.${strike}.${type}`;
}

/**
 * Generate bond ticker
 */
export function generateBondTicker(params: {
  baseTicker: string;
  month: MonthCode;
  year: number;
  couponRate: number;
}): string {
  const { baseTicker, month, year, couponRate } = params;
  return `${baseTicker}.${month}.${year}.${couponRate.toFixed(1)}`;
}

/**
 * Generate ETF ticker
 */
export function generateETFTicker(seriesCode: string): string {
  return `${seriesCode}.ETF`;
}

/**
 * Generate futures ticker
 */
export function generateFuturesTicker(params: {
  baseTicker: string;
  month: MonthCode;
  year: number;
}): string {
  const { baseTicker, month, year } = params;
  return `${baseTicker}.${month}.${year}.FUT`;
}

/**
 * Generate warrant ticker
 */
export function generateWarrantTicker(params: {
  baseTicker: string;
  year: number;
}): string {
  const { baseTicker, year } = params;
  return `${baseTicker}.WRNT.${year}`;
}

/**
 * Generate NFT-backed asset ticker
 */
export function generateNFTTicker(baseTicker: string): string {
  return `${baseTicker}.NFT`;
}

/**
 * Generate tokenized asset ticker
 */
export function generateTokenizedTicker(baseTicker: string): string {
  return `${baseTicker}.TOK`;
}

/**
 * Generate fractional ownership ticker
 */
export function generateFractionalTicker(baseTicker: string): string {
  return `${baseTicker}.FRAC`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 8: BOND PRICING
// ═══════════════════════════════════════════════════════════════════════════════

export interface BondParams {
  faceValue: number;
  couponRate: number;
  yearsToMaturity: number;
  marketYield: number;
  paymentFrequency: 'annual' | 'semi-annual' | 'quarterly';
  creditRating: CreditRating;
}

/**
 * Calculate bond price using present value of cash flows
 */
export function calculateBondPrice(params: BondParams): number {
  const { faceValue, couponRate, yearsToMaturity, marketYield, paymentFrequency, creditRating } = params;
  
  const periodsPerYear = paymentFrequency === 'annual' ? 1 : 
                         paymentFrequency === 'semi-annual' ? 2 : 4;
  
  const couponPayment = (faceValue * couponRate) / periodsPerYear;
  const totalPeriods = yearsToMaturity * periodsPerYear;
  const periodYield = marketYield / periodsPerYear;
  
  const creditSpread = getCreditSpread(creditRating);
  const adjustedYield = periodYield + (creditSpread / periodsPerYear);
  
  let presentValueCoupons = 0;
  for (let i = 1; i <= totalPeriods; i++) {
    presentValueCoupons += couponPayment / Math.pow(1 + adjustedYield, i);
  }
  
  const presentValueFace = faceValue / Math.pow(1 + adjustedYield, totalPeriods);
  
  return Math.round((presentValueCoupons + presentValueFace) * 100) / 100;
}

/**
 * Get credit spread based on rating
 */
function getCreditSpread(rating: CreditRating): number {
  const spreads: Record<CreditRating, number> = {
    'AAA': 0.005,
    'AA+': 0.008,
    'AA': 0.010,
    'AA-': 0.012,
    'A+': 0.015,
    'A': 0.018,
    'A-': 0.022,
    'BBB+': 0.028,
    'BBB': 0.035,
    'BBB-': 0.045,
    'BB+': 0.060,
    'BB': 0.080,
    'B': 0.120,
    'CCC': 0.180,
    'D': 0.500
  };
  return spreads[rating] ?? 0.05;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 9: OPTIONS PRICING (BLACK-SCHOLES SIMPLIFIED)
// ═══════════════════════════════════════════════════════════════════════════════

export interface OptionParams {
  underlyingPrice: number;
  strikePrice: number;
  timeToExpiry: number; // In years
  riskFreeRate: number;
  volatility: number;
  optionType: OptionType;
}

/**
 * Simplified option pricing (approximation for game purposes)
 */
export function calculateOptionPrice(params: OptionParams): number {
  const { underlyingPrice, strikePrice, timeToExpiry, riskFreeRate, volatility, optionType } = params;
  
  const intrinsicValue = optionType === 'C' 
    ? Math.max(0, underlyingPrice - strikePrice)
    : Math.max(0, strikePrice - underlyingPrice);
  
  const timeValue = underlyingPrice * volatility * Math.sqrt(timeToExpiry) * 0.4;
  
  let optionPrice = intrinsicValue + timeValue;
  
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);
  optionPrice *= discountFactor;
  
  return Math.max(0.01, Math.round(optionPrice * 100) / 100);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 10: ETF PRICING
// ═══════════════════════════════════════════════════════════════════════════════

export interface ETFComponent {
  symbol: string;
  price: number;
  weight: number;
}

/**
 * Calculate ETF NAV from components
 */
export function calculateETFNav(params: {
  components: ETFComponent[];
  expenseRatio: number;
  shareOutstanding: number;
}): number {
  const { components, expenseRatio, shareOutstanding } = params;
  
  const totalAssetValue = components.reduce((sum, comp) => sum + (comp.price * comp.weight), 0);
  const navBeforeExpenses = totalAssetValue / shareOutstanding;
  const dailyExpense = expenseRatio / 365;
  
  return Math.round(navBeforeExpenses * (1 - dailyExpense) * 100) / 100;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 11: UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Constrain price to valid range
 */
export function constrainPrice(price: number): number {
  return Math.max(
    PRICE_CONSTRAINTS.MIN_PRICE,
    Math.min(PRICE_CONSTRAINTS.MAX_PRICE, price)
  );
}

/**
 * Format price for display
 */
export function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(price);
}

/**
 * Format market cap for display
 */
export function formatMarketCap(marketCap: number): string {
  if (marketCap >= 1_000_000_000) {
    return `$${(marketCap / 1_000_000_000).toFixed(2)}B`;
  }
  if (marketCap >= 1_000_000) {
    return `$${(marketCap / 1_000_000).toFixed(2)}M`;
  }
  if (marketCap >= 1_000) {
    return `$${(marketCap / 1_000).toFixed(2)}K`;
  }
  return formatPrice(marketCap);
}

/**
 * Parse grade string to numeric value
 */
export function parseGrade(grade: string): number {
  const cleaned = grade.replace(/[^0-9.]/g, '');
  return parseFloat(cleaned) || 0;
}

/**
 * Validate ticker format
 */
export function isValidTicker(ticker: string): boolean {
  const validPatterns = [
    /^[A-Z]{2,8}$/,                                    // Basic ticker
    /^[A-Z]{2,8}\.[A-Z0-9]{2,4}$/,                     // Ticker.Period
    /^[A-Z]{2,4}\.\d{2}\.[A-Z]{3}\.\d+$/,              // Hierarchical
    /^[A-Z]{2,8}\.#\d+\.[A-Z]{3}\.\d+\.\d$/,           // Graded
    /^[A-Z]{2,8}\.#\d+\.[A-Z]{3}\.\d+\.\d\.(SS|R|Q)$/, // Graded with label
    /^[A-Z]{2,8}\.[A-Z]{3}\.\d{4}\.\d+\.[CP]$/,        // Option
    /^[A-Z]{2,8}\.[A-Z]{3}\.\d{4}\.\d+\.[CP]\.LEAP$/,  // LEAP
    /^[A-Z]{2,8}\.[A-Z]{3}\.\d{4}\.\d+\.\d$/,          // Bond
    /^[A-Z]{2,8}\.ETF$/,                               // ETF
    /^[A-Z]{2,8}\.NFT$/,                               // NFT
    /^[A-Z]{2,8}\.TOK$/,                               // Tokenized
    /^[A-Z]{2,8}\.FRAC$/,                              // Fractional
    /^[A-Z]{2,8}\.WRNT\.\d{4}$/,                       // Warrant
    /^[A-Z]{2,8}\.[A-Z]{3}\.\d{4}\.FUT$/               // Futures
  ];
  
  return validPatterns.some(pattern => pattern.test(ticker));
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 12: EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export default {
  // Configuration
  PRICE_CONSTRAINTS,
  ERA_CONFIGS,
  MANGA_ERA_CONFIGS,
  GRADING_COMPANY_MODIFIERS,
  LABEL_TYPE_MODIFIERS,
  GRADE_MULTIPLIERS,
  FRANCHISE_TIERS,
  CREATOR_TIERS,
  TICKER_FORMATS,
  
  // Scoring Functions
  calculateTotalComicScore,
  calculateCharacterScore,
  calculateCreatorBondScore,
  calculatePanelProfitScore,
  calculateBundleScore,
  calculateVariantModifier,
  
  // Float Mechanics
  calculateFloat,
  determineEra,
  
  // Pricing Functions
  calculateAssetPrice,
  calculateWeightedMarketCap,
  calculateBondPrice,
  calculateOptionPrice,
  calculateETFNav,
  
  // Ticker Generation
  generateBaseTicker,
  generateHierarchicalTicker,
  generateGradedSymbol,
  generateOptionTicker,
  generateBondTicker,
  generateETFTicker,
  generateFuturesTicker,
  generateWarrantTicker,
  generateNFTTicker,
  generateTokenizedTicker,
  generateFractionalTicker,
  
  // Utilities
  constrainPrice,
  formatPrice,
  formatMarketCap,
  parseGrade,
  isValidTicker
};
