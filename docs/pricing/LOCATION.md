# LOCATION Asset Class (Iconic Places)

## Definition

Location assets represent tradeable shares in iconic comic book settings—cities, headquarters, dimensions, and landmarks. Value derives from narrative importance, character associations, and media recognition.

## Subtypes & Shares Outstanding

| Subtype | Shares | Examples |
|---------|--------|----------|
| City | 50 | Gotham City, Metropolis, New York |
| Headquarters | 50 | Xavier Mansion, Baxter Building |
| Dimension | 25 | Negative Zone, Phantom Zone |
| Planet | 25 | Krypton, Asgard, Apokolips |
| Landmark | 50 | Daily Bugle, Stark Tower |
| Secret Base | 50 | Batcave, Fortress of Solitude |

## Base Formula

```
locationOutput = issueAppearances + narrativeImportance + mediaRecognition + culturalWeight

locationValue = locationOutput × significance × era × momentum × characterAssociation

sharePrice = locationValue / 50
```

## Output Components

| Component | Weight | Range | Description |
|-----------|--------|-------|-------------|
| Issue Appearances | 25% | 0-500 | Total comic appearances |
| Narrative Importance | 30% | 0-100 | Role in major storylines |
| Media Recognition | 25% | 0-100 | Film/TV presence |
| Cultural Weight | 20% | 0-100 | Real-world recognition |

## Significance Tier

| Tier | Examples | Multiplier |
|------|----------|------------|
| Legendary | Gotham, Xavier Mansion | 4.0x |
| Major | Asgard, Themyscira | 3.0x |
| Notable | Daily Bugle, Stark Tower | 2.0x |
| Minor | Nelson & Murdock Office | 1.0x |

## Character Association Bonus

Locations gain value from associated characters:

```
associationBonus = Σ(associatedCharacterTier × 0.05)

where:
  A-list = 0.10
  B-list = 0.05
  C-list = 0.02
```

## Event History Multiplier

| Events Hosted | Multiplier |
|---------------|------------|
| 10+ Major Events | 2.5x |
| 5-9 Major Events | 2.0x |
| 2-4 Major Events | 1.5x |
| 1 Major Event | 1.2x |
| None | 1.0x |

## Worked Example

**Gotham City**

```
Issue Appearances       = 500 (capped)
Narrative Importance    = 100 (central to Batman mythos)
Media Recognition       = 95 (films, TV, games)
Cultural Weight         = 98 (globally recognized)

Location Output         = 500 + 100 + 95 + 98 = 793

× Significance (legend) = 793 × 4.0 = 3,172
× Era (Golden)          = 3,172 × 4.0 = 12,688
× Momentum              = 12,688 × 1.1 = 13,957
× Character Bonus       = 13,957 × 1.25 = 17,446
× Event History (10+)   = 17,446 × 2.5 = 43,615

Location Value          = $43,615
Shares Outstanding      = 50
Share Price             = $872.30
```

## Associated Characters Table

| Location | Primary Characters | Secondary Characters |
|----------|-------------------|---------------------|
| Gotham City | Batman, Batgirl, Robin | Joker, Catwoman, GCPD |
| Metropolis | Superman, Supergirl | Lex Luthor, Daily Planet |
| Xavier Mansion | X-Men (all) | Magneto, Moira MacTaggert |
| Asgard | Thor, Odin, Loki | Warriors Three, Hela |
| Wakanda | Black Panther, Shuri | Dora Milaje, Killmonger |

## TypeScript Implementation

```typescript
import { priceLocation } from '@/lib/pricing/adapters/locationAdapter';

const result = priceLocation({
  type: 'location',
  subtype: 'city',
  locationId: 'gotham-city',
  name: 'Gotham City',
  publisher: 'DC',
  significance: 'legendary',
  firstAppearanceYear: 1940,
  mediaAppearances: 50,
  associatedCharacters: ['Batman', 'Robin', 'Batgirl', 'Joker', 'Catwoman'],
  associatedTeams: ['Bat-Family', 'Birds of Prey'],
  eventCount: 15,
  populationSize: 'massive',
});

console.log(result.fairMarketValue);  // $43,615
console.log(result.sharePrice);       // $872.30
```
