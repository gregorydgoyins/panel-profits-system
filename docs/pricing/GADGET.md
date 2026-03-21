# GADGET Asset Class (Artifacts & Weapons)

## Definition

Gadget assets represent tradeable shares in iconic comic book items—weapons, armor, vehicles, artifacts, and mystical objects. Value derives from power level, cultural recognition, and narrative significance.

## Subtypes & Shares Outstanding

| Subtype | Shares | Examples |
|---------|--------|----------|
| Weapon | 10-25 | Mjolnir, Batarang, Adamantium Claws |
| Armor | 10-25 | Iron Man Armor, Nth Metal |
| Vehicle | 25 | Batmobile, Quinjet, Invisible Jet |
| Artifact | 1-10 | Infinity Gauntlet, Cosmic Cube |
| Technology | 25 | Web-Shooters, Mother Box |
| Mystical | 1-10 | Eye of Agamotto, Helmet of Fate |

**Mythic Items:** 1 share (Thor's Hammer, Infinity Gauntlet)
**Rare Items:** 10 shares (Captain America's Shield)
**Tech Gadgets:** 25 shares (Web-Shooters, Batarangs)

## Base Formula

```
artifactOutput = powerLevel + storylineImpact + exclusivity + culturalHeat

gadgetValue = artifactOutput × scarcity × demand × significance × era × momentum

sharePrice = gadgetValue / sharesOutstanding
```

## Output Components

| Component | Weight | Range | Description |
|-----------|--------|-------|-------------|
| Power Level | 30% | 0-100 | In-universe power rating |
| Storyline Impact | 25% | 0-100 | Role in major stories |
| Exclusivity | 25% | 0-100 | Uniqueness (1 of 1 vs mass-produced) |
| Cultural Heat | 20% | 0-100 | Real-world recognition |

## Power Level Scale

| Score | Category | Examples |
|-------|----------|----------|
| 95-100 | Universe-Altering | Infinity Gauntlet, Ultimate Nullifier |
| 85-94 | Cosmic | Mjolnir, Power Cosmic |
| 70-84 | Planetary | Captain America's Shield, Green Lantern Ring |
| 50-69 | City-Level | Iron Man Armor, Batsuit |
| 30-49 | Street-Level | Web-Shooters, Batarangs |
| <30 | Standard | Utility Belt items |

## Exclusivity Multiplier

| Uniqueness | Multiplier | Examples |
|------------|------------|----------|
| One of One | 10.0x | Mjolnir, Infinity Gauntlet |
| Limited (2-5) | 5.0x | Green Lantern Rings (one per sector) |
| Rare (6-100) | 2.5x | Adamantium items |
| Uncommon | 1.5x | Vibranium tech |
| Mass Produced | 1.0x | Standard weapons |

## Owner Prominence Bonus

| Owner Tier | Bonus |
|------------|-------|
| A-List Hero | +50% |
| B-List Hero | +25% |
| Team Equipment | +15% |
| Villain Gear | +20% |
| Historical Only | +10% |

## Worked Example

**Mjolnir (Thor's Hammer)**

```
Power Level         = 95 (cosmic)
Storyline Impact    = 90 (Ragnarok, multiple events)
Exclusivity         = 100 (one of one)
Cultural Heat       = 95 (MCU iconic)

Artifact Output     = 95 + 90 + 100 + 95 = 380

× Scarcity (unique)     = 380 × 10.0 = 3,800
× Demand (iconic)       = 3,800 × 4.0 = 15,200
× Significance          = 15,200 × 3.0 = 45,600
× Era (Silver)          = 45,600 × 2.5 = 114,000
× Momentum (MCU)        = 114,000 × 1.3 = 148,200
× Owner (Thor A-list)   = 148,200 × 1.5 = 222,300

Gadget Value        = $222,300
Shares Outstanding  = 1 (mythic)
Share Price         = $222,300.00
```

## TypeScript Implementation

```typescript
import { priceGadget } from '@/lib/pricing/adapters/gadgetAdapter';

const result = priceGadget({
  type: 'gadget',
  subtype: 'weapon',
  gadgetId: 'mjolnir-616',
  name: 'Mjolnir',
  owner: 'Thor',
  publisher: 'Marvel',
  powerLevel: 95,
  iconicValue: 98,
  firstAppearanceYear: 1962,
  mediaAppearances: 15,
  isUnique: true,
  materials: ['Uru'],
  abilities: ['Weather Control', 'Flight', 'Energy Projection', 'Worthiness Enchantment'],
  franchises: ['Thor', 'Avengers'],
});

console.log(result.fairMarketValue);  // $222,300
console.log(result.sharePrice);       // $222,300 (1 share)
```
