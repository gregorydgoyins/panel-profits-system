# DERIVATIVE Asset Class (Options & Futures)

## Definition

Derivatives are contracts whose value derives from underlying comic assets. Panel Profits supports options (calls/puts) and speculation futures tied to comic events.

## Subtypes

| Subtype | Description | Settlement |
|---------|-------------|------------|
| Call Option | Right to buy at strike price | Cash |
| Put Option | Right to sell at strike price | Cash |
| Future | Obligation to buy/sell at expiry | Cash |
| Speculation Future | Event-based binary outcome | Cash |

## Expiration Schedule

**Third Friday of each month** - All options and futures expire at 4:00 PM EST on the third Friday.

| Month | Expiration Date (2025) |
|-------|------------------------|
| January | January 17 |
| February | February 21 |
| March | March 21 |
| April | April 18 |
| May | May 16 |
| June | June 20 |
| July | July 18 |
| August | August 15 |
| September | September 19 |
| October | October 17 |
| November | November 21 |
| December | December 19 |

## Options Pricing (Modified Black-Scholes)

```
callPremium = S × N(d1) - K × e^(-rT) × N(d2)
putPremium = K × e^(-rT) × N(-d2) - S × N(-d1)

where:
  d1 = [ln(S/K) + (r + σ²/2)T] / (σ√T)
  d2 = d1 - σ√T
  
  S = underlying share price
  K = strike price
  r = risk-free rate (2.5%)
  T = time to expiration (years)
  σ = implied volatility
  N() = cumulative normal distribution
```

## Strike Price Grid

Strikes are set at standard intervals from the underlying price:

| Underlying Price | Strike Intervals |
|------------------|------------------|
| < $5 | $0.50 |
| $5 - $25 | $1.00 |
| $25 - $100 | $2.50 |
| $100 - $500 | $5.00 |
| > $500 | $10.00 |

Standard strikes offered: ATM ±5%, ±10%, ±20%

## Implied Volatility by Asset Type

| Asset Type | Base IV | Event Boost |
|------------|---------|-------------|
| Blue Chip Stock | 25% | +10-20% |
| Mid-Cap Stock | 40% | +15-30% |
| Pink Sheet Stock | 80% | +30-60% |
| Character | 35% | +20-40% |
| Team | 30% | +15-25% |

## Event-Driven Volatility Spikes

| Event Type | IV Increase | Duration |
|------------|-------------|----------|
| Movie Announcement | +60% | 2 weeks |
| TV Series Premiere | +45% | 1 week |
| Video Game Release | +30% | 1 week |
| Character Death (Comics) | +70% | 3 days |
| Resurrection | +50% | 1 week |
| Reboot/Retcon | +40% | 2 weeks |
| Key Issue Reprint | -20% | Permanent |

## Greeks Calculation

| Greek | Formula | Interpretation |
|-------|---------|----------------|
| Delta (Δ) | ∂V/∂S | Price sensitivity to underlying |
| Gamma (Γ) | ∂²V/∂S² | Delta sensitivity |
| Theta (Θ) | ∂V/∂T | Time decay |
| Vega (ν) | ∂V/∂σ | Volatility sensitivity |

### Typical Greek Values

| Moneyness | Delta (Call) | Delta (Put) | Gamma | Theta |
|-----------|--------------|-------------|-------|-------|
| Deep ITM | 0.90+ | -0.10 | Low | Low |
| ATM | 0.50 | -0.50 | High | High |
| Deep OTM | 0.10 | -0.90 | Low | Low |

## Speculation Futures

Binary outcomes tied to comic events:

| Event Type | Example | Payout |
|------------|---------|--------|
| Movie Success | "Blade movie > $500M box office" | 2:1 |
| Character Appearance | "Spider-Man in next Avengers film" | 1.5:1 |
| Key Issue Discovery | "New Action Comics #1 surfaces" | 10:1 |
| Death Event | "Major X-Men death in 2025" | 3:1 |

## Worked Example

**ASM #300 (Venom) Call Option**

```
Underlying (S)      = $127.58 (share price)
Strike (K)          = $130.00 (ATM +2%)
Time to Expiry (T)  = 30 days = 0.082 years
Risk-Free Rate (r)  = 2.5%
Implied Vol (σ)     = 40%

d1 = [ln(127.58/130) + (0.025 + 0.16/2)(0.082)] / (0.40 × √0.082)
d1 = [-0.0187 + 0.0087] / 0.1146
d1 = -0.087

d2 = -0.087 - 0.1146 = -0.202

N(d1) = 0.465
N(d2) = 0.420

Call Premium = 127.58 × 0.465 - 130 × e^(-0.025×0.082) × 0.420
Call Premium = 59.32 - 54.51
Call Premium = $4.81

Greeks:
  Delta = 0.465
  Gamma = 0.034
  Theta = -0.12 (per day)
  Vega = 0.18
```

## Breakeven Calculation

```
callBreakeven = strike + premium
putBreakeven = strike - premium
```

## TypeScript Implementation

```typescript
import { priceDerivative } from '@/lib/pricing/adapters/derivativeAdapter';

const result = priceDerivative({
  type: 'derivative',
  subtype: 'call_option',
  derivativeId: 'asm300-call-130-jan25',
  name: 'ASM #300 Jan 2025 $130 Call',
  underlyingAssetId: 'asm-300',
  underlyingPrice: 127.58,
  strikePrice: 130.00,
  expirationDays: 30,
  impliedVolatility: 0.40,
  eventType: undefined,
  eventProbability: undefined,
});

console.log(result.premium);          // $4.81
console.log(result.intrinsicValue);   // $0.00 (OTM)
console.log(result.timeValue);        // $4.81
console.log(result.delta);            // 0.465
console.log(result.gamma);            // 0.034
console.log(result.theta);            // -0.12
console.log(result.vega);             // 0.18
console.log(result.breakeven);        // $134.81
```
