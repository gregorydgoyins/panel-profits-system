# NFT Asset Class (Digital Collectibles)

## Definition

NFT assets represent unique digital collectibles—cover art, character portraits, moments, and legendary digital items. Value derives from rarity, artist reputation, collection strength, and holder activity.

## Subtypes & Shares Outstanding

| Subtype | Shares | Examples |
|---------|--------|----------|
| Cover Art | 1 | Digitized iconic covers |
| Character Portrait | 1 | Unique character renders |
| Moment | 1 | Animated key scenes |
| Collectible | 1 | Standard digital items |
| Legendary | 1 | Ultra-rare one-of-ones |

All NFTs = 1 share (unique, non-fungible)

## Base Formula

```
nftOutput = rarity + ownerActivity + hypeIndex + culturalImpact

nftValue = nftOutput × scarcity × demand × momentum × artistValue

sharePrice = nftValue / 1
```

## Output Components

| Component | Weight | Range | Description |
|-----------|--------|-------|-------------|
| Rarity Score | 30% | 0-100 | Edition size, trait rarity |
| Owner Activity | 20% | 0-100 | Trading volume, holder count |
| Hype Index | 25% | 0-100 | Social media, community buzz |
| Cultural Impact | 25% | 0-100 | Connection to physical collectibles |

## Rarity Tier

| Tier | Edition Size | Multiplier |
|------|--------------|------------|
| Mythic | 1 of 1 | 50.0x |
| Legendary | 2-10 | 10.0x |
| Epic | 11-50 | 5.0x |
| Rare | 51-250 | 2.5x |
| Uncommon | 251-1000 | 1.5x |
| Common | 1000+ | 1.0x |

## Artist Value Bonus

| Artist Tier | Bonus |
|-------------|-------|
| Legendary (Alex Ross, Jim Lee) | +100% |
| Master (Pepe Larraz, Patrick Gleason) | +50% |
| Established | +25% |
| Rising | +10% |
| Unknown | 0% |

## Collection Strength

NFTs benefit from belonging to strong collections:

| Collection Rating | Multiplier |
|-------------------|------------|
| Blue Chip (DC NFTs, Marvel) | 2.0x |
| Established | 1.5x |
| New/Promising | 1.2x |
| Speculative | 1.0x |

## Trait Rarity Calculation

For NFTs with traits:

```
traitScore = Σ(1 / traitFrequency × traitWeight)

where:
  traitFrequency = % of collection with this trait
  traitWeight = importance of trait category
```

## Utility Premium

NFTs with utility receive bonuses:

| Utility Type | Premium |
|--------------|---------|
| Access/Membership | +30% |
| Staking Rewards | +25% |
| Physical Redemption | +50% |
| Exclusive Content | +20% |
| Gaming Integration | +35% |

## Floor Price Mechanics

```
floorPrice = lowestListingPrice in collection
premiumOverFloor = (nftPrice - floorPrice) / floorPrice × 100
```

## Worked Example

**Alex Ross Superman Cover NFT (1 of 1)**

```
Rarity Score        = 100 (1 of 1)
Owner Activity      = 60 (held by collector)
Hype Index          = 80 (Alex Ross legendary)
Cultural Impact     = 90 (iconic character)

NFT Output          = 100 + 60 + 80 + 90 = 330

× Rarity (Mythic)       = 330 × 50.0 = 16,500
× Demand                = 16,500 × 3.0 = 49,500
× Momentum              = 49,500 × 1.2 = 59,400
× Artist (Legendary)    = 59,400 × 2.0 = 118,800

NFT Value           = $118,800
Shares Outstanding  = 1
Share Price         = $118,800.00
```

## TypeScript Implementation

```typescript
import { priceNFT } from '@/lib/pricing/adapters/nftAdapter';

const result = priceNFT({
  type: 'nft',
  subtype: 'cover_art',
  nftId: 'alex-ross-superman-001',
  name: 'Alex Ross Superman Cover #1',
  collection: 'DC Legends Collection',
  artist: 'Alex Ross',
  edition: 1,
  maxEdition: 1,
  rarity: 'mythic',
  mintDate: new Date('2024-01-15'),
  lastSalePrice: 95000,
  floorPrice: 500,
  trait: ['Full Body', 'Flying Pose', 'Classic Costume', 'Sunrise Background'],
  utility: ['Exclusive Prints', 'Convention Access'],
});

console.log(result.fairMarketValue);  // $118,800
console.log(result.floorPrice);       // $500
console.log(result.priceChange24h);   // Variable
```
