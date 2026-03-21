# CHARACTER Asset Class (Superheroes, Villains, Sidekicks)

## Definition

Character assets represent tradeable shares in iconic comic book characters. Value derives from narrative presence, media exposure, and cultural significance.

## Subtypes & Shares Outstanding

| Subtype | Description | Shares |
|---------|-------------|--------|
| Superhero | Major heroes (Spider-Man, Batman) | 100 |
| Supervillain | Major villains (Joker, Thanos) | 50 |
| Antihero | Morally gray (Punisher, Deadpool) | 75 |
| Sidekick | Supporting heroes (Robin, Bucky) | 25 |
| Cosmic Entity | Galactus, Living Tribunal | 10 |

## Base Formula

```
narrativeOutput = panelPresence + storylineWeight + crossoverFactor + mediaFactor + merchProxy

characterValue = narrativeOutput × scarcity × demand × significance × era × momentum × franchise

sharePrice = characterValue / sharesOutstanding
```

## Narrative Output Components

| Component | Description | Weight | Range |
|-----------|-------------|--------|-------|
| `panelPresence` | Monthly comic appearances | 25% | 0-500 |
| `storylineWeight` | Event/storyline prominence | 20% | 0-300 |
| `crossoverFactor` | Multi-title appearances | 15% | 0-200 |
| `mediaFactor` | Movies, TV, games | 25% | 0-500 |
| `merchProxy` | Merchandise revenue proxy | 15% | 0-400 |

## Character Tier Multipliers

| Tier | Examples | Base Value | Demand Multiplier |
|------|----------|------------|-------------------|
| A-List | Spider-Man, Batman, Superman | $5,000 | 3.5x |
| B-List | Daredevil, Green Arrow, Flash | $2,000 | 2.5x |
| C-List | Moon Knight, Blue Beetle | $800 | 1.8x |
| Villain | Joker, Magneto, Thanos | $3,000 | 3.0x |
| Sidekick | Robin, Bucky, Kid Flash | $500 | 1.4x |
| Cosmic | Galactus, Eternity | $10,000 | 4.0x |

## Media Presence Bonus

| Media Type | Active | Upcoming | Historical |
|------------|--------|----------|------------|
| MCU/DCEU Movie | +50% | +25% | +10% |
| Streaming Series | +35% | +15% | +5% |
| Video Game (Major) | +20% | +10% | +3% |
| Animation | +15% | +8% | +2% |

## Power Level Score (0-100)

| Score Range | Category | Examples |
|-------------|----------|----------|
| 90-100 | Cosmic/Omega | Living Tribunal, Beyonder |
| 80-89 | Universal | Thanos (w/ Gauntlet), Phoenix |
| 70-79 | Planetary | Superman, Thor, Hulk |
| 60-69 | City-Level | Spider-Man, Wonder Woman |
| 50-59 | Street-Level | Daredevil, Punisher |
| 40-49 | Peak Human | Batman, Captain America |
| <40 | Below Peak | Most civilians |

## Era Factor (First Appearance)

| Era | Multiplier | Examples |
|-----|------------|----------|
| Golden Age | 4.0x | Superman, Batman, Captain America |
| Silver Age | 2.5x | Spider-Man, Fantastic Four, X-Men |
| Bronze Age | 1.8x | Wolverine, Punisher |
| Copper Age | 1.3x | Venom, Cable |
| Modern | 1.0x | Miles Morales, Kamala Khan |

## Worked Example

**Spider-Man (A-List Hero)**

```
Panel Presence      = 450 (appears monthly in 3+ titles)
Storyline Weight    = 280 (major event participant)
Crossover Factor    = 180 (Avengers, solo, team-ups)
Media Factor        = 500 (MCU, Sony, games, animation)
Merch Proxy         = 400 (top-5 merchandise seller)

Narrative Output    = 450 + 280 + 180 + 500 + 400 = 1,810

× Scarcity (unique)     = 1,810 × 1.0 = 1,810
× Demand (A-list)       = 1,810 × 3.5 = 6,335
× Significance          = 6,335 × 3.0 = 19,005
× Era (Silver)          = 19,005 × 2.5 = 47,512.50
× Momentum              = 47,512.50 × 1.1 = 52,263.75
× Franchise (Marvel)    = 52,263.75 × 1.2 = 62,716.50

Character Value     = $62,716.50
Shares Outstanding  = 100
Share Price         = $627.17
```

## Dividend Yield (Narrative)

Characters pay monthly dividends based on narrative activity:

```
monthlyDividend = narrativeOutputThisMonth × 0.01
annualYield = (monthlyDividend × 12) / sharePrice
```

## TypeScript Implementation

```typescript
import { priceCharacter } from '@/lib/pricing/adapters/characterAdapter';

const result = priceCharacter({
  type: 'character',
  subtype: 'superhero',
  characterId: 'spider-man-616',
  name: 'Spider-Man',
  realName: 'Peter Parker',
  publisher: 'Marvel',
  tier: 'a_list',
  powerLevel: 65,
  intelligence: 85,
  popularity: 98,
  firstAppearanceYear: 1962,
  firstAppearanceIssue: 'Amazing Fantasy #15',
  mediaPresence: { movies: 9, tvShows: 5, games: 20, upcomingProjects: 3 },
  franchises: ['Spider-Verse', 'Avengers'],
  teams: ['Avengers', 'Fantastic Four'],
  archetypes: ['hero', 'everyman', 'scientist'],
  isAlive: true,
  deathCount: 2,
});

console.log(result.fairMarketValue);  // $62,716.50
console.log(result.sharePrice);       // $627.17
```
