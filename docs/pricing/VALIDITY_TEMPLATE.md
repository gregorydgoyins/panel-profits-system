# Canonical Validity Audit Template

## Purpose

This template ensures every asset class in Panel Profits answers the same structural questions about pricing validity. Complete this audit before any asset class is considered production-ready.

**Reference Implementation:** Corporate Debt (`shared/pricing/debtInstrumentEngine.ts`)

---

## The 7-Question Validity Gate

For each asset class, answer these questions in order:

### 1. Is the DB Value OBSERVED, MODELED, or DECLARED?

| Classification | Definition | Example |
|----------------|------------|---------|
| **OBSERVED** | Transaction price from actual market activity | Equity: CGC slabbed sales prices |
| **MODELED** | Computed from formulas using synthetic inputs | Debt: DCF with synthetic yield curve |
| **DECLARED** | Administratively set value (face value, NAV) | Treasury: Par value = $1000 |

**Your Answer:**
- [ ] OBSERVED — cite the data source
- [ ] MODELED — cite the formula
- [ ] DECLARED — cite the authority

**If OBSERVED:** The DB value is ground truth. You may only derive from it.
**If MODELED:** Document all synthetic inputs explicitly.
**If DECLARED:** Document who/what declares it and under what conditions it changes.

---

### 2. Is There a Synthetic "Base Value" Hiding Underneath?

Look for variables named like:
- `basePrice`, `baseValue`, `fmvRaw`, `rawPrice`
- `riskFreeRate`, `intrinsicValue`, `parValue`

For each one, determine:
- Is it **market-derived** (from observed transactions)?
- Is it **implied** (reverse-engineered from something else)?
- Is it **fictional** (made up for modeling purposes)?

**Required Action:**
If the variable is implied or fictional, rename it to clarify:
- `rawBasePrice` → `impliedRawFromSlab` (if derived from graded sales)
- `riskFreeRate` → `syntheticBaselineRate` (if not from actual treasury data)
- `baseValue` → `modeledBaseValue` (if computed, not observed)

---

### 3. Where Is Scarcity/Risk Already Encoded?

Scarcity can enter through:
- **Time** (age, survivorship, era)
- **Regulation** (licensing, custody, grading)
- **Market structure** (liquidity, minimum lots)
- **Narrative** (prestige, reputation, rarity)

Risk can enter through:
- **Credit** (default probability)
- **Liquidity** (trading costs)
- **Duration** (time value)
- **Confidence** (data quality)

**Document:** For each factor, identify WHERE in the code it is applied.

**Rule:** If a factor appears in an observed price, do NOT apply it again downstream.

---

### 4. Are Any Two Modifiers Describing the Same Thing?

Classic invalid patterns:
- Adding "risk" to yields that already price risk
- Adding "rarity" to auction prices that reflect rarity
- Adding "era scarcity" to prices from era-specific sales
- Adding "liquidity penalty" twice (once in spread, once in price)

**Test:** If you removed one modifier, would the other still exist for the same reason?

**Rule:** If two modifiers answer the same real-world question, one must die.

---

### 5. Can You Recover Ground Truth by Removing All Modifiers?

For OBSERVED assets:
```
observed_price = base × modifier_1 × modifier_2 × ...
Therefore:
base = observed_price / (modifier_1 × modifier_2 × ...)
```

For MODELED assets:
```
modeled_price = synthetic_base × spread_1 + spread_2 + ...
The "ground truth" is the synthetic base itself.
```

**Invariant Check:**
- Apply all modifiers to the base
- You should recover the original observed/modeled price exactly
- If not, there is a validity error

---

### 6. Are Any Variables Lying by Name?

Check every variable name. Does it claim to be something it isn't?

| Lying Name | Truth | Correct Name |
|------------|-------|--------------|
| `riskFreeRate` | Synthetic 4% baseline | `syntheticBaselineRate` |
| `rawPrice` | Implied from graded sales | `impliedRawFromSlab` |
| `intrinsicValue` | Model output | `modeledValue` |
| `marketPrice` | Never observed | `computedPrice` |

**Rule:** Names are your first line of defense against invalid math.

---

### 7. Is PATH A or PATH B Explicitly Declared?

| Path | Description | Constraints |
|------|-------------|-------------|
| **PATH A** | Market-Faithful Mode | Accept observed/modeled prices as terminal facts. No further decomposition. |
| **PATH B** | Decomposed Economic Model | Treat prices as calibration points. Solve for true economic base. Allow layer separation. |

**Declaration Template:**

```typescript
/**
 * VALIDITY DECLARATION — PATH [A/B]
 * 
 * This module operates in PATH [A/B] with [OBSERVED/MODELED/DECLARED] values.
 * 
 * Key validity properties:
 * 1. DB Value: [description]
 * 2. Base Value: [description]
 * 3. Scarcity: [where encoded]
 * 4. Double-counting: [how prevented]
 * 5. Path: [A/B with justification]
 */
```

---

## Completed Audit Checklist

Before marking an asset class as valid:

- [ ] Question 1: Classification documented (OBSERVED/MODELED/DECLARED)
- [ ] Question 2: All synthetic bases renamed for clarity
- [ ] Question 3: Scarcity/risk encoding mapped (no double-counting)
- [ ] Question 4: No duplicate modifiers found
- [ ] Question 5: Ground truth recovery tested
- [ ] Question 6: All variable names are truthful
- [ ] Question 7: PATH A/B explicitly declared in code
- [ ] Header comment added with validity declaration
- [ ] replit.md updated with asset class validity summary
- [ ] Acceptance tests verify invariants hold

---

## Asset Classes Pending Audit

| Asset Class | Status | Notes |
|-------------|--------|-------|
| Equity (Comics) | ✅ VALID | PATH A, OBSERVED, impliedRawFromSlab |
| Corporate Debt | ✅ VALID | PATH A, MODELED, syntheticBaselineRate |
| Treasury (Sovereign) | ✅ VALID | PATH A, DECLARED, getDeclaredBenchmarkYield |
| Commodities | ✅ VALID | PATH A, BLENDED, signalDerivedMedian |
| Derivatives (Options) | ✅ VALID | PATH A, BLENDED (SYNTHETIC), historicalVolatilityProxy |
| Derivatives (Futures) | ✅ VALID | PATH A, BLENDED (SYNTHETIC), declaredVolatilityFactors |
| Municipal Debt | ⏳ PENDING | |
| WAV-Backed Bonds | ⏳ PENDING | Uses syntheticYieldFloor |
| Character Exposures | ⏳ PENDING | |
| Creator Exposures | ⏳ PENDING | |
| Franchise Exposures | ⏳ PENDING | |
| ... | | |

---

## Example: Corporate Debt Audit Summary

**Classification:** MODELED

**Synthetic Bases:**
- `SYNTHETIC_BASELINE_RATE` (4%) - declared constant, approximates long-end of yield curve
- `SYNTHETIC_YIELD_FLOOR` (2%) - declared constant, floor for WAV-backed bonds

**Scarcity/Risk Encoding:**
- Credit risk: In `creditSpread.total` (once)
- Liquidity: In `creditSpread.liquidityPenalty` (once)
- Duration: In yield curve interpolation (once)

**Double-Counting Prevention:**
- Liquidity is encoded exactly once per asset subclass
- Corporate debt: in creditSpread.total
- WAV bonds: in requiredYield calculation

**Ground Truth Recovery:**
- For modeled assets, the formula is the ground truth
- `price = PV(coupons @ effectiveYield) + PV(principal @ effectiveYield)`
- Where `effectiveYield = SYNTHETIC_BASELINE_RATE + creditSpread`
- Credit spread is encoded ONCE in the discount rate (not deducted again)

**Variable Truthfulness:**
- ~~`RISK_FREE_RATE`~~ → `SYNTHETIC_BASELINE_RATE` ✓ (debtInstrumentEngine.ts)
- ~~`RISK_FREE_RATE`~~ → `SYNTHETIC_DISCOUNT_RATE` ✓ (optionsFuturesEngine.ts, exposureGreeks.ts)
- ~~`BASE_RISK_FREE_YIELD`~~ → `SYNTHETIC_YIELD_FLOOR` ✓ (bondPricing.ts)
- ~~`calculateBondPrice()`~~ → `computeModeledBondPrice()` ✓
- ~~`creditSpreadDeduction`~~ → REMOVED (was double-counting) ✓

**Path Declaration:** PATH A (Market-Faithful Mode)
- Prices are internally coherent but not market-observable
- No further economic decomposition is permitted without switching to PATH B

---

## Example: Treasury (Sovereign Debt) Audit Summary

**Classification:** DECLARED

**Synthetic Bases:**
- `CANONICAL_YIELD_CURVE` - governance-set yield curve (1.2% to 3.1% by tenor)
- `parValue` - $1000 declared face value

**Risk Encoding:**
- Risk is ZERO by decree (Treasuries CANNOT default - hardcoded prohibition)
- No credit risk, no political trust modeling, no default probability
- Functions like `attemptDefault()` throw `TreasuryIntegrityViolation`

**Key Question Answered: "Is 'risk' political trust or default probability?"**
- Answer: NEITHER. Risk is prohibited by design. This is a game economy anchor, not a real-world treasury simulation.

**Key Question Answered: "Is yield observed or policy-anchored?"**
- Answer: POLICY-ANCHORED. Yields are declared by GOVERNANCE, not observed from markets.

**Key Question Answered: "Where does confidence decay live?"**
- Answer: NOWHERE. Treasury yields are deterministic. Only GOVERNANCE can change the curve via `updateYieldCurve()`.

**Variable Truthfulness Fixes:**
- ~~`getRiskFreeRate()`~~ → `getDeclaredBenchmarkYield()` ✓
- Deprecated alias kept for backwards compatibility
- All downstream callers now use the truthful function

**Path Declaration:** PATH A (DECLARED Mode)
- Treasuries are the anchor asset for the game economy
- Yields are governance policy, not market observation
- No decomposition or simulation permitted

**Audit Date:** 2026-02-02

---

## Example: Commodities Audit Summary

**Classification:** BLENDED (Signals OBSERVED, Price MODELED, Categories DECLARED)

**Nature of Asset:**
- NOT traditional physical commodities (no grain, oil, metals)
- ABSTRACT PRESSURE INDICES representing market psychology
- Categories: ATTENTION, MYTHICITY, SCARCITY_PRESSURE, CREATOR_GRAVITY

**Synthetic Bases:**
- `signalDerivedMedian` — aggregated from platform signals via winsorized median
- NOT a synthetic rate or declared constant — derived from observed platform metrics

**Physical vs Financial:**
- PURELY FINANCIAL — abstract pressure indices
- No inventory, no delivery, no storage costs
- No convenience yield, no spoilage

**Scarcity Encoding:**
- NOT double-counted — SCARCITY_PRESSURE is itself a commodity category
- Scarcity is traded as the asset, not applied to another asset

**Time Encoding:**
- Signal freshness only (MAX_SIGNAL_AGE_DAYS = 30)
- No storage costs, no time value of money in price

**Futures Curve:**
- NONE — spot-only instruments
- No contango, no backwardation, no roll yield

**Pricing Formula:**
```
signalDerivedMedian = median(winsorize(signal_values, 10%, 90%))
finalPrice = signalDerivedMedian × DAMPING_FACTORS[varianceRegime]
```

**Variable Truthfulness Fixes:**
- ~~`rawPrice`~~ → `signalDerivedMedian` ✓

**Path Declaration:** PATH A (BLENDED Mode)
- Signals are observed from platform metrics
- Price is modeled via aggregation formula
- Categories are governance-declared

**Audit Date:** 2026-02-02

---

## Example: Derivatives Audit Summary

**Classification:** BLENDED (SYNTHETIC SIMULATION)

**Critical Context:**
This is a SYNTHETIC SIMULATION without a real options market. There is no
observable implied volatility (IV) because no real option trades occur.

**Volatility Separation (Synthetic Mode):**
| Volatility | Type | Source | Purpose | File |
|------------|------|--------|---------|------|
| `historicalVolatilityProxy` | RV | Annualized historical | Option pricing | optionsService.ts |
| `realVolatility` | RV | Log returns (90 days) | Greeks/Risk | exposureGreeks.ts |
| `VOLATILITY_FACTORS` | Declared | Governance constants | Futures margin | futuresService.ts |

**Key Validity Properties:**
1. **NO IMPLIED VOLATILITY (IV)** — No real options market exists to observe IV
2. **RV for Both** — Using RV for pricing and Greeks is VALID in synthetic simulation
3. **No Blending** — IV and RV are never averaged, blended, or smoothed

**One-Way Invariants:**
- Changing RV DOES change option price (by design — no IV exists)
- Greeks depend ONLY on realVolatility from log returns
- Greeks do NOT affect option pricing
- Contract terms are immutable once created

**Variable Truthfulness Fixes:**
- ~~`Underlying.volatility`~~ → `Underlying.historicalVolatilityProxy` ✓
- `exposureGreeks.realVolatility` — already correctly named ✓
- `SYNTHETIC_DISCOUNT_RATE` — already correctly named ✓

**Structural Isolation (VERIFIED):**
- Options do NOT affect WAV, AVE, TAW
- Futures do NOT affect WAV, AVE, TAW
- Neither can be indexed, wrapped, or collateralized
- Margin system is standalone (shared between options/futures)

**Path Declaration:** PATH A (BLENDED, SYNTHETIC SIMULATION)

**Audit Date:** 2026-02-02

---

## Synthetic Rate Constants (Canonical Registry)

Multiple synthetic rate constants exist by design because they serve distinct purposes:

| Constant | Value | File | Purpose |
|----------|-------|------|---------|
| `SYNTHETIC_BASELINE_RATE` | 4% | `debtInstrumentEngine.ts` | Debt instrument discounting (DCF) |
| `SYNTHETIC_DISCOUNT_RATE` | 4% | `optionsFuturesEngine.ts`, `exposureGreeks.ts` | Options/futures/Greeks discounting |
| `SYNTHETIC_YIELD_FLOOR` | 2% | `bondPricing.ts` | Minimum yield for WAV-backed bonds |

**Why not consolidate?**
- These constants have identical values NOW but semantically different purposes
- Futures carry rate vs bond baseline rate vs yield floor are distinct concepts
- If market conditions change, they may diverge (e.g., WAV floor could be lowered independently)
- Consolidating would create tight coupling that hides economic distinctions

**Canonical yield curve** (the actual "risk-free" reference):
- Lives in `treasuryService.ts` (1.2% - 3.1% by tenor)
- Should be used when tenor-specific rates are needed
- Synthetic constants are simplifications for modules that don't need tenor granularity
