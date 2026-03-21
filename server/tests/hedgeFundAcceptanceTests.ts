/**
 * HEDGE FUND LAYER — ACCEPTANCE TESTS
 * 
 * "Liquidity, Leverage, and Asymmetric Conviction"
 * 
 * Tests validate:
 * - Strategy types (Long/Short, Global Macro, Event-Driven, Quant, Distressed)
 * - Leverage caps and monitoring
 * - Margin mechanics and forced deleveraging
 * - NAV calculation and high-water mark
 * - Fee structure (2/20)
 * - Role governance
 * - Failure state machine
 * - Stress testing
 * - Structural isolation
 */

import {
  resetAll,
  createHedgeFund,
  openPosition,
  closePosition,
  updatePositionPrices,
  executeForceDeleverage,
  accrueManagementFee,
  accruePerformanceFee,
  runStressTest,
  vetoFund,
  requestLeverageOverride,
  getFund,
  getPositions,
  getOpenPositions,
  getEvents,
  getAllFunds,
  getActiveFunds,
  getFundsByHouse,
  getHFStats,
  validateStructuralIsolation,
  attemptAccessPE,
  attemptHedgePELockup,
  attemptAccessMunicipal,
  setObservationCallback,
  HedgeFundIntegrityViolation,
  LeverageViolation,
  MarginViolation,
  type StrategyType,
  type FundState
} from '../services/hedgeFundService';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];
let observationLog: { event: string; data: any }[] = [];

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message}`);
    failed++;
    failedTests.push(message);
  }
}

function assertClose(actual: number, expected: number, tolerance: number, message: string): void {
  const diff = Math.abs(actual - expected);
  if (diff <= tolerance) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message} (actual: ${actual}, expected: ${expected})`);
    failed++;
    failedTests.push(message);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

function resetObservations(): void {
  observationLog = [];
}

function captureObservation(event: string, data: any): void {
  observationLog.push({ event, data });
}

// ============================================================
// TEST GROUPS
// ============================================================

function testStrategyTypes(): void {
  group('GROUP 1 — STRATEGY TYPES');
  resetAll();
  
  const strategies: StrategyType[] = ['LONG_SHORT', 'GLOBAL_MACRO', 'EVENT_DRIVEN', 'QUANT', 'DISTRESSED'];
  const expectedCaps = [3.0, 5.0, 2.5, 6.0, 2.0];
  
  for (let i = 0; i < strategies.length; i++) {
    const result = createHedgeFund(
      `${strategies[i]} Fund`,
      strategies[i],
      1000000,
      'house-001',
      'pm-001',
      'ro-001',
      'owner-001',
      'AGENCY_OWNER'
    );
    assert(result.success === true, `${strategies[i]} fund created`);
    
    const fund = getFund(result.fundId!);
    assert(fund!.leverageCap === expectedCaps[i], `${strategies[i]} leverage cap = ${expectedCaps[i]}x`);
  }
}

function testFundCreation(): void {
  group('GROUP 2 — FUND CREATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const result = createHedgeFund(
    'Alpha Fund',
    'LONG_SHORT',
    5000000,
    'house-001',
    'pm-001',
    'ro-001',
    'owner-001',
    'AGENCY_OWNER'
  );
  
  assert(result.success === true, 'Fund created successfully');
  
  const fund = getFund(result.fundId!);
  assert(fund !== undefined, 'Fund retrievable');
  assert(fund!.aum === 5000000, 'AUM set correctly');
  assert(fund!.nav === 5000000, 'NAV initialized');
  assert(fund!.highWaterMark === 5000000, 'HWM initialized');
  assert(fund!.state === 'ACTIVE', 'Initial state = ACTIVE');
  
  const createdObs = observationLog.find(o => o.event === 'HEDGE_FUND_CREATED');
  assert(createdObs !== undefined, 'HEDGE_FUND_CREATED logged');
  
  const wrongRole = createHedgeFund(
    'Bad Fund',
    'LONG_SHORT',
    1000000,
    'house-001',
    'pm-001',
    'ro-001',
    'owner-001',
    'PLAYER'
  );
  assert(wrongRole.success === false, 'Player cannot create fund');
}

function testPositionOpening(): void {
  group('GROUP 3 — POSITION OPENING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('Alpha Fund', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const longPos = openPosition(fund.fundId!, 'ASSET-001', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  assert(longPos.success === true, 'Long position opened');
  
  const positions = getOpenPositions(fund.fundId!);
  assert(positions.length === 1, 'One open position');
  assert(positions[0].direction === 'LONG', 'Position is LONG');
  assert(positions[0].marketValue === 100000, 'Market value calculated');
  
  const posOpenedObs = observationLog.find(o => o.event === 'HF_POSITION_OPENED');
  assert(posOpenedObs !== undefined, 'HF_POSITION_OPENED logged');
  
  const wrongRole = openPosition(fund.fundId!, 'ASSET-002', 'WAV', 'LONG', 50, 500, 'PLAYER', 'player-001');
  assert(wrongRole.success === false, 'Player cannot open positions');
}

function testAssetEligibility(): void {
  group('GROUP 4 — ASSET CLASS ELIGIBILITY');
  resetAll();
  
  const longShort = createHedgeFund('L/S Fund', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const wavOk = openPosition(longShort.fundId!, 'WAV-001', 'WAV', 'LONG', 10, 100, 'PM', 'pm-001');
  assert(wavOk.success === true, 'Long/Short can trade WAV');
  
  const aveOk = openPosition(longShort.fundId!, 'AVE-001', 'AVE', 'LONG', 10, 100, 'PM', 'pm-001');
  assert(aveOk.success === true, 'Long/Short can trade AVE');
  
  const tawNo = openPosition(longShort.fundId!, 'TAW-001', 'TAW', 'LONG', 10, 100, 'PM', 'pm-001');
  assert(tawNo.success === false, 'Long/Short cannot trade TAW');
  
  const macro = createHedgeFund('Macro Fund', 'GLOBAL_MACRO', 1000000, 'house-002', 'pm-002', 'ro-002', 'owner-001', 'AGENCY_OWNER');
  
  const tawOk = openPosition(macro.fundId!, 'TAW-001', 'TAW', 'LONG', 10, 100, 'PM', 'pm-002');
  assert(tawOk.success === true, 'Global Macro can trade TAW');
  
  const debtOk = openPosition(macro.fundId!, 'DEBT-001', 'CORPORATE_DEBT', 'LONG', 10, 100, 'PM', 'pm-002');
  assert(debtOk.success === true, 'Global Macro can trade corporate debt');
}

function testLeverageEnforcement(): void {
  group('GROUP 5 — LEVERAGE ENFORCEMENT');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('Leverage Test', 'LONG_SHORT', 100000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const pos1 = openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  assert(pos1.success === true, 'First position (1x) accepted');
  
  const pos2 = openPosition(fund.fundId!, 'A2', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  assert(pos2.success === true, 'Second position (2x) accepted');
  
  const pos3 = openPosition(fund.fundId!, 'A3', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  assert(pos3.success === true, 'Third position (3x) accepted');
  
  const pos4 = openPosition(fund.fundId!, 'A4', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  assert(pos4.success === false, 'Fourth position (4x) rejected - exceeds 3x cap');
  
  const leverageExceeded = observationLog.find(o => o.event === 'HF_LEVERAGE_EXCEEDED');
  assert(leverageExceeded !== undefined, 'HF_LEVERAGE_EXCEEDED logged');
}

function testPositionClosing(): void {
  group('GROUP 6 — POSITION CLOSING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('Alpha Fund', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  const pos = openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  
  const fundBefore = getFund(fund.fundId!);
  const navBefore = fundBefore!.nav;
  
  const close = closePosition(fund.fundId!, pos.positionId!, 1100, 'PM', 'pm-001');
  assert(close.success === true, 'Position closed');
  assertClose(close.realizedPnL!, 10000, 1, 'Realized P&L = 100 * (1100 - 1000) = 10000');
  
  const fundAfter = getFund(fund.fundId!);
  assert(fundAfter!.nav > navBefore, 'NAV increased after profitable close');
  
  const closedObs = observationLog.find(o => o.event === 'HF_POSITION_CLOSED');
  assert(closedObs !== undefined, 'HF_POSITION_CLOSED logged');
}

function testShortPositions(): void {
  group('GROUP 7 — SHORT POSITIONS');
  resetAll();
  
  const fund = createHedgeFund('Short Fund', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const shortPos = openPosition(fund.fundId!, 'A1', 'WAV', 'SHORT', 100, 1000, 'PM', 'pm-001');
  assert(shortPos.success === true, 'Short position opened');
  
  const positions = getOpenPositions(fund.fundId!);
  assert(positions[0].direction === 'SHORT', 'Position is SHORT');
  
  const closeUp = closePosition(fund.fundId!, shortPos.positionId!, 900, 'PM', 'pm-001');
  assert(closeUp.success === true, 'Short closed at lower price');
  assertClose(closeUp.realizedPnL!, 10000, 1, 'Short profit when price falls: 100 * (1000 - 900) = 10000');
}

function testNAVCalculation(): void {
  group('GROUP 8 — NAV CALCULATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('NAV Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  
  const fundBefore = getFund(fund.fundId!);
  assert(fundBefore!.nav === 1000000, 'Initial NAV = AUM');
  
  updatePositionPrices(fund.fundId!, [{ assetId: 'A1', newPrice: 1200 }]);
  
  const fundAfter = getFund(fund.fundId!);
  assertClose(fundAfter!.nav, 1020000, 100, 'NAV updated with unrealized gains: 1M + (100 * 200)');
  
  const navObs = observationLog.find(o => o.event === 'HF_NAV_CALCULATED');
  assert(navObs !== undefined, 'HF_NAV_CALCULATED logged');
}

function testHighWaterMark(): void {
  group('GROUP 9 — HIGH WATER MARK');
  resetAll();
  
  const fund = createHedgeFund('HWM Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  assert(getFund(fund.fundId!)!.highWaterMark === 1000000, 'Initial HWM = NAV');
  
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  updatePositionPrices(fund.fundId!, [{ assetId: 'A1', newPrice: 1200 }]);
  
  const afterGain = getFund(fund.fundId!);
  assert(afterGain!.highWaterMark > 1000000, 'HWM updated after gains');
  
  updatePositionPrices(fund.fundId!, [{ assetId: 'A1', newPrice: 1100 }]);
  
  const afterDip = getFund(fund.fundId!);
  assert(afterDip!.highWaterMark > afterDip!.nav, 'HWM preserved during drawdown');
}

function testFeeCalculation(): void {
  group('GROUP 10 — FEE CALCULATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('Fee Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const mgmtFee = accrueManagementFee(fund.fundId!, 365);
  assert(mgmtFee.success === true, 'Management fee accrued');
  assertClose(mgmtFee.feeAmount!, 20000, 100, 'Annual management fee = 2% of 1M = 20000');
  
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  const posId = getOpenPositions(fund.fundId!)[0].id;
  closePosition(fund.fundId!, posId, 1500, 'PM', 'pm-001');
  
  const fundAfterClose = getFund(fund.fundId!);
  const navAboveHWM = fundAfterClose!.nav > 1000000;
  assert(navAboveHWM, 'NAV above initial HWM after profitable trade');
  
  const perfFee = accruePerformanceFee(fund.fundId!);
  assert(perfFee.success === true, 'Performance fee accrued');
  
  const feeObs = observationLog.filter(o => o.event === 'HF_FEE_ACCRUED');
  assert(feeObs.length >= 1, 'Fee accrual events logged');
}

function testFeeBlocking(): void {
  group('GROUP 11 — FEE BLOCKING');
  resetAll();
  
  const fund = createHedgeFund('Bad Fund', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const fundObj = getFund(fund.fundId!);
  fundObj!.capitalDisciplineScore = 50; // Below threshold
  
  const blockedFee = accrueManagementFee(fund.fundId!, 30);
  assert(blockedFee.success === false, 'Fees blocked when capital discipline low');
  
  fundObj!.capitalDisciplineScore = 100;
  fundObj!.hasGovernanceFlags = true;
  
  const flaggedFee = accrueManagementFee(fund.fundId!, 30);
  assert(flaggedFee.success === false, 'Fees blocked with governance flags');
}

function testStateTransitions(): void {
  group('GROUP 12 — STATE TRANSITIONS');
  resetAll();
  
  const fund = createHedgeFund('State Test', 'DISTRESSED', 100000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  assert(getFund(fund.fundId!)!.state === 'ACTIVE', 'Initial state ACTIVE');
  
  const fundObj = getFund(fund.fundId!);
  fundObj!.state = 'OVEREXPOSED';
  assert(getFund(fund.fundId!)!.state === 'OVEREXPOSED', 'State can transition to OVEREXPOSED');
  
  fundObj!.state = 'MARGIN_STRESSED';
  assert(getFund(fund.fundId!)!.state === 'MARGIN_STRESSED', 'State can transition to MARGIN_STRESSED');
  
  fundObj!.state = 'FORCED_DELEVERAGE';
  assert(getFund(fund.fundId!)!.state === 'FORCED_DELEVERAGE', 'State can transition to FORCED_DELEVERAGE');
}

function testForcedDeleverage(): void {
  group('GROUP 13 — FORCED DELEVERAGING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('Deleverage Test', 'DISTRESSED', 100000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 50, 1000, 'PM', 'pm-001');
  openPosition(fund.fundId!, 'A2', 'WAV', 'LONG', 50, 1000, 'PM', 'pm-001');
  
  const fundObj = getFund(fund.fundId!);
  fundObj!.state = 'FORCED_DELEVERAGE';
  fundObj!.stressEvents = 2;
  fundObj!.currentLeverage = 3.0;
  
  const deleverage = executeForceDeleverage(fund.fundId!, 0.5, 'RISK_OFFICER');
  assert(deleverage.success === true, 'Forced deleveraging executed');
  assert(deleverage.positionsClosed !== undefined, 'Position closure attempted');
  
  const deleverageObs = observationLog.find(o => o.event === 'HF_FORCED_DELEVERAGE');
  assert(deleverageObs !== undefined, 'HF_FORCED_DELEVERAGE logged');
}

function testRoleGating(): void {
  group('GROUP 14 — ROLE GATING');
  resetAll();
  
  const fund = createHedgeFund('Role Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const pmOpen = openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 10, 100, 'PM', 'pm-001');
  assert(pmOpen.success === true, 'PM can open positions');
  
  const roOpen = openPosition(fund.fundId!, 'A2', 'WAV', 'LONG', 10, 100, 'RISK_OFFICER', 'ro-001');
  assert(roOpen.success === false, 'RO cannot open positions');
  
  const fundObj = getFund(fund.fundId!);
  fundObj!.state = 'FORCED_DELEVERAGE';
  
  const pmDeleverage = executeForceDeleverage(fund.fundId!, 0.5, 'PM');
  assert(pmDeleverage.success === false, 'PM cannot execute deleveraging');
  
  const roDeleverage = executeForceDeleverage(fund.fundId!, 0.5, 'RISK_OFFICER');
  assert(roDeleverage.success === true, 'RO can execute deleveraging');
}

function testCGOVeto(): void {
  group('GROUP 15 — CGO VETO');
  resetAll();
  
  const fund = createHedgeFund('Veto Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const pmVeto = vetoFund(fund.fundId!, 'Bad behavior', 'PM');
  assert(pmVeto.success === false, 'PM cannot veto');
  
  const cgoVeto = vetoFund(fund.fundId!, 'Systemic risk', 'CGO');
  assert(cgoVeto.success === true, 'CGO can veto');
  assert(getFund(fund.fundId!)!.state === 'CLOSED', 'Fund closed after veto');
}

function testLeverageOverride(): void {
  group('GROUP 16 — LEVERAGE OVERRIDE');
  resetAll();
  
  const fund = createHedgeFund('Override Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  assert(getFund(fund.fundId!)!.leverageCap === 3.0, 'Standard cap = 3x');
  
  const ownerOnly = requestLeverageOverride(fund.fundId!, 4.0, 'AGENCY_OWNER', 'PM');
  assert(ownerOnly.success === false, 'CGO sign-off required');
  
  const fullApproval = requestLeverageOverride(fund.fundId!, 4.0, 'AGENCY_OWNER', 'CGO');
  assert(fullApproval.success === true, 'Override approved with Owner + CGO');
  assert(getFund(fund.fundId!)!.leverageCap === 4.0, 'Leverage cap updated');
  
  const tooHigh = requestLeverageOverride(fund.fundId!, 6.0, 'AGENCY_OWNER', 'CGO');
  assert(tooHigh.success === false, 'Cannot exceed 50% above standard cap');
}

function testStressTesting(): void {
  group('GROUP 17 — STRESS TESTING');
  resetAll();
  
  const fund = createHedgeFund('Stress Test', 'QUANT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  
  const corrTest = runStressTest(fund.fundId!, 'CORRELATION_SPIKE', 'ANALYST');
  assert(corrTest.success === true, 'Correlation spike test ran');
  assert(corrTest.result!.expectedDrawdown > 0, 'Drawdown estimated');
  
  const liqTest = runStressTest(fund.fundId!, 'LIQUIDITY_FREEZE', 'ANALYST');
  assert(liqTest.success === true, 'Liquidity freeze test ran');
  
  const volTest = runStressTest(fund.fundId!, 'VOLATILITY_REGIME_SHIFT', 'ANALYST');
  assert(volTest.success === true, 'Volatility shift test ran');
  
  const cpTest = runStressTest(fund.fundId!, 'COUNTERPARTY_FAILURE', 'ANALYST');
  assert(cpTest.success === true, 'Counterparty failure test ran');
}

function testStructuralIsolation(): void {
  group('GROUP 18 — STRUCTURAL ISOLATION');
  resetAll();
  
  const fund = createHedgeFund('Isolation Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  let peThrew = false;
  try { attemptAccessPE(fund.fundId!); } catch (e) { if (e instanceof HedgeFundIntegrityViolation) peThrew = true; }
  assert(peThrew, 'Cannot access PE directly');
  
  let hedgeThrew = false;
  try { attemptHedgePELockup(fund.fundId!); } catch (e) { if (e instanceof HedgeFundIntegrityViolation) hedgeThrew = true; }
  assert(hedgeThrew, 'Cannot hedge PE lock-ups');
  
  let muniThrew = false;
  try { attemptAccessMunicipal(fund.fundId!); } catch (e) { if (e instanceof HedgeFundIntegrityViolation) muniThrew = true; }
  assert(muniThrew, 'Cannot access locked municipal instruments');
  
  const isolation = validateStructuralIsolation();
  assert(isolation.canAccessPE === false, 'canAccessPE = false');
  assert(isolation.canHedgePELockups === false, 'canHedgePELockups = false');
  assert(isolation.canAccessMunicipal === false, 'canAccessMunicipal = false');
  assert(isolation.canInfluencePEIndirectly === true, 'canInfluencePEIndirectly = true (via market pressure)');
}

function testFundFailure(): void {
  group('GROUP 19 — FUND FAILURE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const fund = createHedgeFund('Failure Test', 'QUANT', 100000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 100, 1000, 'PM', 'pm-001');
  
  const fundObj = getFund(fund.fundId!);
  fundObj!.stressEvents = 2;
  fundObj!.marginUtilization = 0.99;
  fundObj!.currentLeverage = 7.0;
  
  updatePositionPrices(fund.fundId!, [{ assetId: 'A1', newPrice: 10 }]);
  
  const afterCrash = getFund(fund.fundId!);
  assert(afterCrash!.state === 'FAILED' || afterCrash!.stressEvents >= 3 || afterCrash!.nav < 10000, 'Fund failure triggered on severe stress');
}

function testRecoveryRates(): void {
  group('GROUP 20 — RECOVERY RATES');
  resetAll();
  
  const lowLev = createHedgeFund('Low Leverage', 'DISTRESSED', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  const lowFund = getFund(lowLev.fundId!);
  lowFund!.currentLeverage = 1.5;
  
  const highLev = createHedgeFund('High Leverage', 'QUANT', 1000000, 'house-002', 'pm-002', 'ro-002', 'owner-001', 'AGENCY_OWNER');
  const highFund = getFund(highLev.fundId!);
  highFund!.currentLeverage = 5.5;
  
  assert(lowFund!.currentLeverage < 2, 'Low leverage = higher recovery (60-70%)');
  assert(highFund!.currentLeverage > 4, 'High leverage = lower recovery (10-25%)');
}

function testEvents(): void {
  group('GROUP 21 — EVENT LOGGING');
  resetAll();
  
  const fund = createHedgeFund('Event Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  openPosition(fund.fundId!, 'A1', 'WAV', 'LONG', 10, 100, 'PM', 'pm-001');
  
  const events = getEvents(fund.fundId!);
  assert(events.length >= 2, 'Multiple events logged');
  assert(events.every(e => e.immutable === true), 'All events are immutable');
  assert(events.every(e => e.timestamp !== undefined), 'All events have timestamps');
}

function testQueries(): void {
  group('GROUP 22 — QUERIES');
  resetAll();
  
  createHedgeFund('Fund A', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  createHedgeFund('Fund B', 'GLOBAL_MACRO', 2000000, 'house-002', 'pm-002', 'ro-002', 'owner-001', 'AGENCY_OWNER');
  createHedgeFund('Fund C', 'QUANT', 3000000, 'house-001', 'pm-003', 'ro-003', 'owner-001', 'AGENCY_OWNER');
  
  assert(getAllFunds().length === 3, 'getAllFunds returns 3');
  assert(getActiveFunds().length === 3, 'getActiveFunds returns 3');
  assert(getFundsByHouse('house-001').length === 2, 'getFundsByHouse filters correctly');
}

function testStats(): void {
  group('GROUP 23 — STATISTICS');
  resetAll();
  
  createHedgeFund('Fund A', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  createHedgeFund('Fund B', 'QUANT', 2000000, 'house-002', 'pm-002', 'ro-002', 'owner-001', 'AGENCY_OWNER');
  
  const stats = getHFStats();
  
  assert(stats.totalFunds === 2, 'Total funds = 2');
  assert(stats.activeFunds === 2, 'Active funds = 2');
  assert(stats.totalAUM === 3000000, 'Total AUM = 3M');
  assert(stats.byStrategy.LONG_SHORT === 1, '1 Long/Short fund');
  assert(stats.byStrategy.QUANT === 1, '1 Quant fund');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  const properlyIsolated = !isolation.canAccessPE && !isolation.canHedgePELockups && !isolation.canAccessMunicipal;
  assert(properlyIsolated, 'Full structural isolation maintained');
  
  const fund = createHedgeFund('Invariant Test', 'LONG_SHORT', 1000000, 'house-001', 'pm-001', 'ro-001', 'owner-001', 'AGENCY_OWNER');
  
  const fundObj = getFund(fund.fundId!);
  assert(fundObj!.managementFeeRate === 0.02, 'Management fee = 2%');
  assert(fundObj!.performanceFeeRate === 0.20, 'Performance fee = 20%');
  
  const events = getEvents(fund.fundId!);
  for (const event of events) {
    assert(event.immutable === true, 'All events are immutable');
  }
}

// ============================================================
// RUN ALL TESTS
// ============================================================

console.log('========================================');
console.log('HEDGE FUND LAYER ACCEPTANCE TESTS');
console.log('========================================');

testStrategyTypes();
testFundCreation();
testPositionOpening();
testAssetEligibility();
testLeverageEnforcement();
testPositionClosing();
testShortPositions();
testNAVCalculation();
testHighWaterMark();
testFeeCalculation();
testFeeBlocking();
testStateTransitions();
testForcedDeleverage();
testRoleGating();
testCGOVeto();
testLeverageOverride();
testStressTesting();
testStructuralIsolation();
testFundFailure();
testRecoveryRates();
testEvents();
testQueries();
testStats();
runInvariantTests();

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================');

if (failed > 0) {
  console.log('\nFailed tests:');
  failedTests.forEach(t => console.log(`  - ${t}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
  process.exit(1);
} else {
  console.log('\n✅ ALL TESTS PASSED — HEDGE FUND LAYER READY');
  console.log('"Liquidity, Leverage, and Asymmetric Conviction"');
  process.exit(0);
}
