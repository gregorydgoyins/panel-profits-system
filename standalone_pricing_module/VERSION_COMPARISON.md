# PANEL PROFITS PRICING MODULE - VERSION COMPARISON

## November 16th Server Files vs New Standalone Module

This document compares the original server-side pricing files with the new portable standalone module.

---

## FILE OVERVIEW

### November 16th Server Version (2 files, 977 lines total)

| File | Lines | Location |
|------|-------|----------|
| `unifiedPricingEngine.ts` | 515 | `server/services/` |
| `marketPricingService.ts` | 462 | `server/services/` |

### New Standalone Module (4 files, ~1,450 lines total)

| File | Lines | Purpose |
|------|-------|---------|
| `PanelProfitsPricingEngine.ts` | 1,159 | Complete pricing engine |
| `PRICING_CHEAT_SHEET.md` | 284 | Quick reference guide |
| `index.ts` | 37 | Entry point |
| `README.md` | 90 | Usage documentation |

---

## DETAILED COMPARISON

### SECTION 1: ERA CONFIGURATIONS

#### November 16th Version (unifiedPricingEngine.ts)
```typescript
private readonly eraConfigs: Record<Era, EraConfig> = {
  golden: {
    baseMarketValue: 1050000000,
    totalSupply: 3000,
    sharesPerCopy: 100,
    yearRange: [1938, 1955]
  },
  silver: {
    baseMarketValue: 800000000,
    totalSupply: 8000,
    sharesPerCopy: 100,
    yearRange: [1956, 1970]
  },
  bronze: {
    baseMarketValue: 750000000,
    totalSupply: 15000,
    sharesPerCopy: 100,
    yearRange: [1971, 1985]
  },
  modern: {
    baseMarketValue: 300000000,
    totalSupply: 20000,
    sharesPerCopy: 100,
    yearRange: [1986, 2025]
  },
  // Manga eras
  tezuka: { baseMarketValue: 850000000, totalSupply: 10000, sharesPerCopy: 100, yearRange: [1945, 1970] },
  shonen: { baseMarketValue: 500000000, totalSupply: 12000, sharesPerCopy: 100, yearRange: [1970, 1999] },
  digital: { baseMarketValue: 250000000, totalSupply: 18000, sharesPerCopy: 100, yearRange: [2000, 2025] }
};
```

#### NEW Standalone Version (PanelProfitsPricingEngine.ts)
```typescript
export const ERA_CONFIGS: Record<ComicEra, {
  baseMarketValue: number;
  totalSupply: number;
  sharesPerCopy: number;
  yearStart: number;
  yearEnd: number;
  confidenceMin: number;    // NEW: Confidence range
  confidenceMax: number;    // NEW: Confidence range
  survivalRateMin: number;  // NEW: Survival rate range
  survivalRateMax: number;  // NEW: Survival rate range
}> = {
  golden: {
    baseMarketValue: 1_050_000_000,
    totalSupply: 3_000,
    sharesPerCopy: 100,
    yearStart: 1938,
    yearEnd: 1955,
    confidenceMin: 0.10,    // NEW
    confidenceMax: 0.25,    // NEW
    survivalRateMin: 0.05,  // NEW
    survivalRateMax: 0.15   // NEW
  },
  // ... same pattern for other eras with confidence/survival additions
};
```

**DIFFERENCE:** New version adds `confidenceMin`, `confidenceMax`, `survivalRateMin`, `survivalRateMax` per era for float mechanics.

---

### SECTION 2: GRADING COMPANY MODIFIERS

#### November 16th Version
**NOT PRESENT** - No grading company support

#### NEW Standalone Version
```typescript
export const GRADING_COMPANY_MODIFIERS: Record<GradingCompany, number> = {
  CGC: 1.0,    // Industry standard (baseline)
  CBCS: 0.90,  // 90% of CGC value
  PGX: 0.75    // 75% of CGC value
};
```

**DIFFERENCE:** Completely new feature for slabbed comic pricing.

---

### SECTION 3: LABEL TYPE MODIFIERS

#### November 16th Version
**NOT PRESENT** - No label type support

#### NEW Standalone Version
```typescript
export const LABEL_TYPE_MODIFIERS: Record<LabelType, number> = {
  'Universal': 1.0,           // Blue label - baseline
  'Signature Series': 1.30,   // Yellow label - 30% premium
  'Restored': 0.60,           // Purple label - 40% discount
  'Qualified': 0.85           // Green label - 15% discount
};
```

**DIFFERENCE:** Completely new feature for authenticated signature and restoration handling.

---

### SECTION 4: GRADE PRICE MULTIPLIERS

#### November 16th Version
**NOT PRESENT** - No numeric grade multipliers

#### NEW Standalone Version
```typescript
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
  '4.0': 1.0,  // Base grade
  '3.5': 0.9,
  '3.0': 0.8,
  '2.5': 0.7,
  '2.0': 0.6,
  '1.5': 0.5,
  '1.0': 0.4,
  '0.5': 0.3
};
```

**DIFFERENCE:** 24 grade levels with multipliers from 0.3x to 20.0x.

---

### SECTION 5: FRANCHISE TIER WEIGHTS

#### November 16th Version (unifiedPricingEngine.ts)
```typescript
private readonly franchiseTiers: Record<number, FranchiseTier> = {
  1: { weight: 0.35, description: 'Flagship Heroes (Superman, Spider-Man, Batman)' },
  2: { weight: 0.15, description: 'Variants & Second-Gen (Miles Morales, All-Star)' },
  3: { weight: -0.10, description: 'Sidekicks (Robin, Bucky, Kid Flash)' },
  4: { weight: -0.25, description: 'Henchmen & Minor Villains' }
};
```

#### NEW Standalone Version
```typescript
export const FRANCHISE_TIERS: Record<1 | 2 | 3 | 4, {
  weight: number;
  description: string;
  examples: string[];  // NEW: Added examples
}> = {
  1: {
    weight: 1.35,  // CHANGED from 0.35 additive to 1.35 multiplicative
    description: 'Top-tier iconic characters with massive media presence',
    examples: ['Superman', 'Batman', 'Spider-Man', 'Wonder Woman', 'Iron Man', 'Captain America']
  },
  2: {
    weight: 1.15,  // CHANGED from 0.15 additive to 1.15 multiplicative
    description: 'Popular characters with significant media adaptations',
    examples: ['Miles Morales', 'Aquaman', 'Flash', 'Black Panther', 'Wolverine', 'Deadpool']
  },
  3: {
    weight: 0.90,  // CHANGED from -0.10 additive to 0.90 multiplicative
    description: 'Supporting characters and legacy heroes',
    examples: ['Robin', 'Bucky', 'Kid Flash', 'War Machine', 'Batgirl', 'She-Hulk']
  },
  4: {
    weight: 0.75,  // CHANGED from -0.25 additive to 0.75 multiplicative
    description: 'Minor characters, henchmen, and deep-cut heroes',
    examples: ['Henchmen', 'Minor villains', 'One-shot characters', 'Regional heroes']
  }
};
```

**DIFFERENCE:** 
- Changed from additive weights (0.35, 0.15, -0.10, -0.25) to multiplicative weights (1.35, 1.15, 0.90, 0.75)
- Added character examples array
- Expanded descriptions

---

### SECTION 6: CREATOR TIER WEIGHTS

#### November 16th Version (unifiedPricingEngine.ts)
```typescript
private readonly creatorTiers: Record<number, FranchiseTier> = {
  1: { weight: 0.40, description: 'Legends (Stan Lee, Kirby, Kane, Finger)' },
  2: { weight: 0.22, description: 'Superstars (Claremont, Dell\'Otto, Miller)' },
  3: { weight: 0.10, description: 'Top Artists (Adam Hughes, Alex Ross)' },
  4: { weight: -0.20, description: 'Unknowns & New Creators' }
};
```

#### NEW Standalone Version
```typescript
export const CREATOR_TIERS: Record<1 | 2 | 3 | 4, {
  weight: number;
  description: string;
  examples: string[];  // NEW: Added examples
}> = {
  1: {
    weight: 1.40,  // CHANGED from 0.40 additive to 1.40 multiplicative
    description: 'Legendary creators who defined the medium',
    examples: ['Stan Lee', 'Jack Kirby', 'Bob Kane', 'Bill Finger', 'Jerry Siegel', 'Joe Shuster']
  },
  2: {
    weight: 1.22,  // CHANGED from 0.22 additive to 1.22 multiplicative
    description: 'Highly influential modern masters',
    examples: ['Chris Claremont', 'Frank Miller', 'Todd McFarlane', 'Jim Lee', "Gabriele Dell'Otto"]
  },
  3: {
    weight: 1.10,  // CHANGED from 0.10 additive to 1.10 multiplicative
    description: 'Established professionals with strong followings',
    examples: ['Adam Hughes', 'Alex Ross', 'Fiona Staples', 'Scott Snyder', 'Brian Azzarello']
  },
  4: {
    weight: 0.80,  // CHANGED from -0.20 additive to 0.80 multiplicative
    description: 'Emerging or lesser-known creators',
    examples: ['New artists', 'Indie creators', 'Unknown writers']
  }
};
```

**DIFFERENCE:** Same pattern as franchise tiers - multiplicative weights with examples.

---

### SECTION 7: FLOAT MECHANICS

#### November 16th Version
**NOT PRESENT** - No float calculation

#### NEW Standalone Version
```typescript
/**
 * FLOAT CALCULATION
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
```

**DIFFERENCE:** Completely new feature for estimating surviving, tradable copies.

---

### SECTION 8: PPIX 100 SCORING FORMULAS

#### November 16th Version
**NOT PRESENT** - No scoring formulas

#### NEW Standalone Version

**Total Comic Score (TCS):**
```typescript
// TCS = (S × 0.30) + (CI × 0.25) + (II × 0.20) + (FP × 0.15) + (SI × 0.10)
export function calculateTotalComicScore(params: {
  scarcity: number;           // S: 0-100
  culturalImpact: number;     // CI: 0-100
  industryInnovation: number; // II: 0-100
  financialPerformance: number; // FP: 0-100
  secondaryInfluencers: number; // SI: 0-100
}): number;
```

**Character Score (CS):**
```typescript
// CS = (CR × 0.4) + (NI × 0.3) + (MAI × 0.3)
export function calculateCharacterScore(params: {
  culturalRelevance: number;  // CR: 0-100
  narrativeImportance: number; // NI: 0-100
  mediaAdaptationImpact: number; // MAI: 0-100
}): number;
```

**Creator Bond Score (CRE):**
```typescript
// CRE = (L × 0.4) + (O × 0.3) + (P × 0.3)
export function calculateCreatorBondScore(params: {
  legacy: number;      // L: 0-100
  output: number;      // O: 0-100
  popularity: number;  // P: 0-100
}): number;
```

**Panel Profit Score (PPS):**
```typescript
// PPS = (VN × 0.4) + (RC × 0.2) + (MI × 0.2) + (RA × 0.1) + (N × 0.1)
export function calculatePanelProfitScore(params: {
  visualNotoriety: number;   // VN: 0-100
  repeatCitation: number;    // RC: 0-100
  mediaInfluence: number;    // MI: 0-100
  rarity: number;            // RA: 0-100
  newsRelevance: number;     // N: 0-100
}): number;
```

**Variant Modifier (VM):**
```typescript
// VM = (ArtistPopularity × 0.3) + (PrintRatioScarcity × 0.5) + (MediaBoost × 0.2)
export function calculateVariantModifier(params: {
  artistPopularity: number;    // 0-100
  printRatioScarcity: number;  // 0-100
  mediaBoost: number;          // 0-100
}): number;
```

**DIFFERENCE:** 5 new scoring formulas for comprehensive asset valuation.

---

### SECTION 9: TICKER GENERATION

#### November 16th Version (marketPricingService.ts)
```typescript
private generateSymbol(name: string, prefix?: string): string {
  const cleanName = name.replace(/[^a-zA-Z\s]/g, '').trim();
  const words = cleanName.split(' ');
  
  let symbol = '';
  if (words.length === 1) {
    symbol = words[0].substring(0, 4).toUpperCase();
  } else if (words.length === 2) {
    symbol = (words[0].substring(0, 2) + words[1].substring(0, 2)).toUpperCase();
  } else {
    symbol = words.map(word => word.charAt(0)).join('').substring(0, 4).toUpperCase();
  }
  
  return prefix ? `${symbol}-${prefix}` : symbol;
}
```

#### NEW Standalone Version
```typescript
// 15+ ticker generators for all asset classes

export function generateBaseTicker(name: string, targetLength: number = 4): string;
export function generateHierarchicalTicker(params: { series, year, category, index }): string;
export function generateGradedSymbol(params: { title, issue, grader, grade, labelType }): string;
export function generateOptionTicker(params: { baseTicker, month, year, strikePrice, type, isLEAP }): string;
export function generateBondTicker(params: { baseTicker, month, year, couponRate }): string;
export function generateETFTicker(seriesCode: string): string;
export function generateFuturesTicker(params: { baseTicker, month, year }): string;
export function generateWarrantTicker(params: { baseTicker, year }): string;
export function generateNFTTicker(baseTicker: string): string;
export function generateTokenizedTicker(baseTicker: string): string;
export function generateFractionalTicker(baseTicker: string): string;

// Example outputs:
// Graded Comic: "ASM.#129.CGC.9.8.SS"
// Call Option: "BATM.MAR.2025.100.C"
// LEAP: "BATM.JAN.2027.200.C.LEAP"
// Bond: "MRV.DEC.2030.5.0"
// ETF: "MRV.ETF"
// NFT: "BATM.NFT"
```

**DIFFERENCE:** Expanded from 1 basic function to 11 specialized ticker generators.

---

### SECTION 10: BOND PRICING

#### November 16th Version (unifiedPricingEngine.ts)
```typescript
private calculateBondPrice(input: PricingInput): PricingResult {
  const par = 1000;
  const couponRate = input.couponRate || 0.05;
  const yearsToMaturity = input.yearsToMaturity || 10;
  const creditRating = input.creditRating || 'minor';
  
  const creditSpreads = {
    major: 0.02,
    minor: 0.04,
    indie: 0.06
  };
  
  // Simplified calculation
  const baseRiskFree = 0.03;
  const bondYield = baseRiskFree + creditSpreads[creditRating];
  const coupon = couponRate * par;
  const bondValue = (coupon * yearsToMaturity + par) / Math.pow(1 + bondYield, yearsToMaturity);
  // ...
}
```

#### NEW Standalone Version
```typescript
export type CreditRating = 'AAA' | 'AA+' | 'AA' | 'AA-' | 'A+' | 'A' | 'A-' | 
                           'BBB+' | 'BBB' | 'BBB-' | 'BB+' | 'BB' | 'B' | 'CCC' | 'D';

function getCreditSpread(rating: CreditRating): number {
  const spreads: Record<CreditRating, number> = {
    'AAA': 0.005,   // 0.50%
    'AA+': 0.008,   // 0.80%
    'AA': 0.010,    // 1.00%
    'AA-': 0.012,   // 1.20%
    'A+': 0.015,    // 1.50%
    'A': 0.018,     // 1.80%
    'A-': 0.022,    // 2.20%
    'BBB+': 0.028,  // 2.80%
    'BBB': 0.035,   // 3.50%
    'BBB-': 0.045,  // 4.50%
    'BB+': 0.060,   // 6.00%
    'BB': 0.080,    // 8.00%
    'B': 0.120,     // 12.00%
    'CCC': 0.180,   // 18.00%
    'D': 0.500      // 50.00%
  };
  return spreads[rating] ?? 0.05;
}

export function calculateBondPrice(params: BondParams): number {
  // Full present value of cash flows calculation
  // Supports annual, semi-annual, quarterly payments
  // Uses proper credit spread adjustments
}
```

**DIFFERENCE:** 
- 3 credit ratings → 15 credit ratings
- Simple formula → Full present value cash flow calculation
- Added payment frequency support

---

### SECTION 11: OPTIONS PRICING

#### November 16th Version
**NOT PRESENT** - No options pricing

#### NEW Standalone Version
```typescript
export interface OptionParams {
  underlyingPrice: number;
  strikePrice: number;
  timeToExpiry: number; // In years
  riskFreeRate: number;
  volatility: number;
  optionType: OptionType; // 'C' or 'P'
}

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
```

**DIFFERENCE:** Completely new feature for pricing call/put options.

---

### SECTION 12: ETF PRICING

#### November 16th Version
**NOT PRESENT** - No ETF NAV calculation

#### NEW Standalone Version
```typescript
export interface ETFComponent {
  symbol: string;
  price: number;
  weight: number;
}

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
```

**DIFFERENCE:** Completely new feature for calculating ETF net asset value.

---

### SECTION 13: DATABASE DEPENDENCIES

#### November 16th Version (marketPricingService.ts)
```typescript
import { comicDataService } from './comicDataService.js';

// Uses external Marvel API
const characters = await comicDataService.fetchMarvelCharacters(50, offset);
const superHeroData = await comicDataService.fetchSuperHero(character.name);
const comics = await comicDataService.fetchMarvelComics(100, 0);
```

#### NEW Standalone Version
```typescript
// NO IMPORTS
// NO DATABASE DEPENDENCIES
// NO API CALLS
// Pure calculation functions only
```

**DIFFERENCE:** Standalone module has ZERO external dependencies.

---

### SECTION 14: RANDOMNESS/VOLATILITY

#### November 16th Version (marketPricingService.ts)
```typescript
// Add market volatility
const volatilityFactor = 0.85 + (Math.random() * 0.3); // 0.85 to 1.15
return Math.floor(basePrice * volatilityFactor);

// Random volume
const baseVolume = Math.max(1000, Math.floor(avgPrice * 20));
const volume = baseVolume + Math.floor(Math.random() * baseVolume);
```

#### NEW Standalone Version
```typescript
// NO RANDOMNESS
// All calculations are deterministic
// Same inputs always produce same outputs
```

**DIFFERENCE:** Standalone module is fully deterministic for consistent pricing.

---

## SUMMARY TABLE

| Feature | Nov 16 Server | New Standalone |
|---------|---------------|----------------|
| Era Configs | ✅ Basic | ✅ + Survival/Confidence |
| Grading Companies | ❌ | ✅ CGC/CBCS/PGX |
| Label Types | ❌ | ✅ Universal/SS/Restored/Qualified |
| Grade Multipliers | ❌ | ✅ 24 levels (0.5-10.0) |
| Franchise Tiers | ✅ Additive | ✅ Multiplicative |
| Creator Tiers | ✅ Additive | ✅ Multiplicative |
| Float Mechanics | ❌ | ✅ Full formula |
| PPIX Scoring | ❌ | ✅ 5 formulas |
| Ticker Generation | ✅ Basic (1) | ✅ Full (11 generators) |
| Bond Pricing | ✅ Simple | ✅ Full PV calculation |
| Options Pricing | ❌ | ✅ Black-Scholes simplified |
| ETF NAV | ❌ | ✅ Component-weighted |
| Database Required | ✅ Yes | ❌ No |
| Randomness | ✅ Yes | ❌ No (deterministic) |
| Portable | ❌ Server-bound | ✅ Any backend |

---

## MIGRATION NOTES

When migrating from November 16th server files to the standalone module:

1. **Replace class instance** with function imports:
   ```typescript
   // OLD
   import { unifiedPricingEngine } from './services/unifiedPricingEngine';
   const result = unifiedPricingEngine.calculatePrice(input);
   
   // NEW
   import PricingEngine from './standalone_pricing_module';
   const result = PricingEngine.calculateAssetPrice(input);
   ```

2. **Update tier weight handling** - weights are now multiplicative, not additive

3. **Add grading parameters** for slabbed comics:
   ```typescript
   // NEW parameters available
   grade: '9.8',
   grader: 'CGC',
   labelType: 'Signature Series'
   ```

4. **Remove randomness handling** - prices are now deterministic

5. **Add float calculations** for supply estimates:
   ```typescript
   const float = PricingEngine.calculateFloat({
     printRun: 100000,
     year: 1974,
     era: 'bronze'
   });
   ```

---

*Generated for Panel Profits - October 9-10, 2025 Standalone Module*
*For Linode Backend Integration*
