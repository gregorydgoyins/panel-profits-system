/**
 * PHASE 14 TEST — CONSTRAINT SCHEMA DEMONSTRATION
 * 
 * "Scarcity is the real opponent."
 * 
 * This test demonstrates:
 * 1. Portfolio concentration constraints
 * 2. Correlation Load Score (CLS) calculation
 * 3. Capital drag from position count
 * 4. Maintenance cost and cash buffer requirements
 * 5. Forced liquidation: "The Adaptation Stack" scenario
 */

import {
  PHASE_14_ENABLED,
  CONCENTRATION_LIMITS,
  CORRELATION_LIMITS,
  CAPITAL_DRAG,
  MAINTENANCE_COST,
  LIQUIDATION_RULES,
  Portfolio,
  PortfolioPosition,
  analyzeConcentration,
  calculateCLS,
  calculateCapitalDrag,
  calculateMaintenance,
  analyzeLiquidation,
  executeForcedLiquidation,
  analyzePortfolio
} from './phase14Constraints';

async function runPhase14Test(): Promise<void> {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 14 — CONSTRAINT SCHEMA                                ║');
  console.log('║  "Scarcity is the real opponent."                            ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  if (!PHASE_14_ENABLED) {
    console.log('[ERROR] Phase 14 is disabled. Enable PHASE_14_ENABLED to run test.');
    return;
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // DISPLAY CONSTRAINT SCHEMA
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('CONSTRAINT SCHEMA (HARD NUMBERS)');
  console.log('═'.repeat(60));
  console.log('');
  
  console.log('[14.1] CONCENTRATION LIMITS');
  console.log(`  Single exposure cap: ${CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP}%`);
  console.log(`  Warning threshold: ${CONCENTRATION_LIMITS.SINGLE_EXPOSURE_WARNING}%`);
  console.log(`  Overconcentrated penalty: +${CONCENTRATION_LIMITS.OVERCONCENTRATED_VOLATILITY_PENALTY}% volatility`);
  console.log(`  Creator cap: ${CONCENTRATION_LIMITS.CREATOR_CAP}%`);
  console.log(`  Universe cap: ${CONCENTRATION_LIMITS.UNIVERSE_CAP}%`);
  console.log('');
  
  console.log('[14.2] CORRELATION LOAD');
  console.log(`  CLS safe zone: ≤${CORRELATION_LIMITS.CLS_SAFE_ZONE}`);
  console.log(`  CLS warning zone: ${CORRELATION_LIMITS.CLS_SAFE_ZONE}-${CORRELATION_LIMITS.CLS_CRITICAL}`);
  console.log(`  CLS critical: >${CORRELATION_LIMITS.CLS_CRITICAL}`);
  console.log(`  Critical penalty: +${CORRELATION_LIMITS.CLS_OVER_VOLATILITY_FLOOR}% volatility floor`);
  console.log('');
  
  console.log('[14.3] CAPITAL DRAG');
  console.log(`  Positions 1-${CAPITAL_DRAG.FREE_POSITIONS}: no drag`);
  console.log(`  Positions ${CAPITAL_DRAG.FREE_POSITIONS + 1}-${CAPITAL_DRAG.TIER_1_POSITIONS}: -${CAPITAL_DRAG.TIER_1_DRAG}% per position`);
  console.log(`  Positions ${CAPITAL_DRAG.TIER_1_POSITIONS + 1}-${CAPITAL_DRAG.TIER_2_POSITIONS}: -${CAPITAL_DRAG.TIER_2_DRAG}% per position`);
  console.log(`  >${CAPITAL_DRAG.MAX_POSITIONS_BEFORE_LIQUIDATION} positions: liquidation pressure`);
  console.log('');
  
  console.log('[14.4] MAINTENANCE COST');
  console.log(`  Cost per tick: ${MAINTENANCE_COST.COST_PER_POSITION}% × positions`);
  console.log(`  Minimum buffer: ${MAINTENANCE_COST.MIN_CASH_BUFFER_TICKS} ticks`);
  console.log('');
  
  console.log('[14.5] LIQUIDATION RULES');
  console.log(`  Triggers required: ${LIQUIDATION_RULES.TRIGGERS_REQUIRED} of 5`);
  console.log(`  Discount range: ${LIQUIDATION_RULES.MIN_DISCOUNT}%-${LIQUIDATION_RULES.MAX_DISCOUNT}%`);
  console.log(`  Scar propagation chance: ${LIQUIDATION_RULES.SCAR_PROPAGATION_CHANCE * 100}%`);
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // THE ADAPTATION STACK SCENARIO
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('═'.repeat(60));
  console.log('THE ADAPTATION STACK SCENARIO');
  console.log('"I\'ll Just Hold It" Is a Lie');
  console.log('═'.repeat(60));
  console.log('');
  
  const correlationMap = (pairs: Record<string, number>) => {
    const map = new Map<string, number>();
    for (const [key, value] of Object.entries(pairs)) {
      map.set(key, value);
    }
    return map;
  };
  
  const spiderMan: PortfolioPosition = {
    exposureId: 'EXP-MARVEL-SPIDERMAN',
    exposureName: 'Spider-Man',
    weight: 28,
    creatorId: null,
    creatorName: null,
    universeId: 'CORE-MARVEL',
    volatility: 18,
    volatilityCeiling: 25,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({
      'EXP-SAGA-ALANA': 0.45,
      'EXP-SAGA-MARKO': 0.40,
      'EXP-MARVEL-AVENGERS': 0.65,
      'EXP-MARVEL-XMEN': 0.55
    })
  };
  
  const alana: PortfolioPosition = {
    exposureId: 'EXP-SAGA-ALANA',
    exposureName: 'Alana',
    weight: 19,
    creatorId: 'CRE-BKV-001',
    creatorName: 'Brian K. Vaughan',
    universeId: 'FUC-INDIE-CREATOR',
    volatility: 30,
    volatilityCeiling: 35,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({
      'EXP-MARVEL-SPIDERMAN': 0.45,
      'EXP-SAGA-MARKO': 0.75,
      'EXP-MARVEL-AVENGERS': 0.15,
      'EXP-MARVEL-XMEN': 0.10
    })
  };
  
  const marko: PortfolioPosition = {
    exposureId: 'EXP-SAGA-MARKO',
    exposureName: 'Marko',
    weight: 14,
    creatorId: 'CRE-BKV-001',
    creatorName: 'Brian K. Vaughan',
    universeId: 'FUC-INDIE-CREATOR',
    volatility: 31.2,
    volatilityCeiling: 35,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({
      'EXP-MARVEL-SPIDERMAN': 0.40,
      'EXP-SAGA-ALANA': 0.75,
      'EXP-MARVEL-AVENGERS': 0.12,
      'EXP-MARVEL-XMEN': 0.08
    })
  };
  
  const avengers: PortfolioPosition = {
    exposureId: 'EXP-MARVEL-AVENGERS',
    exposureName: 'Avengers',
    weight: 12,
    creatorId: null,
    creatorName: null,
    universeId: 'CORE-MARVEL',
    volatility: 15,
    volatilityCeiling: 20,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({
      'EXP-MARVEL-SPIDERMAN': 0.65,
      'EXP-SAGA-ALANA': 0.15,
      'EXP-SAGA-MARKO': 0.12,
      'EXP-MARVEL-XMEN': 0.70
    })
  };
  
  const xmen: PortfolioPosition = {
    exposureId: 'EXP-MARVEL-XMEN',
    exposureName: 'X-Men',
    weight: 9,
    creatorId: null,
    creatorName: null,
    universeId: 'CORE-MARVEL',
    volatility: 16,
    volatilityCeiling: 22,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({
      'EXP-MARVEL-SPIDERMAN': 0.55,
      'EXP-SAGA-ALANA': 0.10,
      'EXP-SAGA-MARKO': 0.08,
      'EXP-MARVEL-AVENGERS': 0.70
    })
  };
  
  const portfolio: Portfolio = {
    playerId: 'PLAYER-DEMO-001',
    positions: [spiderMan, alana, marko, avengers, xmen],
    cashBuffer: 8,
    totalValue: 100000
  };
  
  console.log('[INITIAL PORTFOLIO]');
  console.log('');
  console.log('┌────────────────────┬─────────┬────────────────┬────────────────┐');
  console.log('│     Exposure       │  Weight │    Universe    │   Volatility   │');
  console.log('├────────────────────┼─────────┼────────────────┼────────────────┤');
  for (const pos of portfolio.positions) {
    const name = pos.exposureName.padEnd(18);
    const weight = `${pos.weight}%`.padStart(6);
    const universe = pos.universeId.replace('CORE-', '').replace('FUC-', '').padEnd(14);
    const vol = `${pos.volatility}%`.padStart(6);
    console.log(`│ ${name} │ ${weight} │ ${universe} │      ${vol}    │`);
  }
  console.log('├────────────────────┼─────────┼────────────────┼────────────────┤');
  console.log(`│ Cash               │    ${portfolio.cashBuffer}%  │                │                │`);
  console.log('└────────────────────┴─────────┴────────────────┴────────────────┘');
  console.log('');
  console.log('"Looks smart. Isn\'t."');
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 1: PHASE 13 BRIDGE FIRES
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('──────────────────────────────────────────────────');
  console.log('STEP 1: PHASE 13 BRIDGE FIRES');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  console.log('[EVENT] Adaptation bridge: Alana ↔ Spider-Man');
  console.log('[EFFECT] Correlation spike: 0.45 → 0.65');
  console.log('');
  
  alana.correlations.set('EXP-MARVEL-SPIDERMAN', 0.65);
  spiderMan.correlations.set('EXP-SAGA-ALANA', 0.65);
  
  console.log('[PLAYER THINKS] "Temporary. I\'ll ride it."');
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 2: INITIAL ANALYSIS
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('──────────────────────────────────────────────────');
  console.log('STEP 2: CONSTRAINT ANALYSIS');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  
  let analysis = analyzePortfolio(portfolio);
  
  console.log('[CONCENTRATION]');
  const spiderManState = analysis.concentration.singleExposureState.get('EXP-MARVEL-SPIDERMAN');
  console.log(`  Spider-Man (${spiderMan.weight}%): ${spiderManState}`);
  console.log(`  Violations: ${analysis.concentration.violations.length}`);
  if (analysis.concentration.violations.length > 0) {
    for (const v of analysis.concentration.violations) {
      console.log(`    ✗ ${v.name}: ${v.weight}% exceeds ${v.cap}% cap`);
    }
  }
  console.log('');
  
  console.log('[CORRELATION LOAD SCORE]');
  console.log(`  CLS: ${analysis.correlationLoad.score.toFixed(3)}`);
  console.log(`  Zone: ${analysis.correlationLoad.zone}`);
  console.log(`  Liquidation eligible: ${analysis.correlationLoad.liquidationEligible ? 'YES' : 'NO'}`);
  console.log('');
  console.log('  Top correlation pairs:');
  for (const pair of analysis.correlationLoad.topCorrelationPairs) {
    console.log(`    ${pair.left} ↔ ${pair.right}: ${(pair.correlation * 100).toFixed(0)}% (contribution: ${pair.contribution.toFixed(4)})`);
  }
  console.log('');
  
  console.log('[CAPITAL DRAG]');
  console.log(`  Positions: ${analysis.capitalDrag.positionCount}`);
  console.log(`  Total drag: -${analysis.capitalDrag.totalDrag.toFixed(1)}%`);
  console.log('');
  
  console.log('[MAINTENANCE]');
  console.log(`  Cost per tick: ${analysis.maintenance.costPerTick.toFixed(1)}%`);
  console.log(`  Ticks remaining: ${analysis.maintenance.ticksRemaining.toFixed(1)}`);
  console.log(`  Buffer sufficient: ${analysis.maintenance.bufferSufficient ? 'YES' : 'NO'}`);
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 3: MAINTENANCE TICK (DRAIN CASH)
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('──────────────────────────────────────────────────');
  console.log('STEP 3: MAINTENANCE TICK');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  
  portfolio.positions.push({
    exposureId: 'EXP-DC-BATMAN',
    exposureName: 'Batman',
    weight: 5,
    creatorId: null,
    creatorName: null,
    universeId: 'CORE-DC',
    volatility: 14,
    volatilityCeiling: 20,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({})
  });
  
  portfolio.positions.push({
    exposureId: 'EXP-DC-SUPERMAN',
    exposureName: 'Superman',
    weight: 5,
    creatorId: null,
    creatorName: null,
    universeId: 'CORE-DC',
    volatility: 12,
    volatilityCeiling: 18,
    hasScar: false,
    hasUnresolvedShock: false,
    correlations: correlationMap({})
  });
  
  console.log('[EVENT] Player adds 2 more positions');
  console.log('  +Batman (5%)');
  console.log('  +Superman (5%)');
  console.log('');
  
  portfolio.cashBuffer = 1.2;
  
  console.log('[EVENT] Cash buffer drains from fees');
  console.log(`  Cash remaining: ${portfolio.cashBuffer}%`);
  console.log('');
  
  console.log('[PLAYER STILL HOLDS]');
  console.log('  "Just paper losses..."');
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 4: CONSTRAINT INTERSECTION
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('──────────────────────────────────────────────────');
  console.log('STEP 4: CONSTRAINT INTERSECTION');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  
  analysis = analyzePortfolio(portfolio);
  
  console.log('[ACTIVE TRIGGERS]');
  
  const triggers: string[] = [];
  
  if (analysis.concentration.overconcentratedCount > 0) {
    triggers.push('OVERCONCENTRATION');
    console.log(`  ✓ Spider-Man over ${CONCENTRATION_LIMITS.SINGLE_EXPOSURE_CAP}%: ${spiderMan.weight}%`);
  }
  
  if (analysis.correlationLoad.zone === 'CRITICAL') {
    triggers.push('CLS_CRITICAL');
    console.log(`  ✓ CLS >${CORRELATION_LIMITS.CLS_CRITICAL}: ${analysis.correlationLoad.score.toFixed(3)}`);
  } else if (analysis.correlationLoad.zone === 'WARNING') {
    triggers.push('CLS_WARNING');
    console.log(`  ✓ CLS in warning zone: ${analysis.correlationLoad.score.toFixed(3)}`);
  }
  
  if (!analysis.maintenance.bufferSufficient) {
    triggers.push('CASH_BUFFER_INSUFFICIENT');
    console.log(`  ✓ Cash buffer insufficient: ${portfolio.cashBuffer}% (need ${analysis.maintenance.costPerTick * MAINTENANCE_COST.MIN_CASH_BUFFER_TICKS}%)`);
  }
  
  console.log('');
  console.log(`[TRIGGER COUNT] ${triggers.length} of ${LIQUIDATION_RULES.TRIGGERS_REQUIRED} required`);
  console.log('');
  
  if (triggers.length >= LIQUIDATION_RULES.TRIGGERS_REQUIRED) {
    console.log('[RESULT] ⚠ LIQUIDATION ELIGIBILITY ACTIVATED');
  } else {
    console.log('[RESULT] Portfolio stressed but not yet liquidation-eligible');
  }
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 5: FORCED SALE
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('──────────────────────────────────────────────────');
  console.log('STEP 5: FORCED SALE');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  
  if (analysis.liquidation.highestPriority) {
    const candidate = analysis.liquidation.highestPriority;
    
    console.log('[LIQUIDATION CANDIDATE]');
    console.log(`  Exposure: ${candidate.exposureName}`);
    console.log(`  Triggers: ${candidate.triggers.join(', ')}`);
    console.log(`  Estimated discount: -${candidate.estimatedDiscount.toFixed(1)}%`);
    console.log('');
    
    console.log('[WHY THIS ONE?]');
    console.log('  • Highest concentration');
    console.log('  • Highest systemic risk');
    console.log('  • Most liquid');
    console.log('');
    
    const result = executeForcedLiquidation(portfolio, candidate);
    
    console.log('[EXECUTION]');
    console.log(`  Pre-value: $${result.preValue.toLocaleString()}`);
    console.log(`  Discount: -${result.discount.toFixed(1)}%`);
    console.log(`  Proceeds: $${result.proceeds.toLocaleString()}`);
    console.log(`  Scar propagated: ${result.scarPropagated ? 'YES' : 'NO'}`);
    if (result.affectedExposures.length > 0) {
      console.log(`  Affected: ${result.affectedExposures.join(', ')}`);
    }
    console.log('');
    
    console.log('[THE LESSON]');
    console.log('  "The thing I believed in most was the thing that killed me."');
  } else {
    console.log('[NO LIQUIDATION REQUIRED]');
    console.log('  Portfolio stressed but within limits');
  }
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEP 6: AFTERMATH
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('──────────────────────────────────────────────────');
  console.log('STEP 6: AFTERMATH');
  console.log('──────────────────────────────────────────────────');
  console.log('');
  
  const finalAnalysis = analyzePortfolio(portfolio);
  
  console.log('[PORTFOLIO AFTER LIQUIDATION]');
  console.log(`  Positions: ${portfolio.positions.length}`);
  console.log(`  Cash buffer: ${portfolio.cashBuffer.toFixed(1)}%`);
  console.log(`  CLS: ${finalAnalysis.correlationLoad.score.toFixed(3)} (${finalAnalysis.correlationLoad.zone})`);
  console.log(`  Health: ${finalAnalysis.portfolioHealth}`);
  console.log('');
  
  console.log('[REMAINING POSITIONS]');
  for (const pos of portfolio.positions) {
    console.log(`  ${pos.exposureName}: ${pos.weight}%`);
  }
  console.log('');
  
  console.log('[WHAT THE PLAYER LEARNED]');
  console.log('  ✓ Conviction increases risk, not safety');
  console.log('  ✓ Correlation matters more than quality');
  console.log('  ✓ Liquidity is a weapon, not a comfort');
  console.log('  ✓ Being right is not the same as surviving');
  console.log('');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // FINAL SUMMARY
  // ═══════════════════════════════════════════════════════════════════════════
  
  console.log('════════════════════════════════════════════════════════════');
  console.log('PHASE 14 COMPLETE');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('[WHAT PHASE 14 TEACHES (WITHOUT EXPLAINING)]');
  console.log('  • Conviction increases risk, not safety');
  console.log('  • Correlation matters more than quality');
  console.log('  • Liquidity is a weapon, not a comfort');
  console.log('  • Being right is not the same as surviving');
  console.log('');
  console.log('[THE REAL QUESTION PHASE 14 ANSWERS]');
  console.log('  "What do I NOT own—and why?"');
  console.log('');
  console.log('[WHY THIS MATTERS FOR REAL COMIC COLLECTING]');
  console.log('  • Why multiple keys from the same run don\'t diversify');
  console.log('  • Why "first appearance stacks" are fragile');
  console.log('  • Why original art behaves differently than slabs');
  console.log('  • Why adaptation news creates temporary value');
  console.log('  • Why "holding forever" is usually a liquidity fantasy');
  console.log('');
  console.log('[PHASE 15 PREVIEW]');
  console.log('  Market Ecology: player-to-player interaction');
  console.log('  Crowding, exits, momentum, price discovery under stress');
  console.log('');
}

runPhase14Test().catch(console.error);
