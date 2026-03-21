# TEAM Asset Class (Superteams)

## Definition

Team assets represent tradeable shares in iconic superhero teams. Value derives from aggregate member value, team history, and collective cultural impact.

## Subtypes & Shares Outstanding

| Subtype | Description | Shares | Examples |
|---------|-------------|--------|----------|
| Hero Team | Classic hero groups | 100 | Avengers, Justice League |
| Villain Team | Villain organizations | 50 | Brotherhood, Legion of Doom |
| Cosmic Team | Universe-scale teams | 10 | Guardians, Nova Corps |
| Street Level | Street-focused teams | 75 | Defenders, Birds of Prey |
| Covert Ops | Spy/black ops teams | 50 | X-Force, Suicide Squad |

## Base Formula

```
teamOutput = Σ(memberValue × roleWeight)

teamValue = teamOutput × scarcity × demand × significance × era × momentum × franchise

sharePrice = teamValue / sharesOutstanding
```

## Role Weight System

| Role | Weight | Description |
|------|--------|-------------|
| Core Member | 1.2x | Founding or essential members |
| Regular Member | 1.0x | Active roster members |
| Reserve Member | 0.7x | Part-time or backup |
| Affiliate | 0.5x | Associated but not official |
| Honorary | 0.3x | Symbolic membership only |
| Former Member | 0.2x | No longer active |

## Team Tier Multipliers

| Tier | Examples | Base Value | Demand Multiplier |
|------|----------|------------|-------------------|
| Legendary | Avengers, X-Men, Justice League | $100,000 | 4.0x |
| Major | Fantastic Four, Teen Titans | $50,000 | 3.0x |
| Significant | Defenders, Suicide Squad | $25,000 | 2.0x |
| Notable | Alpha Flight, Doom Patrol | $10,000 | 1.5x |
| Minor | Great Lakes Avengers | $2,000 | 1.0x |

## Member Value Calculation

Each member contributes based on individual character value:

```
memberContribution = characterValue × roleWeight × tenureBonus

where:
  tenureBonus = 1.0 + (yearsOnTeam × 0.02), max 1.5
```

## Worked Example

**X-Men (Legendary Team)**

| Member | Character Value | Role | Weight | Contribution |
|--------|-----------------|------|--------|--------------|
| Wolverine | $45,000 | Core | 1.2 | $54,000 |
| Cyclops | $28,000 | Core | 1.2 | $33,600 |
| Storm | $32,000 | Core | 1.2 | $38,400 |
| Jean Grey | $35,000 | Core | 1.2 | $42,000 |
| Beast | $18,000 | Regular | 1.0 | $18,000 |
| Rogue | $22,000 | Regular | 1.0 | $22,000 |
| Gambit | $20,000 | Regular | 1.0 | $20,000 |
| Nightcrawler | $15,000 | Regular | 1.0 | $15,000 |

```
Team Output           = $243,000
× Scarcity (iconic)   = $243,000 × 1.0 = $243,000
× Demand (legendary)  = $243,000 × 4.0 = $972,000
× Significance        = $972,000 × 2.5 = $2,430,000
× Era (Silver)        = $2,430,000 × 2.5 = $6,075,000
× Momentum            = $6,075,000 × 1.1 = $6,682,500
× Franchise (Marvel)  = $6,682,500 × 1.2 = $8,019,000

Team Value            = $8,019,000
Shares Outstanding    = 100
Share Price           = $80,190.00
```

## Event Participation Bonus

Teams receive bonuses for major crossover participation:

| Event Scale | Bonus |
|-------------|-------|
| Universe-Shattering | +25% |
| Major Crossover | +15% |
| Limited Event | +10% |
| Team-Specific | +5% |

## TypeScript Implementation

```typescript
import { priceTeam } from '@/lib/pricing/adapters/teamAdapter';

const result = priceTeam({
  type: 'team',
  subtype: 'hero_team',
  teamId: 'x-men-616',
  name: 'X-Men',
  publisher: 'Marvel',
  memberCount: 15,
  activeMembers: ['Wolverine', 'Cyclops', 'Storm', 'Jean Grey'],
  notableAlumni: ['Professor X', 'Magneto', 'Kitty Pryde'],
  powerRating: 92,
  popularityScore: 95,
  firstAppearanceYear: 1963,
  mediaAppearances: 25,
  franchiseValue: 8000000000,
  eventParticipation: 50,
  headquarters: 'Xavier Mansion',
});

console.log(result.fairMarketValue);  // $8,019,000
console.log(result.sharePrice);       // $80,190.00
```
