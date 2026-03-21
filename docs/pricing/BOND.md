# BOND Asset Class (Publisher/Franchise/Creator Bonds)

## Definition

Bonds represent fixed-income instruments tied to comic publishers, franchises, or creators. They provide stable yield based on the underlying entity's performance and stability.

## Subtypes

| Subtype | Description | Typical Maturity |
|---------|-------------|------------------|
| Publisher Bond | Backed by publisher revenue | 5-30 years |
| Franchise Bond | Backed by franchise performance | 3-10 years |
| Creator Bond | Backed by creator's work output | 1-5 years |

## Base Formula

```
bondPrice = parValue × (couponYield / currentYield) × creditAdjustment × durationAdjustment
yieldToMaturity = calculateYTM(couponRate, maturityYears, bondPrice, parValue)
```

## Input Variables

| Variable | Description | Range |
|----------|-------------|-------|
| `parValue` | Face value of bond | $100 - $10,000 |
| `couponYield` | Annual coupon rate | 2% - 15% |
| `stabilityScore` | Entity stability rating | 0-100 |
| `historicalVolatility` | Price volatility | 0.05 - 0.50 |
| `maturityYears` | Time to maturity | 1-30 years |

## Credit Rating System

| Rating | Stability Score | Yield Premium | Default Risk |
|--------|-----------------|---------------|--------------|
| AAA | 90-100 | +0.5% | Minimal |
| AA | 80-89 | +1.0% | Very Low |
| A | 70-79 | +1.5% | Low |
| BBB | 60-69 | +2.5% | Moderate |
| BB | 50-59 | +4.0% | Significant |
| B | 40-49 | +6.0% | High |
| CCC | <40 | +10.0% | Very High |

## Publisher Bond Ratings

| Publisher | Rating | Base Yield | Stability Score |
|-----------|--------|------------|-----------------|
| Marvel (Disney) | AAA | 3.5% | 98 |
| DC (Warner Bros) | AA | 4.2% | 85 |
| Image | A | 5.5% | 72 |
| Dark Horse | BBB | 6.8% | 65 |
| IDW | BB | 8.5% | 55 |
| Valiant | B | 10.5% | 45 |
| BOOM! | B | 11.0% | 42 |

## Duration Calculation

```
duration = Σ(t × PV(cashFlow_t)) / bondPrice
```

Modified duration for interest rate sensitivity:
```
modifiedDuration = duration / (1 + yield)
```

## Yield Curves

### Publisher Bond Yield Curve (Marvel AAA)

| Maturity | Yield |
|----------|-------|
| 1 year | 2.8% |
| 2 years | 3.1% |
| 5 years | 3.5% |
| 10 years | 4.0% |
| 20 years | 4.5% |
| 30 years | 4.8% |

### Indie Publisher Yield Curve (Image A)

| Maturity | Yield |
|----------|-------|
| 1 year | 4.5% |
| 2 years | 5.0% |
| 5 years | 5.8% |
| 10 years | 6.5% |

## Risk Premium Calculation

```
riskPremium = baseRate + creditSpread + liquiditySpread + volatilitySpread

where:
  baseRate = 2.5% (risk-free proxy)
  creditSpread = (100 - stabilityScore) × 0.08%
  liquiditySpread = (1 - publisherMarketShare) × 2%
  volatilitySpread = historicalVolatility × 5%
```

## Worked Example

**Marvel Publisher Bond (10-Year)**

```
Par Value           = $1,000
Coupon Rate         = 4.0%
Stability Score     = 98 (AAA)
Historical Vol      = 0.08
Maturity            = 10 years

Credit Spread       = (100 - 98) × 0.08% = 0.16%
Liquidity Spread    = (1 - 0.40) × 2% = 1.2%
Volatility Spread   = 0.08 × 5% = 0.4%

Total Yield         = 2.5% + 0.16% + 1.2% + 0.4% = 4.26%
Bond Price          = $1,000 × (4.0% / 4.26%) = $938.97
Duration            = 8.2 years
```

## Shares Outstanding

Bonds trade in 1,000 share units (like traditional bonds).

## TypeScript Implementation

```typescript
import { priceBond } from '@/lib/pricing/adapters/bondAdapter';

const result = priceBond({
  type: 'bond',
  subtype: 'publisher_bond',
  bondId: 'marvel-10y-2025',
  name: 'Marvel Entertainment 10Y Bond',
  issuer: 'Marvel',
  maturityYears: 10,
  parValue: 1000,
  publisher: { name: 'Marvel', tier: 'major', marketShare: 0.40, avgLiquidity: 0.95, volatility: 0.08 },
  stabilityScore: 98,
  historicalVolatility: 0.08,
});

console.log(result.price);           // $938.97
console.log(result.currentYield);    // 4.26%
console.log(result.creditRating);    // 'AAA'
console.log(result.duration);        // 8.2
```
