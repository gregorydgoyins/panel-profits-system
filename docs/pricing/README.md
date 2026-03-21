# Panel Profits Pricing System

## Overview

Panel Profits uses a multi-factor pricing engine that calculates Fair Market Value (FMV) for comic book assets. Each comic issue represents 100 tradeable shares, with share price = FMV / 100.

## Asset Classes

| Asset Class | Description | Shares Outstanding |
|-------------|-------------|-------------------|
| [STOCK](./STOCK.md) | Comic book issues (key covers, common covers, variants) | 100 per issue |
| [BOND](./BOND.md) | Publisher, franchise, and creator bonds | 1,000 per bond |
| [ETF](./ETF.md) | Era, publisher, genre, character bundles | 1,000 per ETF |
| [DERIVATIVE](./DERIVATIVE.md) | Options and speculation futures | Contract-based |
| [CHARACTER](./CHARACTER.md) | Superhero/villain tradeable assets | Tier-based (10-100) |
| [TEAM](./TEAM.md) | Team-based assets (Avengers, X-Men, etc.) | 100 per team |
| [LOCATION](./LOCATION.md) | Iconic locations (Gotham, Asgard, etc.) | 50 per location |
| [GADGET](./GADGET.md) | Iconic items (Mjolnir, Infinity Gauntlet, etc.) | Rarity-based (1-25) |
| [CREATOR](./CREATOR.md) | Comic book artists, writers, and creators | 10-100 per creator |
| [NFT](./NFT.md) | Digital collectibles and cover art | 1 per NFT |
| [CRYPTO](./CRYPTO.md) | Utility and governance tokens | 1B supply |
| [FUND](./FUND.md) | Index, hedge, and collector funds | 1,000 per fund |

## Special Indices

| Index | Description | Documentation |
|-------|-------------|---------------|
| [CE50](./CE50_METRICS.md) | Collectors Equity 50 - Canon of greatest comics | 20-metric scoring matrix |
| PPIX 100 | Investable key issues index | Coming soon |

## Core Pricing Formula

### Base Formula
```
Price = FMV × M_grade × M_publisher × M_condition × (1 + M_sentiment)
```

### Expanded Formula (Production)
```
Price = FMV × M_grade × M_publisher × M_condition × (1 + M_sentiment) × (1 + M_momentum) × (1 + M_key) - C_press
```

## Variable Definitions

### Core Anchors

| Variable | Description | Source |
|----------|-------------|--------|
| `FMV` | Fair Market Value baseline | PriceCharting, GoCollect, GPA |
| `M_grade` | Grade multiplier (0.5-10.0 scale) | CGC/CBCS grade |
| `M_publisher` | Publisher liquidity factor | Marvel=1.05, DC=1.03, Indies=0.85-0.95 |
| `M_condition` | Page quality, restoration status | White pages=1.05, Restored=-0.15 |
| `M_sentiment` | Market/narrative sentiment | News, rumors, casting announcements |

### Advanced Variables

| Variable | Description | Range |
|----------|-------------|-------|
| `M_momentum` | Short-term price movement | -0.10 to +0.15 |
| `M_key` | Key issue premium | 0.05 (cameo) to 1.25+ (mega-key) |
| `C_press` | Pressing/regrading cost | $20-$150 deducted from ROI |

## Market Tier Classification

Each comic = 100 shares, so `sharePrice = FMV / 100`

| Tier | Share Price | FMV Equivalent | Volatility | Description |
|------|-------------|----------------|------------|-------------|
| **PINK SHEETS** | < $0.50 | < $50 | 2x-6x | OTC-like speculation, boom/bust cycles |
| **MID-CAP** | $0.50-$4.99 | $50-$499.99 | 1.5x | Standard market tier |
| **BLUE CHIP** | ≥ $5.00 | ≥ $500 | 0.7x | Grail-tier collectibles, stable |

### Pink Sheets Dynamics
- High volatility: 4x base with ±50% chaos factor (effective 2x-6x)
- Volume chaos: bimodal (dead quiet 0.1x OR meme-explosion 10x)
- Easily manipulated for arbitrage profit
- Sharp rises and falls, boom/bust cycles

## Worked Example

**X-Men #266 (First Gambit Appearance)**

| Step | Calculation | Result |
|------|-------------|--------|
| Base FMV | PriceCharting lookup | $400.00 |
| Grade (9.6) | $400 × 0.85 | $340.00 |
| Publisher (Marvel) | $340 × 1.05 | $357.00 |
| Condition (White Pages) | $357 × 1.05 | $374.85 |
| Sentiment (MCU rumors) | $375 × 1.10 | $412.50 |
| Momentum (uptick) | $412 × 1.05 | $433.13 |
| Key Issue (1st Gambit) | $433 × 1.30 | $562.97 |
| Press Cost | $563 - $80 | **$482.97** |

**Share Price:** $482.97 / 100 = **$4.83/share** (MID-CAP tier)

## PPIX 100 Index

The PPIX 100 tracks the top 100 comic-related assets:
- 40% Creator Stocks (Stan Lee, Jack Kirby, Todd McFarlane, etc.)
- 35% Superhero Stocks (Spider-Man, Batman, X-Men, etc.)
- 25% Publisher Bonds (Marvel, DC, Image, etc.)

## Data Sources

| Source | Usage | Priority |
|--------|-------|----------|
| PriceCharting | Primary FMV for graded comics | 1 (Authoritative) |
| GoCollect | Secondary FMV, census data | 2 |
| GPA Analysis | Historical sales, trends | 3 |
| Cover Price | Modern comics (2020+) fallback | 4 (Modern only) |

## Implementation

TypeScript pricing kernel: `client/src/lib/pricing/`

```typescript
import { computePrice, computeStockPrice } from '@/lib/pricing';

const result = computeStockPrice({
  type: 'stock',
  baseValue: 400,  // FMV from PriceCharting
  era: 'copper',
  isKeyIssue: true,
  keyTier: 'major_key',
  grade: { grade: 9.6, certification: 'cgc' },
  publisher: { name: 'Marvel', tier: 'major', marketShare: 0.40 },
  // ... additional context
});

console.log(result.fairMarketValue);  // $482.97
console.log(result.sharePrice);       // $4.83
```
