import { marketMovingNewsService } from './marketMovingNewsService.js';
import { tickerRegistryService } from './tickerRegistryService.js';

export interface TickerAsset {
  symbol: string;
  name: string;
  assetType: 'stock' | 'bond' | 'etf' | 'derivative' | 'gadget' | 'location' | 'franchise' | 'superhero' | 'superteam' | 'keyissue';
  currentPrice: number;
  changePercent: number;
  volume: number;
  category: string;
  rarity?: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  gradedPrice?: number;
  lotSize?: number;
}

type LabelType = 'universal' | 'signature_series' | 'qualified' | 'restored';
type Certification = 'cgc' | 'cbcs' | 'pgx' | 'raw';

interface StockDef {
  series: string;
  issue: number;
  publisher: string;
  basePrice98: number;
  era: string;
  rarity: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  grade?: number;
  label?: LabelType;
  certification?: Certification;
}

const GRADE_MULTIPLIERS: Record<number, number> = {
  10.0: 20.0, 9.9: 12.0, 9.8: 6.0, 9.6: 3.5, 9.4: 2.4, 9.2: 1.9, 9.0: 1.5,
  8.5: 1.25, 8.0: 1.0, 7.5: 0.80, 7.0: 0.65, 6.5: 0.52, 6.0: 0.42, 5.5: 0.34,
  5.0: 0.27, 4.5: 0.21, 4.0: 0.16, 3.5: 0.12, 3.0: 0.09, 2.5: 0.07, 2.0: 0.05,
  1.5: 0.035, 1.0: 0.02, 0.5: 0.01,
};

const LABEL_MULTIPLIERS: Record<LabelType, number> = {
  'universal': 1.0,
  'signature_series': 1.25,
  'qualified': 0.85,
  'restored': 0.60,
};

const CERT_MULTIPLIERS: Record<Certification, number> = {
  'cgc': 1.0, 'cbcs': 0.95, 'pgx': 0.85, 'raw': 0.70,
};

function getGradeMultiplier(grade: number): number {
  if (GRADE_MULTIPLIERS[grade]) return GRADE_MULTIPLIERS[grade];
  const grades = Object.keys(GRADE_MULTIPLIERS).map(Number).sort((a, b) => b - a);
  for (let i = 0; i < grades.length - 1; i++) {
    if (grade <= grades[i] && grade > grades[i + 1]) {
      const high = grades[i], low = grades[i + 1];
      const ratio = (grade - low) / (high - low);
      return GRADE_MULTIPLIERS[low] + ratio * (GRADE_MULTIPLIERS[high] - GRADE_MULTIPLIERS[low]);
    }
  }
  return 0.01;
}

function calculateGradedPrice(basePrice98: number, grade: number, label: LabelType, cert: Certification): number {
  const base98Multiplier = GRADE_MULTIPLIERS[9.8];
  const basePrice = basePrice98 / base98Multiplier;
  const gradeMultiplier = getGradeMultiplier(grade);
  const labelMultiplier = LABEL_MULTIPLIERS[label];
  const certMultiplier = CERT_MULTIPLIERS[cert];
  return basePrice * gradeMultiplier * labelMultiplier * certMultiplier;
}

const STOCKS: StockDef[] = [
  { series: 'Action Comics', issue: 1, publisher: 'DC', basePrice98: 3200000, era: 'Golden Age', rarity: 'mythic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Action Comics', issue: 1, publisher: 'DC', basePrice98: 3200000, era: 'Golden Age', rarity: 'mythic', grade: 2.5, label: 'universal', certification: 'cgc' },
  { series: 'Action Comics', issue: 1, publisher: 'DC', basePrice98: 3200000, era: 'Golden Age', rarity: 'legendary', grade: 2.5, label: 'qualified', certification: 'cgc' },
  { series: 'Action Comics', issue: 1, publisher: 'DC', basePrice98: 3200000, era: 'Golden Age', rarity: 'legendary', grade: 2.5, label: 'restored', certification: 'cgc' },
  { series: 'Action Comics', issue: 1, publisher: 'DC', basePrice98: 3200000, era: 'Golden Age', rarity: 'epic', grade: 2.5, label: 'universal', certification: 'raw' },
  { series: 'Detective Comics', issue: 27, publisher: 'DC', basePrice98: 500000, era: 'Golden Age', rarity: 'mythic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Detective Comics', issue: 27, publisher: 'DC', basePrice98: 500000, era: 'Golden Age', rarity: 'legendary', grade: 5.0, label: 'universal', certification: 'cgc' },
  { series: 'Detective Comics', issue: 27, publisher: 'DC', basePrice98: 500000, era: 'Golden Age', rarity: 'epic', grade: 2.0, label: 'restored', certification: 'cgc' },
  { series: 'Amazing Fantasy', issue: 15, publisher: 'Marvel', basePrice98: 350000, era: 'Silver Age', rarity: 'mythic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Amazing Fantasy', issue: 15, publisher: 'Marvel', basePrice98: 350000, era: 'Silver Age', rarity: 'legendary', grade: 6.0, label: 'universal', certification: 'cgc' },
  { series: 'Amazing Fantasy', issue: 15, publisher: 'Marvel', basePrice98: 350000, era: 'Silver Age', rarity: 'epic', grade: 3.0, label: 'signature_series', certification: 'cgc' },
  { series: 'Incredible Hulk', issue: 181, publisher: 'Marvel', basePrice98: 45000, era: 'Bronze Age', rarity: 'legendary', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Incredible Hulk', issue: 181, publisher: 'Marvel', basePrice98: 45000, era: 'Bronze Age', rarity: 'epic', grade: 7.0, label: 'universal', certification: 'cgc' },
  { series: 'Incredible Hulk', issue: 181, publisher: 'Marvel', basePrice98: 45000, era: 'Bronze Age', rarity: 'rare', grade: 4.0, label: 'universal', certification: 'cbcs' },
  { series: 'X-Men', issue: 1, publisher: 'Marvel', basePrice98: 85000, era: 'Silver Age', rarity: 'legendary', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'X-Men', issue: 1, publisher: 'Marvel', basePrice98: 85000, era: 'Silver Age', rarity: 'epic', grade: 5.5, label: 'universal', certification: 'cgc' },
  { series: 'Fantastic Four', issue: 1, publisher: 'Marvel', basePrice98: 180000, era: 'Silver Age', rarity: 'legendary', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Fantastic Four', issue: 1, publisher: 'Marvel', basePrice98: 180000, era: 'Silver Age', rarity: 'epic', grade: 4.5, label: 'universal', certification: 'cgc' },
  { series: 'New Mutants', issue: 98, publisher: 'Marvel', basePrice98: 2500, era: 'Copper Age', rarity: 'epic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'New Mutants', issue: 98, publisher: 'Marvel', basePrice98: 2500, era: 'Copper Age', rarity: 'rare', grade: 9.4, label: 'universal', certification: 'cgc' },
  { series: 'Giant-Size X-Men', issue: 1, publisher: 'Marvel', basePrice98: 18000, era: 'Bronze Age', rarity: 'legendary', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Tales of Suspense', issue: 39, publisher: 'Marvel', basePrice98: 125000, era: 'Silver Age', rarity: 'legendary', grade: 9.4, label: 'universal', certification: 'cgc' },
  { series: 'Amazing Spider-Man', issue: 300, publisher: 'Marvel', basePrice98: 3500, era: 'Copper Age', rarity: 'epic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Amazing Spider-Man', issue: 300, publisher: 'Marvel', basePrice98: 3500, era: 'Copper Age', rarity: 'rare', grade: 9.6, label: 'signature_series', certification: 'cgc' },
  { series: 'Batman', issue: 1, publisher: 'DC', basePrice98: 280000, era: 'Golden Age', rarity: 'mythic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Batman', issue: 1, publisher: 'DC', basePrice98: 280000, era: 'Golden Age', rarity: 'legendary', grade: 3.5, label: 'universal', certification: 'cgc' },
  { series: 'Iron Man', issue: 55, publisher: 'Marvel', basePrice98: 8500, era: 'Bronze Age', rarity: 'epic', grade: 9.6, label: 'universal', certification: 'cgc' },
  { series: 'Avengers', issue: 1, publisher: 'Marvel', basePrice98: 65000, era: 'Silver Age', rarity: 'legendary', grade: 9.4, label: 'universal', certification: 'cgc' },
  { series: 'Journey Into Mystery', issue: 83, publisher: 'Marvel', basePrice98: 95000, era: 'Silver Age', rarity: 'legendary', grade: 9.2, label: 'universal', certification: 'cgc' },
  { series: 'Captain America Comics', issue: 1, publisher: 'Timely', basePrice98: 320000, era: 'Golden Age', rarity: 'mythic', grade: 9.0, label: 'universal', certification: 'cgc' },
  { series: 'Wonder Woman', issue: 1, publisher: 'DC', basePrice98: 150000, era: 'Golden Age', rarity: 'mythic', grade: 8.5, label: 'universal', certification: 'cgc' },
  { series: 'Flash Comics', issue: 1, publisher: 'DC', basePrice98: 280000, era: 'Golden Age', rarity: 'mythic', grade: 7.5, label: 'universal', certification: 'cgc' },
  { series: 'Green Lantern', issue: 1, publisher: 'DC', basePrice98: 95000, era: 'Golden Age', rarity: 'legendary', grade: 6.5, label: 'universal', certification: 'cgc' },
  { series: 'Superman', issue: 1, publisher: 'DC', basePrice98: 450000, era: 'Golden Age', rarity: 'mythic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Superman', issue: 1, publisher: 'DC', basePrice98: 450000, era: 'Golden Age', rarity: 'legendary', grade: 4.0, label: 'universal', certification: 'cgc' },
  { series: 'Spawn', issue: 1, publisher: 'Image', basePrice98: 850, era: 'Modern Age', rarity: 'epic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Walking Dead', issue: 1, publisher: 'Image', basePrice98: 2800, era: 'Modern Age', rarity: 'epic', grade: 9.8, label: 'universal', certification: 'cgc' },
  { series: 'Saga', issue: 1, publisher: 'Image', basePrice98: 450, era: 'Modern Age', rarity: 'rare', grade: 9.6, label: 'universal', certification: 'cgc' },
  { series: 'Teenage Mutant Ninja Turtles', issue: 1, publisher: 'Mirage', basePrice98: 12000, era: 'Copper Age', rarity: 'legendary', grade: 9.4, label: 'universal', certification: 'cgc' },
  { series: 'Hellboy', issue: 1, publisher: 'Dark Horse', basePrice98: 180, era: 'Modern Age', rarity: 'rare', grade: 9.8, label: 'universal', certification: 'cgc' },
];

const BONDS = [
  { symbol: 'MRV.B321E', name: 'Marvel 5.0% 2032 Bond', basePrice: 1050.00, yield: 5.0, category: 'Publisher', rarity: 'rare' as const },
  { symbol: 'DC.B428E', name: 'DC 4.8% 2028 Bond', basePrice: 1025.50, yield: 4.8, category: 'Publisher', rarity: 'rare' as const },
  { symbol: 'IMG.B311O', name: 'Image 6.0% 2031 Bond', basePrice: 985.00, yield: 6.0, category: 'Publisher', rarity: 'uncommon' as const },
  { symbol: 'XMEN.B530F', name: 'X-Men Franchise 5.5% Bond', basePrice: 1120.00, yield: 5.5, category: 'Franchise', rarity: 'rare' as const },
  { symbol: 'BAT.B425F', name: 'Batman Franchise 4.2% Bond', basePrice: 1085.00, yield: 4.2, category: 'Franchise', rarity: 'rare' as const },
  { symbol: 'SPDR.B628F', name: 'Spider-Verse 6.2% Bond', basePrice: 995.00, yield: 6.2, category: 'Franchise', rarity: 'rare' as const },
  { symbol: 'KIRBY.B732C', name: 'Kirby Estate 7.3% Bond', basePrice: 945.00, yield: 7.3, category: 'Creator', rarity: 'uncommon' as const },
  { symbol: 'MCFAR.B835C', name: 'McFarlane 8.3% Bond', basePrice: 920.00, yield: 8.3, category: 'Creator', rarity: 'uncommon' as const },
];

const ETFS = [
  { symbol: 'GOLD-ETF', name: 'Golden Age Index', basePrice: 245.80, category: 'Era', rarity: 'epic' as const },
  { symbol: 'SILV-ETF', name: 'Silver Age Index', basePrice: 312.50, category: 'Era', rarity: 'epic' as const },
  { symbol: 'BRNZ-ETF', name: 'Bronze Age Index', basePrice: 178.90, category: 'Era', rarity: 'rare' as const },
  { symbol: 'MRVL-ETF', name: 'Marvel Universe ETF', basePrice: 425.60, category: 'Publisher', rarity: 'legendary' as const },
  { symbol: 'DC-ETF', name: 'DC Universe ETF', basePrice: 398.40, category: 'Publisher', rarity: 'legendary' as const },
  { symbol: 'KEYS-ETF', name: 'Key Issues ETF', basePrice: 1250.00, category: 'Strategy', rarity: 'legendary' as const },
  { symbol: 'HERO-ETF', name: 'Superhero First App ETF', basePrice: 890.20, category: 'Strategy', rarity: 'epic' as const },
  { symbol: 'VILL-ETF', name: 'Villain First App ETF', basePrice: 567.30, category: 'Strategy', rarity: 'epic' as const },
];

const DERIVATIVES = [
  { symbol: 'AF15.C4K', name: 'AF15 Call $4000 Dec25', basePrice: 125.50, category: 'Options', rarity: 'rare' as const },
  { symbol: 'HULK.P400', name: 'HULK181 Put $400 Mar26', basePrice: 45.20, category: 'Options', rarity: 'rare' as const },
  { symbol: 'XMEN.C900', name: 'XMEN1 Call $900 Jun26', basePrice: 89.00, category: 'Options', rarity: 'rare' as const },
  { symbol: 'MCU.FUT', name: 'MCU Phase 7 Futures', basePrice: 2450.00, category: 'Futures', rarity: 'epic' as const },
  { symbol: 'DCU.FUT', name: 'DCU Chapter 2 Futures', basePrice: 1890.00, category: 'Futures', rarity: 'epic' as const },
  { symbol: 'REBOOT.FUT', name: 'Reboot Speculation Futures', basePrice: 780.00, category: 'Futures', rarity: 'rare' as const },
];

const GADGETS = [
  { symbol: 'MJOLNIR', name: "Thor's Mjolnir", basePrice: 8500.00, category: 'Asgardian', rarity: 'mythic' as const },
  { symbol: 'SHIELD.O', name: "Cap's Vibranium Shield", basePrice: 12000.00, category: 'Avengers', rarity: 'mythic' as const },
  { symbol: 'ARMR.O622GP', name: 'Iron Man Armor $880 Put', basePrice: 125.00, category: 'Stark Tech', rarity: 'legendary' as const },
  { symbol: 'WEBSHOOT', name: 'Web-Shooters Mk IV', basePrice: 2800.00, category: 'Spider-Tech', rarity: 'epic' as const },
  { symbol: 'BATSUIT', name: 'Batsuit (Rebirth)', basePrice: 15000.00, category: 'Wayne Tech', rarity: 'legendary' as const },
  { symbol: 'LASSO', name: 'Lasso of Truth', basePrice: 9200.00, category: 'Amazonian', rarity: 'mythic' as const },
  { symbol: 'RING.GL', name: 'Green Lantern Ring', basePrice: 25000.00, category: 'Oan Tech', rarity: 'mythic' as const },
  { symbol: 'CLAWS', name: 'Adamantium Claws', basePrice: 18500.00, category: 'Weapon X', rarity: 'legendary' as const },
  { symbol: 'AGMT.O61A0P', name: 'Eye of Agamotto $3600 ...', basePrice: 68.00, category: 'Mystic', rarity: 'mythic' as const },
  { symbol: 'TESS.O73A0', name: 'Tesseract $3600 C...', basePrice: 1150.00, category: 'Infinity', rarity: 'mythic' as const },
];

const LOCATIONS = [
  { symbol: 'GOTHAM.K', name: 'Gotham City', basePrice: 125.00, category: 'DC Cities', rarity: 'mythic' as const },
  { symbol: 'METROP', name: 'Metropolis', basePrice: 150.00, category: 'DC Cities', rarity: 'mythic' as const },
  { symbol: 'WAKANDA', name: 'Wakanda', basePrice: 500.00, category: 'Marvel Nations', rarity: 'mythic' as const },
  { symbol: 'ASGARD', name: 'Asgard', basePrice: 250.00, category: 'Marvel Realms', rarity: 'mythic' as const },
  { symbol: 'XMANSN', name: 'Xavier Mansion', basePrice: 85.00, category: 'Marvel HQs', rarity: 'legendary' as const },
  { symbol: 'BATCAVE', name: 'Batcave', basePrice: 95.00, category: 'DC HQs', rarity: 'legendary' as const },
  { symbol: 'STARK.T', name: 'Stark Tower', basePrice: 180.00, category: 'Marvel HQs', rarity: 'legendary' as const },
  { symbol: 'THEMYS', name: 'Themyscira', basePrice: 200.00, category: 'DC Realms', rarity: 'mythic' as const },
];

const FRANCHISES = [
  { symbol: 'SPIDEY.F', name: 'Spider-Man Franchise', basePrice: 2500.00, category: 'Marvel', rarity: 'mythic' as const },
  { symbol: 'BAT.F', name: 'Batman Franchise', basePrice: 3200.00, category: 'DC', rarity: 'mythic' as const },
  { symbol: 'XMEN.F', name: 'X-Men Franchise', basePrice: 1800.00, category: 'Marvel', rarity: 'legendary' as const },
  { symbol: 'AVG.F', name: 'Avengers Franchise', basePrice: 4500.00, category: 'Marvel', rarity: 'mythic' as const },
  { symbol: 'JL.F', name: 'Justice League Franchise', basePrice: 2100.00, category: 'DC', rarity: 'legendary' as const },
  { symbol: 'SUP.F', name: 'Superman Franchise', basePrice: 2800.00, category: 'DC', rarity: 'mythic' as const },
];

const SUPERHEROES = [
  { symbol: 'SPIDEY', name: 'Spider-Man', basePrice: 95.80, category: 'Marvel A-List', rarity: 'mythic' as const },
  { symbol: 'BATMAN', name: 'Batman', basePrice: 98.50, category: 'DC A-List', rarity: 'mythic' as const },
  { symbol: 'SUPES', name: 'Superman', basePrice: 92.30, category: 'DC A-List', rarity: 'mythic' as const },
  { symbol: 'WOLVIE', name: 'Wolverine', basePrice: 78.40, category: 'Marvel A-List', rarity: 'legendary' as const },
  { symbol: 'WW', name: 'Wonder Woman', basePrice: 85.60, category: 'DC A-List', rarity: 'legendary' as const },
  { symbol: 'IRONMAN', name: 'Iron Man', basePrice: 88.90, category: 'Marvel A-List', rarity: 'legendary' as const },
  { symbol: 'FLASH', name: 'The Flash', basePrice: 72.50, category: 'DC A-List', rarity: 'legendary' as const },
  { symbol: 'CAP', name: 'Captain America', basePrice: 82.40, category: 'Marvel A-List', rarity: 'legendary' as const },
  { symbol: 'THOR', name: 'Thor', basePrice: 79.80, category: 'Marvel A-List', rarity: 'legendary' as const },
  { symbol: 'HULK', name: 'Hulk', basePrice: 75.60, category: 'Marvel A-List', rarity: 'legendary' as const },
  { symbol: 'DEADPL', name: 'Deadpool', basePrice: 68.90, category: 'Marvel B-List', rarity: 'epic' as const },
  { symbol: 'AQUA', name: 'Aquaman', basePrice: 65.20, category: 'DC B-List', rarity: 'epic' as const },
];

const SUPERTEAMS = [
  { symbol: 'AVENGERS', name: 'The Avengers', basePrice: 450.00, category: 'Marvel', rarity: 'mythic' as const },
  { symbol: 'JLA', name: 'Justice League', basePrice: 425.00, category: 'DC', rarity: 'mythic' as const },
  { symbol: 'XFORCE', name: 'X-Force', basePrice: 185.00, category: 'Marvel', rarity: 'legendary' as const },
  { symbol: 'TITANS', name: 'Teen Titans', basePrice: 165.00, category: 'DC', rarity: 'legendary' as const },
  { symbol: 'F4', name: 'Fantastic Four', basePrice: 280.00, category: 'Marvel', rarity: 'legendary' as const },
  { symbol: 'GOTHAM.K', name: 'Gotham Knights', basePrice: 145.00, category: 'DC', rarity: 'epic' as const },
  { symbol: 'GUARD', name: 'Guardians of Galaxy', basePrice: 195.00, category: 'Marvel', rarity: 'legendary' as const },
  { symbol: 'SQUAD', name: 'Suicide Squad', basePrice: 125.00, category: 'DC', rarity: 'epic' as const },
];

interface AssetPriceState {
  symbol: string;
  currentPrice: number;
  lastUpdate: number;
  momentum: number;
}

const priceStates = new Map<string, AssetPriceState>();

function initializePriceState(symbol: string, basePrice: number): AssetPriceState {
  if (!priceStates.has(symbol)) {
    priceStates.set(symbol, {
      symbol,
      currentPrice: basePrice * (0.97 + Math.random() * 0.06),
      lastUpdate: Date.now(),
      momentum: (Math.random() - 0.5) * 0.01,
    });
  }
  return priceStates.get(symbol)!;
}

function updatePrice(state: AssetPriceState, basePrice: number, newsVolatility: number): number {
  const now = Date.now();
  
  state.momentum += (Math.random() - 0.5) * 0.005;
  state.momentum = Math.max(-0.03, Math.min(0.03, state.momentum));
  
  const randomWalk = (Math.random() - 0.5) * 0.01;
  const newsImpact = newsVolatility * 0.5;
  const meanReversion = (basePrice - state.currentPrice) / basePrice * 0.002;
  
  const priceChange = state.currentPrice * (state.momentum + randomWalk + newsImpact + meanReversion);
  state.currentPrice = Math.max(basePrice * 0.7, Math.min(basePrice * 1.5, state.currentPrice + priceChange));
  state.lastUpdate = now;
  
  return state.currentPrice;
}

function formatTickerPrice(price: number): number {
  return Math.round(price * 100) / 100;
}

const LABEL_CODES: Record<LabelType, string> = {
  'universal': 'U',
  'signature_series': 'SS',
  'qualified': 'Q',
  'restored': 'R',
};

export function generateMultiAssetTicker(): TickerAsset[] {
  const assets: TickerAsset[] = [];
  
  STOCKS.forEach(stock => {
    const grade = stock.grade || 9.8;
    const label = stock.label || 'universal';
    const cert = stock.certification || 'cgc';
    
    const ticker = tickerRegistryService.generateTickerSymbol({
      publisher: stock.publisher,
      series: stock.series,
      issueNumber: stock.issue,
      era: stock.era,
      assetType: 'stock',
    });
    
    const gradeStr = grade.toFixed(1).replace('.', '');
    const labelCode = LABEL_CODES[label];
    const fullSymbol = `${ticker.symbol}-${gradeStr}${labelCode}`;
    
    const gradedPrice = calculateGradedPrice(stock.basePrice98, grade, label, cert);
    const sharePrice = gradedPrice / 100;
    
    const state = initializePriceState(fullSymbol, sharePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(fullSymbol);
    const currentPrice = updatePrice(state, sharePrice, volatility);
    const changePercent = ((currentPrice - sharePrice) / sharePrice) * 100 + volatility * 100;
    
    const labelDisplay = label === 'universal' ? '' : ` (${label.replace('_', ' ')})`;
    const certDisplay = cert.toUpperCase();
    
    assets.push({
      symbol: fullSymbol,
      name: `${stock.series} #${stock.issue} ${certDisplay} ${grade}${labelDisplay}`,
      assetType: 'stock',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 100000) + 10000,
      category: stock.era,
      rarity: stock.rarity,
      gradedPrice: Math.round(gradedPrice * 100) / 100,
      lotSize: 100,
    });
  });
  
  BONDS.forEach(bond => {
    const state = initializePriceState(bond.symbol, bond.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(bond.symbol) * 0.2;
    const currentPrice = updatePrice(state, bond.basePrice, volatility);
    const changePercent = ((currentPrice - bond.basePrice) / bond.basePrice) * 100;
    
    assets.push({
      symbol: bond.symbol,
      name: bond.name,
      assetType: 'bond',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 50000) + 5000,
      category: bond.category,
      rarity: bond.rarity,
    });
  });
  
  ETFS.forEach(etf => {
    const state = initializePriceState(etf.symbol, etf.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(etf.symbol) * 0.5;
    const currentPrice = updatePrice(state, etf.basePrice, volatility);
    const changePercent = ((currentPrice - etf.basePrice) / etf.basePrice) * 100;
    
    assets.push({
      symbol: etf.symbol,
      name: etf.name,
      assetType: 'etf',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 200000) + 20000,
      category: etf.category,
      rarity: etf.rarity,
    });
  });
  
  DERIVATIVES.forEach(deriv => {
    const state = initializePriceState(deriv.symbol, deriv.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(deriv.symbol) * 1.5;
    const currentPrice = updatePrice(state, deriv.basePrice, volatility);
    const changePercent = ((currentPrice - deriv.basePrice) / deriv.basePrice) * 100;
    
    assets.push({
      symbol: deriv.symbol,
      name: deriv.name,
      assetType: 'derivative',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 30000) + 2000,
      category: deriv.category,
      rarity: deriv.rarity,
    });
  });
  
  GADGETS.forEach(gadget => {
    const state = initializePriceState(gadget.symbol, gadget.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(gadget.symbol) * 0.3;
    const currentPrice = updatePrice(state, gadget.basePrice, volatility);
    const changePercent = ((currentPrice - gadget.basePrice) / gadget.basePrice) * 100;
    
    assets.push({
      symbol: gadget.symbol,
      name: gadget.name,
      assetType: 'gadget',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 5000) + 500,
      category: gadget.category,
      rarity: gadget.rarity,
    });
  });
  
  LOCATIONS.forEach(loc => {
    const state = initializePriceState(loc.symbol, loc.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(loc.symbol) * 0.1;
    const currentPrice = updatePrice(state, loc.basePrice, volatility);
    const changePercent = ((currentPrice - loc.basePrice) / loc.basePrice) * 100;
    
    assets.push({
      symbol: loc.symbol,
      name: loc.name,
      assetType: 'location',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 1000) + 100,
      category: loc.category,
      rarity: loc.rarity,
    });
  });
  
  FRANCHISES.forEach(fran => {
    const state = initializePriceState(fran.symbol, fran.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(fran.symbol) * 0.2;
    const currentPrice = updatePrice(state, fran.basePrice, volatility);
    const changePercent = ((currentPrice - fran.basePrice) / fran.basePrice) * 100;
    
    assets.push({
      symbol: fran.symbol,
      name: fran.name,
      assetType: 'franchise',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 500) + 50,
      category: fran.category,
      rarity: fran.rarity,
    });
  });
  
  SUPERHEROES.forEach(hero => {
    const state = initializePriceState(hero.symbol, hero.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(hero.symbol);
    const currentPrice = updatePrice(state, hero.basePrice, volatility);
    const changePercent = ((currentPrice - hero.basePrice) / hero.basePrice) * 100 + volatility * 50;
    
    assets.push({
      symbol: hero.symbol,
      name: hero.name,
      assetType: 'superhero',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 150000) + 15000,
      category: hero.category,
      rarity: hero.rarity,
    });
  });
  
  SUPERTEAMS.forEach(team => {
    const state = initializePriceState(team.symbol, team.basePrice);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(team.symbol) * 0.7;
    const currentPrice = updatePrice(state, team.basePrice, volatility);
    const changePercent = ((currentPrice - team.basePrice) / team.basePrice) * 100;
    
    assets.push({
      symbol: team.symbol,
      name: team.name,
      assetType: 'superteam',
      currentPrice: formatTickerPrice(currentPrice),
      changePercent: Math.round(changePercent * 100) / 100,
      volume: Math.floor(Math.random() * 80000) + 8000,
      category: team.category,
      rarity: team.rarity,
    });
  });
  
  assets.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
  
  return assets;
}

export function getAssetsByType(type: TickerAsset['assetType']): TickerAsset[] {
  return generateMultiAssetTicker().filter(a => a.assetType === type);
}

export function getStocksOnly(): TickerAsset[] {
  return generateMultiAssetTicker().filter(a => a.assetType === 'stock');
}

export function getNonStocks(): TickerAsset[] {
  return generateMultiAssetTicker().filter(a => a.assetType !== 'stock');
}

export function getTopMovers(count: number = 20): TickerAsset[] {
  return generateMultiAssetTicker().slice(0, count);
}

export const multiAssetTickerService = {
  generateMultiAssetTicker,
  getAssetsByType,
  getStocksOnly,
  getNonStocks,
  getTopMovers,
};
