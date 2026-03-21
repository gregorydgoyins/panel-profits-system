# STOCK Asset Class (Comic Issues)

## Definition

Stocks represent individual comic book issues - the core tradeable asset in Panel Profits. Each comic issue = 100 shares.

## Base Formula

```
stockValue = FMV × M_grade × M_publisher × M_scarcity × M_era × M_momentum × M_key × M_franchise
sharePrice = stockValue / 100
```

## Input Variables

| Variable | Description | Source | Range |
|----------|-------------|--------|-------|
| `FMV` | Fair Market Value baseline | PriceCharting, GoCollect | $1 - $5,000,000+ |
| `M_grade` | CGC/CBCS grade multiplier | Certification label | 0.02x - 15x |
| `M_publisher` | Publisher liquidity factor | Publisher tier | 0.85x - 1.10x |
| `M_scarcity` | Census population + variant type | CGC census | 1.0x - 250x |
| `M_era` | Era-based multiplier | Publication year | 1.0x - 8.5x |
| `M_momentum` | Short-term price velocity | Recent sales | 0.90x - 1.15x |
| `M_key` | Key issue premium | First appearances, deaths | 1.0x - 2.25x |
| `M_franchise` | Franchise value (MCU, DCEU) | Media presence | 1.0x - 1.5x |

## Grade Multiplier Table (M_grade)

| Grade | Raw | CGC | CBCS | PGX |
|-------|-----|-----|------|-----|
| 10.0 | - | 15.0x | 14.4x | 13.2x |
| 9.9 | - | 10.0x | 9.6x | 8.8x |
| 9.8 | - | 5.0x | 4.8x | 4.4x |
| 9.6 | - | 2.5x | 2.4x | 2.2x |
| 9.4 | - | 1.8x | 1.73x | 1.58x |
| 9.2 | - | 1.4x | 1.34x | 1.23x |
| 9.0 | 1.0x | 1.2x | 1.15x | 1.06x |
| 8.0 | 0.7x | 0.85x | 0.82x | 0.75x |
| 7.0 | 0.5x | 0.6x | 0.58x | 0.53x |
| 6.0 | 0.35x | 0.4x | 0.38x | 0.35x |
| 5.0 | 0.25x | 0.28x | 0.27x | 0.25x |
| 4.0 | 0.18x | 0.2x | 0.19x | 0.18x |
| 3.0 | 0.12x | 0.13x | 0.12x | 0.11x |
| 2.0 | 0.08x | 0.08x | 0.08x | 0.07x |
| 1.0 | 0.04x | 0.04x | 0.04x | 0.04x |
| 0.5 | 0.02x | 0.02x | 0.02x | 0.02x |

**Grader Weight:** CGC = 1.0, CBCS = 0.96, PGX = 0.88

## Era Multiplier Table (M_era)

| Era | Years | Base Multiplier | Key Issue Boost |
|-----|-------|-----------------|-----------------|
| Golden Age | 1938-1956 | 8.5x | +50% |
| Silver Age | 1956-1970 | 4.2x | +35% |
| Bronze Age | 1970-1985 | 2.1x | +25% |
| Copper Age | 1985-1991 | 1.5x | +15% |
| Modern Age | 1992-2004 | 1.0x | +10% |
| Post-Modern | 2005+ | 1.0x | +5% |

## Key Issue Tier (M_key)

| Tier | Description | Multiplier Range |
|------|-------------|------------------|
| Mega-Key | First Spider-Man, first X-Men, major deaths | 1.50x - 2.25x |
| Major Key | First villain, costume change, team formation | 1.25x - 1.50x |
| Minor Key | Cameos becoming full appearances | 1.10x - 1.25x |
| Cameo | Brief first appearance | 1.05x - 1.10x |
| Common | Standard issue | 1.0x |

## Publisher Multiplier (M_publisher)

| Publisher | Tier | Multiplier | Market Share |
|-----------|------|------------|--------------|
| Marvel | Major | 1.05x | 40% |
| DC | Major | 1.03x | 30% |
| Image | Mid-Tier | 0.95x | 8% |
| Dark Horse | Mid-Tier | 0.92x | 3% |
| IDW | Mid-Tier | 0.90x | 2% |
| Valiant | Indie | 0.88x | 1% |
| BOOM! Studios | Indie | 0.85x | 1% |
| Other | Indie | 0.85x | <1% |

## Variant Scarcity (M_scarcity)

| Variant Type | Ratio | Multiplier |
|--------------|-------|------------|
| Regular Cover | 1:1 | 1.0x |
| Ratio Variant | 1:10 | 2.5x |
| Ratio Variant | 1:25 | 6.0x |
| Ratio Variant | 1:50 | 15x |
| Ratio Variant | 1:100 | 35x |
| Ratio Variant | 1:200 | 75x |
| Ratio Variant | 1:500 | 150x |
| Ratio Variant | 1:1000 | 250x |
| Convention Exclusive | Limited | 3.0x - 10x |
| Newsstand | Era-dependent | 1.2x - 3.0x |
| Foreign Edition | Market-dependent | 0.5x - 2.0x |
| Error/Misprint | Unique | 2.0x - 50x |
| Sketch Cover | Artist-signed | 5.0x - 100x |
| Virgin Cover | No trade dress | 1.5x - 3.0x |

## Market Tier Classification

Based on resulting share price (FMV / 100):

| Tier | Share Price | FMV Range | Volatility | Characteristics |
|------|-------------|-----------|------------|-----------------|
| Pink Sheets | < $0.50 | < $50 | 2x-6x | OTC speculation, boom/bust |
| Mid-Cap | $0.50-$4.99 | $50-$499 | 1.5x | Standard trading |
| Blue Chip | ≥ $5.00 | ≥ $500 | 0.7x | Grail-tier, stable |

## Floor/Ceiling Controls

### Floors (Minimum Values)

| Era | Base Floor | Key Issue Floor |
|-----|------------|-----------------|
| Golden | $500 | $50,000 |
| Silver | $100 | $500 |
| Bronze | $25 | $50 |
| Copper | $10 | $15 |
| Modern | $3 | $15 |
| Post-Modern | $2 | $3 |

### Ceilings (Maximum Values)

| Era | Non-Key Ceiling | Key Ceiling |
|-----|-----------------|-------------|
| Golden | $5,000 | $15,000,000 |
| Silver | $1,500 | $8,000,000 |
| Bronze | $300 | $2,000,000 |
| Copper | $100 | $800,000 |
| Modern | $50 | $500 |
| Post-Modern | $25 | $200 |

## Worked Example

**Amazing Spider-Man #300 (First Venom) - CGC 9.8**

```
FMV (PriceCharting)     = $1,200
× Grade (9.8 CGC)       = $1,200 × 5.0 = $6,000
× Publisher (Marvel)    = $6,000 × 1.05 = $6,300
× Era (Copper)          = $6,300 × 1.5 = $9,450
× Key (Major - 1st Venom) = $9,450 × 1.35 = $12,757.50
× Momentum (stable)     = $12,757.50 × 1.0 = $12,757.50

Final FMV = $12,757.50
Share Price = $12,757.50 / 100 = $127.58
Market Tier = BLUE CHIP (stable, low volatility)
```

## TypeScript Implementation

```typescript
import { priceStock } from '@/lib/pricing/adapters/stockAdapter';

const result = priceStock({
  type: 'stock',
  subtype: 'key_cover',
  issueId: 'asm-300',
  seriesName: 'Amazing Spider-Man',
  issueNumber: 300,
  year: 1988,
  era: 'copper',
  publisher: { name: 'Marvel', tier: 'major', marketShare: 0.40, avgLiquidity: 0.9, volatility: 0.15 },
  characters: [{ name: 'Venom', tier: 'a_list', franchises: ['Spider-Verse'] }],
  creators: [{ name: 'Todd McFarlane', role: 'artist', popularity: 95 }],
  storylines: [],
  franchises: [{ name: 'Spider-Verse', publisher: 'Marvel', characterCount: 50, movieCount: 3, tvShowCount: 2, merchandiseValue: 500000000 }],
  coverRarity: { variantType: 'regular' },
  grade: { grade: 9.8, certification: 'cgc' },
  isKeyIssue: true,
  keyTier: 'major_key',
  keyCategory: 'First Venom full appearance',
  baseValue: 1200,
});

console.log(result.fairMarketValue);  // $12,757.50
console.log(result.sharePrice);       // $127.58
```
