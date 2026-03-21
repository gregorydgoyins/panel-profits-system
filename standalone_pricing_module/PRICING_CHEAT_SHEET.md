# PANEL PROFITS - COMPLETE PRICING CHEAT SHEET

## PRICE CONSTRAINTS
- **Minimum Price:** $50
- **Maximum Price:** $6,000

---

## GRADING COMPANY MODIFIERS

| Grader | Multiplier | Notes |
|--------|------------|-------|
| **CGC** | 1.00x | Industry standard (baseline) |
| **CBCS** | 0.90x | 90% of CGC value |
| **PGX** | 0.75x | 75% of CGC value |

---

## LABEL TYPE MODIFIERS

| Label Type | Color | Multiplier | Notes |
|------------|-------|------------|-------|
| Universal | Blue | 1.00x | Standard graded comic |
| **Signature Series** | Yellow | **1.30x** | +30% for authenticated signatures |
| Restored | Purple | 0.60x | -40% for restoration |
| Qualified | Green | 0.85x | -15% for noted defects |

---

## GRADE PRICE MULTIPLIERS

| Grade | Multiplier | | Grade | Multiplier |
|-------|------------|---|-------|------------|
| 10.0 | 20.0x | | 6.0 | 1.5x |
| 9.9 | 17.0x | | 5.5 | 1.3x |
| 9.8 | 15.0x | | 5.0 | 1.2x |
| 9.6 | 10.0x | | 4.5 | 1.1x |
| 9.4 | 7.0x | | 4.0 | 1.0x (base) |
| 9.2 | 5.0x | | 3.5 | 0.9x |
| 9.0 | 4.0x | | 3.0 | 0.8x |
| 8.5 | 3.0x | | 2.5 | 0.7x |
| 8.0 | 2.5x | | 2.0 | 0.6x |
| 7.5 | 2.2x | | 1.5 | 0.5x |
| 7.0 | 2.0x | | 1.0 | 0.4x |
| 6.5 | 1.7x | | 0.5 | 0.3x |

---

## ERA CONFIGURATIONS

| Era | Years | Base Market Value | Total Supply | Confidence | Survival Rate |
|-----|-------|-------------------|--------------|------------|---------------|
| **Golden** | 1938-1955 | $1.05B | 3,000 | 10-25% | 5-15% |
| **Silver** | 1956-1970 | $800M | 8,000 | 25-50% | 10-25% |
| **Bronze** | 1971-1985 | $750M | 15,000 | 50-75% | 25-40% |
| **Copper** | 1986-1999 | $400M | 18,000 | 75-90% | 40-55% |
| **Modern** | 2000-2025 | $300M | 20,000 | 95-99% | 60-80% |

### Manga Eras

| Era | Years | Base Market Value | Total Supply |
|-----|-------|-------------------|--------------|
| Tezuka | 1945-1970 | $850M | 10,000 |
| Shonen | 1970-1999 | $500M | 12,000 |
| Digital | 2000-2025 | $250M | 18,000 |

---

## FRANCHISE TIER WEIGHTS

| Tier | Weight | Description | Examples |
|------|--------|-------------|----------|
| **1** | **+35%** | Top-tier iconic characters | Superman, Batman, Spider-Man, Wonder Woman |
| 2 | +15% | Popular characters with media adaptations | Miles Morales, Aquaman, Flash, Wolverine |
| 3 | -10% | Supporting characters and legacy heroes | Robin, Bucky, Kid Flash, War Machine |
| 4 | -25% | Minor characters, henchmen | One-shot characters, minor villains |

### Creator Tiers

| Tier | Weight | Description | Examples |
|------|--------|-------------|----------|
| **1** | **+40%** | Legendary creators | Stan Lee, Jack Kirby, Bob Kane, Bill Finger |
| 2 | +22% | Highly influential modern masters | Chris Claremont, Frank Miller, Todd McFarlane |
| 3 | +10% | Established professionals | Adam Hughes, Alex Ross, Fiona Staples |
| 4 | -20% | Emerging/lesser-known creators | New artists, indie creators |

---

## FLOAT MECHANICS

### Master Formula
```
floatEstimate = printRun × survivalRate × (1 + (1 - confidenceLevel))
```

### Example: Amazing Fantasy #15 (1962)
- Print Run: 250,000
- Survival Rate: 8%
- Confidence: 0.20 (Silver Age)
- **Float = 250,000 × 0.08 × (1 + 0.80) = 36,000 copies**

### Example: Batman #608 (2002)
- Print Run: 100,000
- Survival Rate: 70%
- Confidence: 0.95 (Modern)
- **Float = 100,000 × 0.70 × (1 + 0.05) = 73,500 copies**

---

## PPIX 100 SCORING FORMULAS

### Total Comic Score (TCS)
```
TCS = (S × 0.30) + (CI × 0.25) + (II × 0.20) + (FP × 0.15) + (SI × 0.10)
```
- **S:** Scarcity (CGC census, print run)
- **CI:** Cultural Impact
- **II:** Industry Innovation
- **FP:** Financial Performance
- **SI:** Secondary Influencers

### Character Score (CS)
```
CS = (CR × 0.4) + (NI × 0.3) + (MAI × 0.3)
```
- **CR:** Cultural Relevance
- **NI:** Narrative Importance
- **MAI:** Media Adaptation Impact

### Creator Bond Score (CRE)
```
CRE = (L × 0.4) + (O × 0.3) + (P × 0.3)
```
- **L:** Legacy
- **O:** Output
- **P:** Popularity

### Variant Modifier (VM)
```
VM = (ArtistPopularity × 0.3) + (PrintRatioScarcity × 0.5) + (MediaBoost × 0.2)
```

---

## COMPLETE TICKER SYMBOL LEGEND

### Comic Book Assets
| Type | Format | Example |
|------|--------|---------|
| Character Stock | `TICKER` | BATM, SPDR, SUPR |
| Character (Period) | `TICKER.PERIOD` | BATM.89, SPDR.NWH |
| Hierarchical | `SERIES.YY.CATEGORY.INDEX` | DC.39.HER.1 |
| Key Issue | `TITLE.#ISSUE` | ASM.#129 |
| Graded Comic | `TITLE.#ISSUE.GRADER.GRADE` | ASM.#1.CGC.9.8 |
| Signature Series | `TITLE.#ISSUE.GRADER.GRADE.SS` | ASM.#1.CGC.9.8.SS |
| Restored | `TITLE.#ISSUE.GRADER.GRADE.R` | XMEN.#1.CGC.9.6.R |
| Qualified | `TITLE.#ISSUE.GRADER.GRADE.Q` | FF.#52.CGC.9.4.Q |

### Options & Derivatives
| Type | Format | Example |
|------|--------|---------|
| Call Option | `BASE.MMM.YYYY.STRIKE.C` | BATM.MAR.2025.100.C |
| Put Option | `BASE.MMM.YYYY.STRIKE.P` | SPDR.JUN.2025.150.P |
| LEAP (>1yr) | `BASE.MMM.YYYY.STRIKE.C.LEAP` | BATM.JAN.2027.200.C.LEAP |
| Future | `BASE.MMM.YYYY.FUT` | MRV.DEC.2025.FUT |
| Warrant | `BASE.WRNT.YYYY` | BATM.WRNT.2026 |

### Bonds
| Type | Format | Example |
|------|--------|---------|
| Corporate Bond | `BASE.MMM.YYYY.COUPON` | MRV.DEC.2030.5.0 |
| Creator Bond | `CREATOR.BND.YYYY.COUPON` | TMFR.BND.2029.4.2 |
| Publisher Bond | `PUB.BND.YYYY.COUPON` | MRV.BND.2027.3.0 |
| Specialty Bond | `THEME.SPB.YYYY.COUPON` | GOLD.SPB.2030.5.2 |
| Convertible Bond | `BASE.CONV.YYYY.COUPON` | BATM.CONV.2028.4.5 |

### ETFs & Funds
| Type | Format | Example |
|------|--------|---------|
| Publisher ETF | `PUB.ETF` | MRV.ETF, DC.ETF |
| Era ETF | `ERA.ETF` | GOLD.ETF, SLVR.ETF |
| Theme ETF | `THEME` | MCU, DCEU, EVIL |
| Index ETF | `INDEX.ETF` | CMTI, PPIX |
| Sector ETF | `SECTOR.ETF` | VIL.ETF, HER.ETF |

### Digital/Alternative Assets
| Type | Format | Example |
|------|--------|---------|
| NFT-Backed | `BASE.NFT` | BATM.NFT, ASM1.NFT |
| Tokenized Share | `BASE.TOK` | SUPR.TOK |
| Fractional | `BASE.FRAC` | AC1.FRAC |

### Indices
| Type | Format | Example |
|------|--------|---------|
| Market Index | `INDEX_NAME` | PPIX100, CMI |
| Era Index | `ERA.IDX` | GOLD.IDX, BRNZ.IDX |
| Sector Index | `SECTOR.IDX` | HER.IDX, VIL.IDX |

---

## ASSET CATEGORY CODES

### Core Comic Assets
| Code | Description |
|------|-------------|
| HER | Heroes/Superheroes |
| VIL | Villains/Supervillains |
| SID | Sidekicks |
| HEN | Henchmen |
| GAD | Gadgets/Technology |
| LOC | Locations/Places |
| KEY | Key Comic Issues |
| CRT | Creators (Artists/Writers) |
| TEM | Teams |
| PUB | Publishers |

### Financial Instruments
| Code | Description |
|------|-------------|
| ETF | Exchange-Traded Funds |
| OPT | Options (Calls/Puts) |
| BND | Bonds |
| LEAP | Long-Term Equity Anticipation Securities |
| DRV | Derivatives (General) |
| FUT | Futures Contracts |
| WRNT | Warrants |
| SPAC | Special Purpose Acquisition Companies |
| PREF | Preferred Stock |
| CONV | Convertible Bonds |

### Digital/Alternative
| Code | Description |
|------|-------------|
| NFT | NFT-Backed Comic Assets |
| TOK | Tokenized Comic Shares |
| FRAC | Fractional Ownership |

### Index Products
| Code | Description |
|------|-------------|
| IDX | Market Indices |
| SECT | Sector/Themed Indices |

---

## QUICK PRICE CALCULATION EXAMPLE

**Input:** Amazing Spider-Man #129 (1974), CGC 9.8, Signature Series, Tier 1 character

1. **Base Price:** $500 (from PriceCharting/GoCollect)
2. **Grade Multiplier:** 15.0x (9.8 grade)
3. **Grader Multiplier:** 1.0x (CGC)
4. **Label Multiplier:** 1.3x (Signature Series)
5. **Franchise Weight:** 1.35x (Tier 1)
6. **Era:** Bronze (1974)

**Calculation:**
```
Price = $500 × 15.0 × 1.0 × 1.3 × 1.35 = $13,162.50
```

**Constrained:** $6,000.00 (max ceiling)

---

## BOND CREDIT RATINGS & SPREADS

| Rating | Spread | | Rating | Spread |
|--------|--------|---|--------|--------|
| AAA | 0.50% | | BBB | 3.50% |
| AA+ | 0.80% | | BBB- | 4.50% |
| AA | 1.00% | | BB+ | 6.00% |
| AA- | 1.20% | | BB | 8.00% |
| A+ | 1.50% | | B | 12.00% |
| A | 1.80% | | CCC | 18.00% |
| A- | 2.20% | | D | 50.00% |
| BBB+ | 2.80% | | | |

---

*Generated from Panel Profits October 9-10, 2025 Version*
*For Linode Backend Integration*
