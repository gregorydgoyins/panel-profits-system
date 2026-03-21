# ETF Asset Class (Baskets & Bundles)

## Definition

ETFs are diversified baskets of comic assets that track specific sectors, eras, publishers, or themes. Each ETF = 1,000 shares.

## Subtypes

| Subtype | Description | Example |
|---------|-------------|---------|
| Era ETF | Tracks specific comic era | Bronze Age Key ETF |
| Publisher ETF | Tracks single publisher | Marvel 100 Index |
| Genre ETF | Tracks genre category | Horror Comics ETF |
| Character ETF | Tracks character family | Spider-Verse ETF |
| Franchise ETF | Tracks franchise assets | X-Men Universe ETF |

## Base Formula

```
NAV = Σ(componentWeight × componentValue)
sharePrice = NAV / 1000
premium = (marketPrice - NAV) / NAV × 100
```

## Net Asset Value Calculation

```
NAV = Σ (weight_i × price_i) for all constituents i

where:
  weight_i = allocation percentage (0-100%)
  price_i = current fair market value of constituent
```

## Rebalancing Schedule

| Frequency | Action | Trigger |
|-----------|--------|---------|
| Daily | Price update | Market close |
| Weekly | Weight drift check | >5% deviation |
| Monthly | Full rebalance | Scheduled |
| Quarterly | Constituent review | Performance review |

## Expense Ratios

| ETF Type | Expense Ratio | Management Fee |
|----------|---------------|----------------|
| Era Index | 0.10% | 0.05% |
| Publisher Index | 0.15% | 0.08% |
| Sector/Genre | 0.25% | 0.12% |
| Thematic | 0.35% | 0.18% |
| Active Managed | 0.75% | 0.40% |

## Sample ETF: Bronze Age Key ETF (BAKE)

### Constituents

| Comic | Weight | FMV | Contribution |
|-------|--------|-----|--------------|
| Giant-Size X-Men #1 | 15% | $8,500 | $1,275 |
| Incredible Hulk #181 | 12% | $12,000 | $1,440 |
| Amazing Spider-Man #129 | 10% | $2,800 | $280 |
| Werewolf By Night #32 | 8% | $3,200 | $256 |
| Marvel Spotlight #5 | 7% | $4,500 | $315 |
| Iron Fist #14 | 6% | $1,200 | $72 |
| X-Men #94 | 6% | $2,100 | $126 |
| Tomb of Dracula #10 | 5% | $1,800 | $90 |
| Other (36 issues) | 31% | Various | $1,146 |

**Total NAV: $5,000**
**Share Price: $5.00**

## Diversification Score

```
diversificationScore = 1 - HHI

where HHI = Σ(weight_i²) (Herfindahl-Hirschman Index)
```

| Score | Rating | Interpretation |
|-------|--------|----------------|
| 0.90+ | Excellent | Highly diversified |
| 0.80-0.89 | Good | Well diversified |
| 0.70-0.79 | Fair | Moderate concentration |
| <0.70 | Poor | Concentrated risk |

## Liquidity Score

```
liquidityScore = avgDailyVolume / totalShares × weightedBidAsk
```

| Score | Rating | Spread |
|-------|--------|--------|
| 0.90+ | Very Liquid | <0.5% |
| 0.70-0.89 | Liquid | 0.5-1.0% |
| 0.50-0.69 | Moderate | 1.0-2.0% |
| <0.50 | Illiquid | >2.0% |

## Premium/Discount Mechanics

ETFs can trade above (premium) or below (discount) NAV:

| Condition | Range | Cause |
|-----------|-------|-------|
| Premium | +1% to +5% | High demand, illiquid constituents |
| At NAV | -0.5% to +0.5% | Normal trading |
| Discount | -1% to -5% | Low demand, market stress |

## Dividend Distribution

```
quarterlyDividend = (NAV_appreciation × 0.02) + Σ(constituent_dividends × weight)
```

## TypeScript Implementation

```typescript
import { priceETF } from '@/lib/pricing/adapters/etfAdapter';

const result = priceETF({
  type: 'etf',
  subtype: 'era_etf',
  etfId: 'bake-bronze-key',
  name: 'Bronze Age Key ETF',
  constituents: [
    { assetId: 'gsxm-1', weight: 0.15, currentPrice: 8500 },
    { assetId: 'ih-181', weight: 0.12, currentPrice: 12000 },
    { assetId: 'asm-129', weight: 0.10, currentPrice: 2800 },
    // ... additional constituents
  ],
  era: 'bronze',
  rebalanceFrequency: 'monthly',
  expenseRatio: 0.0010,
});

console.log(result.nav);                  // $5,000
console.log(result.sharePrice);           // $5.00
console.log(result.diversificationScore); // 0.85
console.log(result.liquidityScore);       // 0.78
```
