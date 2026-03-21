# Engine Logic Documentation

## Overview

This document summarizes the formulas, assumptions, and constraints governing the four core market simulation engines. All engines implement **deterministic, aggregate market mechanics** - no per-agent behavior, no autonomous decisions.

---

## Architectural Constraints (Non-Negotiable)

1. **Agents are weights, not actors** - Population data informs calculations but agents never "decide"
2. **Determinism first** - Same tick number = same seeded random output
3. **State deltas only** - Engines output conditions, not actions
4. **Orchestrator owns time** - Engines never advance simulation time
5. **No mutations** - Agent registry, career ladders, firm definitions are read-only

---

## 1. Order Book Engine

### Purpose
Calculates spreads, depth, and execution quality based on firm competencies, population aggregates, and market conditions.

### Input Dependencies
- Active firm IDs
- Simulated time (for time-of-day factors)
- Global stress level (0-1)
- Liquidity factors per firm
- Volatility state

### Spread Calculation

```
finalSpreadBps = baseSpreadBps 
  × competencyModifier 
  × stressMultiplier 
  × volatilityMultiplier 
  × liquidityMultiplier 
  × timeMultiplier
```

| Competency | Spread Modifier | Depth Modifier |
|------------|-----------------|----------------|
| ELITE      | 0.75            | 1.25           |
| STRONG     | 0.90            | 1.10           |
| PASSABLE   | 1.00            | 1.00           |
| WEAK       | 1.15            | 0.85           |
| AVOID      | 1.40            | 0.60           |

### Base Spreads (bps by asset class)
- FOREX_CURRENCY: 5 bps
- ETFS_INDICES: 10 bps
- CORPORATE_BONDS: 15 bps
- GOLDEN_AGE_COMICS: 150 bps
- ORIGINAL_ART: 300 bps

### Depth Calculation

```
baseDepth = assetLiquidityBase × sizeTierMultiplier × aumFactor × capacityRatio
adjustedDepth = baseDepth × competencyDepthMod × firmLiquidity × (1 - stressLevel × 0.5)
```

### Execution Quality

```
slippage = baseSlippage × (2 - liquidity) × (1 + stress) × (1 + volatility)
partialFillProb = baseRate × (2 - liquidity) × (1 + stress × 0.5)
delayMs = baseSizeDelay × (2 - liquidity) × (1 + stress × 2)
```

---

## 2. Liquidity Decay Engine

### Purpose
Models how liquidity deteriorates based on market hours, broker utilization, and stress.

### Key Formulas

#### Open Market Liquidity

```
targetLiquidity = baseTarget × (1 - stressPenalty - deskStressPenalty - capacityPenalty)

where:
  stressPenalty = globalStress × 0.4
  deskStressPenalty = deskStress × 0.2
  capacityPenalty = max(0, utilizationRatio - 0.7) / 0.3 × 0.3
```

#### Market Ramp-Up (first 30 min)
```
rampCurve = 1 - (1 - rampProgress)²
targetLiquidity = 0.5 + (0.5 × rampCurve)
```

#### Closed Market Decay
```
decayFactor = exp(-timeClosed × decayRate)
adjustedDecay = decayFactor / stressMultiplier
```

| Firm Size | Decay Rate | Recovery Rate |
|-----------|------------|---------------|
| GIANT     | 0.00005    | 0.00015       |
| LARGE     | 0.00008    | 0.00012       |
| MID       | 0.00012    | 0.00010       |
| SMALL     | 0.00018    | 0.00007       |
| BOUTIQUE  | 0.00025    | 0.00004       |

### Asset Liquidity Sensitivity
Higher sensitivity = faster decay under stress
- FOREX: 0.2 (most resilient)
- VARIANTS: 0.95 (most sensitive)

### Constraints
- MIN_LIQUIDITY_FLOOR = 0.05
- MAX_RECOVERY_PER_TICK = 0.02
- CRISIS_FREEZE_THRESHOLD = 0.80

---

## 3. News → Volatility Engine

### Purpose
Translates news events into volatility envelopes with magnitude, duration, and asymmetric decay.

### Volatility Envelope Lifecycle

```
RISING → PEAK → DECAYING → EXPIRED
  15%     25%      60%
```

### Magnitude Calculation

```
magnitude = baseMagnitude × sentimentModifier × assetSensitivity × noise
```

| Severity | Base Magnitude | Duration |
|----------|---------------|----------|
| LOW      | 0.02          | 15 min   |
| MEDIUM   | 0.08          | 45 min   |
| HIGH     | 0.20          | 2 hours  |
| CRITICAL | 0.45          | 8 hours  |

### Sentiment Asymmetry (Fear Lingers)

| Sentiment | Magnitude Mod | Decay Multiplier |
|-----------|---------------|------------------|
| POSITIVE  | 0.6           | 0.5 (fast decay) |
| NEGATIVE  | 1.4           | 2.0 (slow decay) |
| NEUTRAL   | 1.0           | 1.0              |
| MIXED     | 1.2           | 1.3              |

### Timezone Echo Effect
Volatility propagates: ASIA → EUROPE → AMERICAS

```
echoStrength = sourceMagnitude × (0.3 / regionLag)
```

### Fear/Calm Indices
```
fearIndex += downPressure × 0.5 + uncertainPressure × 0.3 - upPressure × 0.2
fearIndex -= FEAR_DECAY_RATE × timeDelta

calmIndex += CALM_BUILDUP_RATE (when no active envelopes)
calmIndex -= activeEnvelopeCount × 0.01 (when envelopes active)
```

### Regime Thresholds

| Regime   | Volatility Range |
|----------|------------------|
| LOW      | < 0.08           |
| NORMAL   | 0.08 - 0.18      |
| ELEVATED | 0.18 - 0.35      |
| HIGH     | 0.35 - 0.55      |
| EXTREME  | > 0.55           |

---

## 4. Arbitrage Graph Engine

### Purpose
Detects arbitrage opportunities across firms and asset classes without executing trades.

### Opportunity Types

1. **CROSS_FIRM**: Same asset, different firms (bid > ask elsewhere)
2. **CROSS_ASSET**: Correlated assets mispriced within same firm
3. **COMPETENCY_GAP**: Systematic advantage from firm expertise difference

### Profit Calculation

```
grossProfit = bid_A - ask_B  (for cross-firm)

transactionCosts = avgMidpoint × (totalCostBps / 10000) × 2

where:
  totalCostBps = baseCostBps + liquidityCost + volatilityCost
  baseCostBps = 15
  liquidityCost = (1 - avgLiquidity) × 20
  volatilityCost = volatilityState × 15

profitAfterCosts = grossProfit - transactionCosts
```

### Competency Cost Modifiers

| Competency | Cost Modifier |
|------------|---------------|
| ELITE      | -20%          |
| STRONG     | -10%          |
| PASSABLE   | 0%            |
| WEAK       | +15%          |
| AVOID      | +40%          |

### Risk Score

```
riskScore = liquidityRisk × 0.4 + volatilityRisk × 0.3 + executionRisk × 0.3

where:
  liquidityRisk = (1 - avgLiquidity)
  volatilityRisk = volatilityState
  executionRisk = avgExecutionRisk
```

### Confidence Score

```
confidence = avgLiquidity × (1 - riskScore) × (0.9 + noise × 0.2)
```

### Window Duration

```
windowMs = max(5000, 120000 × avgLiquidity × (1 - volatility))
```

### Minimum Viability
- MIN_PROFIT_THRESHOLD_BPS = 5

---

## Cross-Engine Dependencies

```
┌─────────────────┐
│ NewsVolatility  │ → volatilityState, activeEnvelopes
└────────┬────────┘
         ↓
┌─────────────────┐
│ LiquidityDecay  │ → firmLiquidityFactors, systemicIndex
└────────┬────────┘
         ↓
┌─────────────────┐
│   OrderBook     │ → spreads, depths, executionQuality
└────────┬────────┘
         ↓
┌─────────────────┐
│ ArbitrageGraph  │ → edges, clusters, efficiency
└─────────────────┘
```

---

## Seeded Determinism

All engines use the Mulberry32 PRNG seeded by tick number:

```typescript
function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
```

This ensures:
- Same tick = same output
- Reproducible market behavior
- Testable stress scenarios

---

## Compatibility Notes

### For Phase B2 (Desk/House Failure)
- Read `firmDecayFactors.adjustedLiquidity` for stress inputs
- Read `executionQuality.expectedSlippage` for failure conditions
- Read `liquidityDistribution.criticalLiquidity` for cascade triggers

### For Phase B3 (Regulatory Intervention)
- Read `newRegime` for intervention thresholds
- Read `arbitragePressure` for market manipulation signals
- Read `systemicLiquidityIndex` for backstop triggers

### For Visibility Layer
- All outputs are raw market truth
- Filtering/redaction happens downstream based on career tier
- Engines never self-censor
