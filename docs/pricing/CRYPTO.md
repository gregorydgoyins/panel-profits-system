# CRYPTO Asset Class (Tokens)

## Definition

Crypto assets represent tradeable tokens within the Panel Profits ecosystem—utility tokens, governance tokens, meme tokens, and stablecoins. Value derives from trade volume, narrative alignment, and ecosystem utility.

## Subtypes & Shares Outstanding

| Subtype | Total Supply | Examples |
|---------|--------------|----------|
| Utility Token | 1,000,000,000 | Platform credits, access tokens |
| Governance Token | 100,000,000 | Voting rights tokens |
| Meme Token | 10,000,000,000 | Community-driven speculative |
| Stablecoin | Unlimited | Pegged to asset value |

## Base Formula

```
tokenOutput = tradeVolume + narrativeAlignment + velocityOfAttention + hypeCycle

tokenValue = tokenOutput × liquidity × backing × momentum

price = tokenValue / circulatingSupply
marketCap = price × circulatingSupply
```

## Output Components

| Component | Weight | Range | Description |
|-----------|--------|-------|-------------|
| Trade Volume | 30% | 0-100 | 24h trading activity |
| Narrative Alignment | 25% | 0-100 | Connection to comic IP |
| Velocity of Attention | 25% | 0-100 | Social momentum |
| Hype Cycle | 20% | 0-100 | Market cycle position |

## Liquidity Score

| Score | Classification | Spread |
|-------|----------------|--------|
| 90-100 | Very Liquid | <0.1% |
| 70-89 | Liquid | 0.1-0.5% |
| 50-69 | Moderate | 0.5-1.0% |
| 30-49 | Low | 1.0-3.0% |
| <30 | Illiquid | >3.0% |

## Backing Multiplier

| Backing Type | Multiplier |
|--------------|------------|
| Asset-Backed (Physical) | 1.5x |
| IP-Backed (Franchise) | 1.3x |
| Revenue-Backed | 1.2x |
| Community-Backed | 1.0x |
| Unbacked | 0.8x |

## Volatility Classification

| 24h Volatility | Risk Level | Trading Behavior |
|----------------|------------|------------------|
| >50% | Extreme | High-risk speculation |
| 25-50% | High | Active trading |
| 10-25% | Moderate | Standard trading |
| 5-10% | Low | Stable trading |
| <5% | Very Low | Stablecoin behavior |

## Staking APY

Tokens with staking receive yield:

| Lock Period | Base APY | Boost |
|-------------|----------|-------|
| No Lock | 3% | 1.0x |
| 30 Days | 8% | 1.2x |
| 90 Days | 15% | 1.5x |
| 180 Days | 25% | 2.0x |
| 365 Days | 40% | 3.0x |

## Fully Diluted Valuation

```
FDV = currentPrice × totalSupply
circulatingRatio = circulatingSupply / totalSupply
```

## Token Velocity

```
velocity = tradeVolume / marketCap

High velocity (>1.0) = speculative trading
Low velocity (<0.1) = holding behavior
```

## Worked Example

**PP-COIN (Panel Profits Utility Token)**

```
Trade Volume         = 70 (moderate activity)
Narrative Alignment  = 90 (core platform token)
Velocity of Attention = 60 (steady interest)
Hype Cycle           = 50 (mid-cycle)

Token Output         = 70 + 90 + 60 + 50 = 270

× Liquidity (0.85)       = 270 × 0.85 = 229.5
× Backing (IP-backed)    = 229.5 × 1.3 = 298.35
× Momentum               = 298.35 × 1.1 = 328.19

Token Value          = $328.19 (per unit base)
Total Supply         = 1,000,000,000
Circulating Supply   = 400,000,000

Price                = $0.00082
Market Cap           = $328,185
FDV                  = $820,463
```

## TypeScript Implementation

```typescript
import { priceCrypto } from '@/lib/pricing/adapters/cryptoAdapter';

const result = priceCrypto({
  type: 'crypto',
  subtype: 'utility_token',
  tokenId: 'pp-coin',
  name: 'PP-COIN',
  symbol: 'PPC',
  totalSupply: 1000000000,
  circulatingSupply: 400000000,
  marketCap: 328185,
  backedBy: 'Panel Profits Platform',
  utility: ['Trading Fees', 'Premium Access', 'Governance'],
  stakingAPY: 15,
  liquidityDepth: 0.85,
  volatility24h: 0.18,
});

console.log(result.price);            // $0.00082
console.log(result.marketCap);        // $328,185
console.log(result.fullyDilutedValue); // $820,463
```
