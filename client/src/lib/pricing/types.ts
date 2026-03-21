export type AssetType = 'stock' | 'bond' | 'etf' | 'derivative' | 'gadget' | 'location' | 'character' | 'team' | 'nft' | 'crypto' | 'fund';
export type StockSubtype = 'key_cover' | 'common_cover' | 'variant' | 'grail';
export type BondSubtype = 'publisher_bond' | 'franchise_bond' | 'creator_bond';
export type ETFSubtype = 'era_etf' | 'publisher_etf' | 'genre_etf' | 'character_etf' | 'franchise_etf';
export type DerivativeSubtype = 'call_option' | 'put_option' | 'future' | 'speculation_future';
export type GadgetSubtype = 'weapon' | 'armor' | 'vehicle' | 'artifact' | 'technology' | 'mystical';
export type LocationSubtype = 'city' | 'headquarters' | 'dimension' | 'planet' | 'landmark' | 'secret_base';
export type CharacterSubtype = 'superhero' | 'supervillain' | 'antihero' | 'sidekick' | 'cosmic_entity';
export type TeamSubtype = 'hero_team' | 'villain_team' | 'cosmic_team' | 'street_level' | 'covert_ops';
export type NFTSubtype = 'cover_art' | 'character_portrait' | 'moment' | 'collectible' | 'legendary';
export type CryptoSubtype = 'utility_token' | 'governance_token' | 'meme_token' | 'stablecoin';
export type FundSubtype = 'index_fund' | 'hedge_fund' | 'venture_fund' | 'collector_fund';

export type CharacterTier = 'a_list' | 'b_list' | 'c_list' | 'foreign' | 'villain' | 'sidekick' | 'team';
export type PublisherTier = 'major' | 'mid_tier' | 'indie' | 'underground';
export type KeyIssueTier = 'mega_grail' | 'major_key' | 'minor_key' | 'spec' | 'common';
export type Era = 'golden' | 'silver' | 'bronze' | 'copper' | 'modern' | 'post_modern';

export interface CharacterContext {
  name: string;
  tier: CharacterTier;
  franchises: string[];
  firstAppearanceIssueId?: string;
  appearanceCount?: number;
  mediaPresence?: {
    movies: number;
    tvShows: number;
    games: number;
    announced: boolean;
  };
}

export interface CreatorContext {
  name: string;
  role: 'writer' | 'artist' | 'cover_artist' | 'editor' | 'inker' | 'colorist';
  popularity: number;
  coverCount?: number;
  significantRuns?: string[];
  currentlyActive?: boolean;
}

export interface PublisherContext {
  name: string;
  tier: PublisherTier;
  marketShare: number;
  avgLiquidity: number;
  volatility: number;
}

export interface StorylineContext {
  name: string;
  significance: 'legendary' | 'classic' | 'notable' | 'standard';
  crossoverLevel: 'universe' | 'multi_title' | 'single_title' | 'arc';
  issueCount: number;
}

export interface FranchiseContext {
  name: string;
  publisher: string;
  characterCount: number;
  movieCount: number;
  tvShowCount: number;
  merchandiseValue: number;
  upcomingMedia?: boolean;
}

export interface CoverRarityContext {
  variantType: 'regular' | 'ratio' | 'incentive' | 'convention' | 'newsstand' | 'foreign' | 'error' | 'sketch' | 'virgin';
  variantRatio?: string;
  printRunEstimate?: number;
  censusPopulation?: number;
  cgcPopulation?: number;
  cbcsPopulation?: number;
}

export interface GradeContext {
  grade: number;
  certification?: 'cgc' | 'cbcs' | 'pgx' | 'raw';
  isRestored?: boolean;
  restorationLevel?: 'slight' | 'moderate' | 'extensive';
  label?: 'universal' | 'signature_series' | 'qualified' | 'restored';
}

export interface MarketContext {
  recentSalesVelocity?: number;
  auctionFrequency?: number;
  speculationHeat?: number;
  mediaAnnouncement?: boolean;
  announcementType?: 'movie' | 'tv' | 'game' | 'reboot';
  seasonalFactor?: number;
}

export interface StockContext {
  type: 'stock';
  subtype: StockSubtype;
  issueId: string;
  seriesName: string;
  issueNumber: number;
  year: number;
  era: Era;
  publisher: PublisherContext;
  characters: CharacterContext[];
  creators: CreatorContext[];
  storylines: StorylineContext[];
  franchises: FranchiseContext[];
  coverRarity: CoverRarityContext;
  grade?: GradeContext;
  isKeyIssue: boolean;
  keyCategory?: string;
  keyTier: KeyIssueTier;
  baseValue: number;
  market?: MarketContext;
}

export interface BondContext {
  type: 'bond';
  subtype: BondSubtype;
  bondId: string;
  name: string;
  issuer: string;
  maturityYears: number;
  parValue: number;
  publisher?: PublisherContext;
  franchise?: FranchiseContext;
  creator?: CreatorContext;
  stabilityScore: number;
  historicalVolatility: number;
}

export interface ETFContext {
  type: 'etf';
  subtype: ETFSubtype;
  etfId: string;
  name: string;
  constituents: {
    assetId: string;
    weight: number;
    currentPrice: number;
  }[];
  era?: Era;
  publisher?: PublisherContext;
  genre?: string;
  characters?: CharacterContext[];
  franchise?: FranchiseContext;
  rebalanceFrequency: 'daily' | 'weekly' | 'monthly';
  expenseRatio: number;
}

export interface DerivativeContext {
  type: 'derivative';
  subtype: DerivativeSubtype;
  derivativeId: string;
  name: string;
  underlyingAssetId: string;
  underlyingPrice: number;
  strikePrice: number;
  expirationDays: number;
  impliedVolatility: number;
  eventProbability?: number;
  eventType?: 'movie_release' | 'tv_premiere' | 'reboot' | 'death' | 'resurrection';
}

export interface GadgetContext {
  type: 'gadget';
  subtype: GadgetSubtype;
  gadgetId: string;
  name: string;
  owner: string;
  publisher: string;
  powerLevel: number;
  iconicValue: number;
  firstAppearanceYear: number;
  mediaAppearances: number;
  isUnique: boolean;
  materials?: string[];
  abilities?: string[];
  franchises: string[];
}

export interface LocationContext {
  type: 'location';
  subtype: LocationSubtype;
  locationId: string;
  name: string;
  publisher: string;
  significance: 'legendary' | 'major' | 'notable' | 'minor';
  firstAppearanceYear: number;
  mediaAppearances: number;
  associatedCharacters: string[];
  associatedTeams: string[];
  eventCount: number;
  populationSize?: 'massive' | 'large' | 'medium' | 'small' | 'uninhabited';
}

export interface CharacterAssetContext {
  type: 'character';
  subtype: CharacterSubtype;
  characterId: string;
  name: string;
  realName?: string;
  publisher: string;
  tier: CharacterTier;
  powerLevel: number;
  intelligence: number;
  popularity: number;
  firstAppearanceYear: number;
  firstAppearanceIssue?: string;
  mediaPresence: {
    movies: number;
    tvShows: number;
    games: number;
    upcomingProjects: number;
  };
  franchises: string[];
  teams: string[];
  archetypes: string[];
  isAlive: boolean;
  deathCount: number;
}

export interface TeamContext {
  type: 'team';
  subtype: TeamSubtype;
  teamId: string;
  name: string;
  publisher: string;
  memberCount: number;
  activeMembers: string[];
  notableAlumni: string[];
  powerRating: number;
  popularityScore: number;
  firstAppearanceYear: number;
  mediaAppearances: number;
  franchiseValue: number;
  eventParticipation: number;
  headquarters?: string;
}

export interface NFTContext {
  type: 'nft';
  subtype: NFTSubtype;
  nftId: string;
  name: string;
  collection: string;
  artist?: string;
  edition: number;
  maxEdition: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
  mintDate: Date;
  lastSalePrice?: number;
  floorPrice: number;
  trait: string[];
  utility?: string[];
}

export interface CryptoContext {
  type: 'crypto';
  subtype: CryptoSubtype;
  tokenId: string;
  name: string;
  symbol: string;
  totalSupply: number;
  circulatingSupply: number;
  marketCap: number;
  backedBy?: string;
  utility: string[];
  stakingAPY?: number;
  liquidityDepth: number;
  volatility24h: number;
}

export interface FundContext {
  type: 'fund';
  subtype: FundSubtype;
  fundId: string;
  name: string;
  manager: string;
  aum: number;
  holdings: {
    assetId: string;
    assetType: AssetType;
    allocation: number;
    currentValue: number;
  }[];
  performanceYTD: number;
  performance1Y: number;
  expenseRatio: number;
  minInvestment: number;
  lockupPeriod?: number;
  strategy: string;
}

export type PricingContext = 
  | StockContext 
  | BondContext 
  | ETFContext 
  | DerivativeContext
  | GadgetContext
  | LocationContext
  | CharacterAssetContext
  | TeamContext
  | NFTContext
  | CryptoContext
  | FundContext;

export interface WeightOutput {
  weight: number;
  breakdown: Record<string, number | string | boolean>;
  confidence: number;
}

export interface StockPricingResult {
  type: 'stock';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    characterProminence: WeightOutput;
    publisherLiquidity: WeightOutput;
    creatorImpact: WeightOutput;
    storylineSignificance: WeightOutput;
    coverRarity: WeightOutput;
    franchiseValue: WeightOutput;
    marketDynamics: WeightOutput;
    grade: WeightOutput;
    era: WeightOutput;
    keyIssue: WeightOutput;
  };
  totalMultiplier: number;
  floor: number;
  ceiling: number;
  wasFloorApplied: boolean;
  wasCeilingApplied: boolean;
}

export interface BondPricingResult {
  type: 'bond';
  price: number;
  parValue: number;
  couponYield: number;
  currentYield: number;
  yieldToMaturity: number;
  duration: number;
  riskPremium: number;
  creditRating: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC';
}

export interface ETFPricingResult {
  type: 'etf';
  nav: number;
  sharePrice: number;
  premium: number;
  discount: number;
  expenseRatio: number;
  constituentCount: number;
  totalWeight: number;
  diversificationScore: number;
  liquidityScore: number;
}

export interface DerivativePricingResult {
  type: 'derivative';
  premium: number;
  intrinsicValue: number;
  timeValue: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  impliedVolatility: number;
  breakeven: number;
}

export interface GadgetPricingResult {
  type: 'gadget';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    powerLevel: WeightOutput;
    iconicValue: WeightOutput;
    mediaPresence: WeightOutput;
    scarcity: WeightOutput;
    ownerProminence: WeightOutput;
  };
  totalMultiplier: number;
}

export interface LocationPricingResult {
  type: 'location';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    significance: WeightOutput;
    mediaPresence: WeightOutput;
    eventHistory: WeightOutput;
    characterAssociation: WeightOutput;
  };
  totalMultiplier: number;
}

export interface CharacterPricingResult {
  type: 'character';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    tierValue: WeightOutput;
    powerLevel: WeightOutput;
    popularity: WeightOutput;
    mediaPresence: WeightOutput;
    firstAppearanceValue: WeightOutput;
    franchiseValue: WeightOutput;
  };
  totalMultiplier: number;
}

export interface TeamPricingResult {
  type: 'team';
  fairMarketValue: number;
  sharePrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    memberValue: WeightOutput;
    powerRating: WeightOutput;
    popularity: WeightOutput;
    mediaPresence: WeightOutput;
    franchiseValue: WeightOutput;
  };
  totalMultiplier: number;
}

export interface NFTPricingResult {
  type: 'nft';
  fairMarketValue: number;
  floorPrice: number;
  priceChange24h: number;
  volume: number;
  weights: {
    rarity: WeightOutput;
    edition: WeightOutput;
    artistValue: WeightOutput;
    collectionStrength: WeightOutput;
    utility: WeightOutput;
  };
  totalMultiplier: number;
}

export interface CryptoPricingResult {
  type: 'crypto';
  fairMarketValue: number;
  price: number;
  sharePrice: number;
  marketCap: number;
  priceChange24h: number;
  volume24h: number;
  weights: {
    utility: WeightOutput;
    liquidity: WeightOutput;
    backing: WeightOutput;
    momentum: WeightOutput;
  };
  totalMultiplier: number;
  fullyDilutedValue: number;
}

export interface FundPricingResult {
  type: 'fund';
  fairMarketValue: number;
  nav: number;
  sharePrice: number;
  priceChange24h: number;
  aum: number;
  weights: {
    performance: WeightOutput;
    diversification: WeightOutput;
    managerReputation: WeightOutput;
    strategy: WeightOutput;
  };
  totalMultiplier: number;
  expenseRatio: number;
}

export type PricingResult = 
  | StockPricingResult 
  | BondPricingResult 
  | ETFPricingResult 
  | DerivativePricingResult
  | GadgetPricingResult
  | LocationPricingResult
  | CharacterPricingResult
  | TeamPricingResult
  | NFTPricingResult
  | CryptoPricingResult
  | FundPricingResult;
