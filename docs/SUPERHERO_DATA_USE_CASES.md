# Panel Profits Superhero Data - Use Cases

## Data Summary

| Table | Records | Description |
|-------|---------|-------------|
| **characters** | 14,322 | Heroes & villains with power stats, tiers, valuations |
| **creators** | 124 | Legendary comic creators with career data |
| **teams** | 200 | Superhero teams and organizations |
| **powers** | 167 | Unique superpowers with rarity scores |
| **character_powers** | 4,622 | Character-to-power mappings |
| **character_relationships** | 2,696 | Hero alliances with co-appearance counts |
| **character_appearances** | 34,288 | Character appearances in specific comics |
| **locations** | 672 | Bases, cities, dimensions, cosmic locations |
| **derivative_assets** | 292 | Tradeable assets (stocks, ETFs, bonds) |

---

## 1. POWER-BASED TRADING

### Power Rarity Derivatives
```sql
-- Find rarest powers for premium derivative pricing
SELECT name, category, rarity_score, hero_count 
FROM powers 
WHERE rarity_score > 0.95 
ORDER BY rarity_score DESC;
```

**Use Cases:**
- **Power ETFs**: Bundle heroes by power category (Psychic ETF, Energy ETF)
- **Rarity Premiums**: Rare powers (Omniscience, Reality Warping) command higher prices
- **Power Synergy Trading**: Heroes with complementary powers trade at premiums

### Power Category Distribution
| Category | Count | Avg Rarity |
|----------|-------|------------|
| Physical | 5 | 0.68 (common) |
| Movement | 5 | 0.82 |
| Regeneration | 3 | 0.86 |
| Psychic | 6 | 0.94 |
| Magical | 4 | 0.96 |
| Elemental | 7 | 0.98 (rare) |

---

## 2. RELATIONSHIP-BASED TRADING

### Alliance Strength Tiers
| Type | Count | Avg Co-appearances |
|------|-------|-------------------|
| close_ally | 13 | 329 appearances |
| ally | 87 | 161 appearances |
| associate | 175 | 71 appearances |
| acquaintance | 2,421 | 14 appearances |

**Use Cases:**
- **Team Correlation**: When Iron Man rises, Captain America follows (446 co-appearances)
- **Contagion Events**: Character scandals spread through relationship networks
- **Alliance ETFs**: Bundle tightly-connected heroes (Fantastic Four, X-Men core)
- **Rivalry Spreads**: Trade the gap between enemies (Spider-Man vs Green Goblin)

### Top Alliances (Market Movers)
```sql
SELECT c1.name, c2.name, cr.co_appearances, cr.relationship_type
FROM character_relationships cr
JOIN characters c1 ON cr.character_id = c1.id
JOIN characters c2 ON cr.related_character_id = c2.id
ORDER BY cr.co_appearances DESC LIMIT 10;
```

---

## 3. APPEARANCE-BASED TRADING

### Most Active Characters (34k+ appearances tracked)
| Character | Comic Appearances |
|-----------|------------------|
| Captain Marvel | 1,879 |
| Iron Man | 1,150 |
| Human Torch | 1,011 |
| Hulk | 872 |
| Invisible Woman | 763 |
| Ant-Man | 669 |
| Scarlet Witch | 643 |
| Beast | 641 |

**Use Cases:**
- **Appearance Velocity**: Price momentum based on publication frequency
- **Crossover Events**: When Character A appears in Character B's comic, both rise
- **Series Analysis**: Which comics drive the most character value
- **Hibernation Detection**: Characters with declining appearances = bearish signal

---

## 4. LOCATION-BASED TRADING

### Location Types
| Type | Count | Examples |
|------|-------|----------|
| base | 387 | Avengers Tower, Batcave, X-Mansion |
| birthplace | 202 | Krypton, Wakanda, Atlantis |
| city | 55 | Gotham, Metropolis, New York |
| nation | 14 | Wakanda, Latveria, Genosha |
| dimension | 7 | Asgard, Dark Dimension |
| cosmic | 7 | Knowhere, Xandar |

**Use Cases:**
- **Location ETFs**: "Gotham ETF" bundles Batman, Robin, Batgirl, etc.
- **Geopolitical Events**: Wakanda storylines boost Black Panther family
- **Multiverse Trading**: Dimension-hopping events create arbitrage
- **Destruction Events**: When Gotham is "destroyed" in comics, related assets tank

---

## 5. CREATOR-BASED TRADING

### Legendary Creators (124 profiles)
- **Stan Lee**: 5,000+ issues, created Spider-Man, X-Men, Avengers
- **Jack Kirby**: 4,500+ issues, created Captain America, New Gods
- **Jim Lee**: 800+ issues, X-Men, Batman artist
- **Frank Miller**: Daredevil, Dark Knight Returns
- **Alan Moore**: Watchmen, V for Vendetta

**Use Cases:**
- **Creator Stocks**: Trade on creator popularity and legacy
- **Estate Events**: Creator death/anniversary = price spikes
- **Attribution Value**: Characters created by Stan Lee trade at premium
- **Revival Speculation**: When creator's work is adapted to film

---

## 6. DERIVATIVE ASSET STRATEGIES

### Current Derivative Mix (292 assets)
| Type | Count | Description |
|------|-------|-------------|
| character_stock | 100 | Direct character exposure |
| creator_stock | 58 | Creator legacy value |
| team_etf | 50 | Team-based bundles |
| option | 25 | Leveraged character bets |
| etf | 12 | Broad market exposure |
| bond | 12 | Stable value instruments |
| weapon | 9 | Iconic item derivatives |
| team | 8 | Team organization stocks |
| location | 7 | Location-based assets |
| sidekick | 6 | Support character derivatives |
| gadget | 5 | Tech/gadget derivatives |

---

## 7. QUERY RECIPES

### Find Heroes by Power Combination
```sql
SELECT c.name, c.publisher, array_agg(p.name) as powers
FROM characters c
JOIN character_powers cp ON c.id = cp.character_id
JOIN powers p ON cp.power_id = p.id
WHERE p.name IN ('Super Strength', 'Flight', 'Durability')
GROUP BY c.id, c.name, c.publisher
HAVING COUNT(DISTINCT p.name) >= 2;
```

### Network Analysis: Who Connects Teams
```sql
SELECT c.name, COUNT(cr.id) as connections
FROM characters c
JOIN character_relationships cr ON c.id = cr.character_id
GROUP BY c.id, c.name
ORDER BY connections DESC LIMIT 20;
```

### Undervalued Characters (High appearances, low score)
```sql
SELECT c.name, c.ability_score, ca.appearances
FROM characters c
JOIN (
  SELECT character_id, COUNT(*) as appearances 
  FROM character_appearances 
  GROUP BY character_id
) ca ON c.id = ca.character_id
WHERE ca.appearances > 500 AND c.ability_score < 200
ORDER BY ca.appearances DESC;
```

---

## 8. FUTURE ENHANCEMENTS

1. **Real-time Power Rankings**: Weight powers by current media momentum
2. **Relationship Decay**: Old alliances fade, new ones form
3. **Event Impact Scoring**: MCU releases boost related characters
4. **Cross-Publisher Arbitrage**: Compare DC vs Marvel equivalents
5. **AI Sentiment Analysis**: News mentions affect character prices
