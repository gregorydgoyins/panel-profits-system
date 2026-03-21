# Panel Profits Standalone Pricing Module

## Overview

Complete pricing engine extracted from the October 9-10, 2025 Replit version for integration into your production stack:
- **Vercel** (frontend)
- **Linode** (backend) 
- **Supabase** (database)
- **Upstash** (cache)

## Files

| File | Description |
|------|-------------|
| `PanelProfitsPricingEngine.ts` | Complete pricing engine with all formulas |
| `PRICING_CHEAT_SHEET.md` | Quick reference for all pricing variables |
| `index.ts` | Entry point for importing |

## Installation

Copy the entire `standalone_pricing_module` folder to your Linode backend:

```bash
cp -r standalone_pricing_module /path/to/your/linode/backend/src/
```

## Usage

```typescript
import PricingEngine from './standalone_pricing_module';

// Calculate a graded comic price
const result = PricingEngine.calculateAssetPrice({
  basePrice: 500,        // From PriceCharting/GoCollect
  grade: '9.8',          // CGC numeric grade
  grader: 'CGC',         // CGC, CBCS, or PGX
  labelType: 'Signature Series',  // Universal, SS, Restored, Qualified
  franchiseTier: 1,      // 1-4 popularity tier
  era: 'bronze',         // golden, silver, bronze, copper, modern
  printRun: 100000,      // Estimated print run
  year: 1974             // Publication year
});

console.log(result.adjustedPrice);  // Constrained to $50-$6000
console.log(result.marketCap);
console.log(result.float);
```

## Key Features

### Pricing Constraints
- All prices constrained to **$50 - $6,000** range
- Automatic float calculation based on era

### Grading Modifiers
- CGC: 1.0x (baseline)
- CBCS: 0.9x
- PGX: 0.75x
- Signature Series: +30%

### Scoring Formulas
- Total Comic Score (TCS)
- Character Score (CS)
- Creator Bond Score (CRE)
- Panel Profit Score (PPS)
- Variant Modifier (VM)

### Ticker Generation
Full support for all asset types:
- Comic stocks, graded comics
- Options, LEAPs, futures, warrants
- Bonds (corporate, creator, publisher)
- ETFs (publisher, era, themed)
- Digital assets (NFT, tokenized, fractional)

## No Database Dependencies

This module is **completely standalone** - it does not require any database connections or modifications. It only provides pure calculation functions.

## TypeScript Support

Full TypeScript support with exported types:
- `ComicEra`, `GradingCompany`, `LabelType`
- `AssetCategory`, `InstrumentType`
- `PricingResult`, `FloatCalculation`

## License

Part of the Panel Profits project.
