# CREATOR Asset Class (Artists, Writers, Inkers)

## Definition

Creator assets represent tradeable shares in comic book creators—writers, artists, inkers, colorists, and editors. Value derives from career output, legacy impact, key issues created, and cultural influence.

## Subtypes & Shares Outstanding

| Subtype | Shares | Examples |
|---------|--------|----------|
| Living Creator | 100 | Jim Lee, Donny Cates |
| Legend | 50 | Frank Miller, Alan Moore |
| Estate (Deceased) | 10 | Jack Kirby, Steve Ditko |

## Role Multipliers

| Role | Base Weight | Description |
|------|-------------|-------------|
| Writer | 1.0x | Script and story |
| Penciler | 1.2x | Primary art |
| Cover Artist | 1.5x | Cover art commands premium |
| Inker | 0.6x | Inking contribution |
| Colorist | 0.5x | Color contribution |
| Editor | 0.4x | Editorial direction |
| Letterer | 0.3x | Lettering work |

## Base Formula

```
creatorOutput = annualWorkScore + legacyImpact + keyIssuesCreated + awards + franchiseInfluence

creatorValue = creatorOutput × momentum × significance × demand

sharePrice = creatorValue / sharesOutstanding
```

## Output Components

| Component | Weight | Range | Description |
|-----------|--------|-------|-------------|
| Annual Work Score | 20% | 0-100 | Recent productivity |
| Legacy Impact | 30% | 0-500 | Historical influence |
| Key Issues Created | 25% | Count × 10 | First appearances, major keys |
| Awards | 10% | 0-100 | Eisner, Harvey, etc. |
| Franchise Influence | 15% | 0-100 | Characters/franchises created |

## Creator Tier Classification

| Tier | Criteria | Examples | Base Value |
|------|----------|----------|------------|
| Master | 50+ years influence, created major franchise | Stan Lee, Jack Kirby | $500,000+ |
| Legend | 25+ years, multiple iconic runs | Frank Miller, Todd McFarlane | $100,000-$500,000 |
| Elite | 15+ years, signature runs | Jim Lee, Geoff Johns | $50,000-$100,000 |
| Established | 10+ years, consistent output | Donny Cates, Chip Zdarsky | $20,000-$50,000 |
| Rising | <10 years, notable works | Jonathan Hickman (early) | $5,000-$20,000 |

## Key Issue Creation Bonus

| Key Type | Bonus per Issue |
|----------|-----------------|
| Created New Character (1st App) | +$5,000 |
| First Appearance Artist | +$2,500 |
| Major Event Writer | +$3,000 |
| Iconic Cover | +$1,500 |
| Classic Run | +$10,000 total |

## Award Scoring

| Award | Points |
|-------|--------|
| Eisner Award (Best Writer/Artist) | 20 |
| Harvey Award | 15 |
| Inkpot Award | 10 |
| Eagle Award | 10 |
| Will Eisner Hall of Fame | 50 |
| Jack Kirby Hall of Fame | 40 |

## Worked Example

**Jack Kirby (Estate)**

```
Annual Work Score     = 0 (deceased, but legacy continues)
Legacy Impact         = 500 (maximum - co-created Marvel Universe)
Key Issues Created    = 150+ × 10 = 1,500+
Awards                = 100 (Hall of Fame, lifetime achievement)
Franchise Influence   = 100 (X-Men, Fantastic Four, New Gods, Eternals)

Creator Output        = 0 + 500 + 1500 + 100 + 100 = 2,200

× Momentum (MCU Eternals)    = 2,200 × 1.3 = 2,860
× Significance (Master)      = 2,860 × 5.0 = 14,300
× Demand (legendary)         = 14,300 × 4.0 = 57,200

Creator Value         = $57,200 × 100 (base multiplier) = $5,720,000
Shares Outstanding    = 10 (estate)
Share Price           = $572,000.00
```

## Dividend Yield

Creators pay dividends based on ongoing royalties and licensing:

```
quarterlyDividend = (licensingRevenue + royalties) × creatorSharePercentage
annualYield = (quarterlyDividend × 4) / sharePrice
```

## TypeScript Implementation

```typescript
import { priceCreator } from '@/lib/pricing/adapters/creatorAdapter';

const result = priceCreator({
  creatorId: 'jack-kirby',
  name: 'Jack Kirby',
  role: 'artist',
  isLiving: false,
  careerStart: 1937,
  careerEnd: 1994,
  keyIssuesCreated: 150,
  majorCharactersCreated: ['Fantastic Four', 'X-Men', 'Hulk', 'Thor', 'New Gods', 'Eternals'],
  awards: ['Will Eisner Hall of Fame', 'Jack Kirby Hall of Fame'],
  popularity: 100,
  currentlyActive: false,
});

console.log(result.fairMarketValue);  // $5,720,000
console.log(result.sharePrice);       // $572,000.00
```
