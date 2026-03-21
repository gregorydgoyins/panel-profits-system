/**
 * TREASURY LAYER — ACCEPTANCE TESTS
 * 
 * "The Clock and the Ruler"
 * 
 * Tests validate:
 * - SYSTEM-only issuance
 * - Deterministic yield curve
 * - Fixed maturity instruments (Bills, Notes, Bonds)
 * - No default, no leverage, no margin, no narrative linkage
 * - Daily pricing only
 * - All pricing math strictly standard PV formulas
 * - Treasury is dependency root — nothing may influence it
 */

import {
  resetAll,
  issueTreasury,
  issueAsNonSystem,
  purchaseTreasury,
  redeemTreasury,
  matureTreasury,
  getTreasury,
  getHolderTreasuries,
  getAvailableTreasuries,
  getAllTreasuries,
  getCouponSchedule,
  getPendingCouponPayments,
  getYieldCurve,
  updateYieldCurve,
  getYieldCurveHistory,
  getRiskFreeRate,
  calculateCorporateDebtYield,
  calculateMunicipalDebtYield,
  getDiscountRate,
  calculateTBillPrice,
  calculateCouponBondPrice,
  calculateCurrentPrice,
  attemptDefault,
  attemptShort,
  attemptMargin,
  attemptLeverage,
  attemptCollateralize,
  attemptIndex,
  attemptWrap,
  attemptStructure,
  attemptNarrativeLink,
  validateTreasuryIsolation,
  getTreasuryStats,
  setObservationCallback,
  TreasuryIntegrityViolation
} from '../services/treasuryService';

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
    console.log(`  ✗ ${message} (actual: ${actual}, expected: ${expected}, diff: ${diff})`);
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

function testSystemOnlyIssuance(): void {
  group('GROUP 1 — SYSTEM-ONLY ISSUANCE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const systemResult = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  assert(systemResult.success === true, 'SYSTEM can issue Treasuries');
  assert(systemResult.instrument !== undefined, 'Instrument returned');
  
  const playerResult = issueAsNonSystem('T_BILL', 1000, 90, 'player');
  assert(playerResult.success === false, 'Player cannot issue Treasuries');
  
  const agencyResult = issueAsNonSystem('T_BILL', 1000, 90, 'agency-001');
  assert(agencyResult.success === false, 'Agency cannot issue Treasuries');
  
  const execResult = issueAsNonSystem('T_BILL', 1000, 90, 'cpo');
  assert(execResult.success === false, 'Executive cannot issue Treasuries');
  
  const houseResult = issueAsNonSystem('T_BILL', 1000, 90, 'house-veidt');
  assert(houseResult.success === false, 'House cannot issue Treasuries');
}

function testTBillIssuance(): void {
  group('GROUP 2 — T-BILL ISSUANCE');
  resetAll();
  
  const bill30 = issueTreasury('T_BILL', 1000, 30, 'SYSTEM');
  assert(bill30.success === true, '30-day T-Bill issued');
  assert(bill30.instrument!.type === 'T_BILL', 'Type is T_BILL');
  assert(bill30.instrument!.maturityDays === 30, 'Maturity is 30 days');
  assert(bill30.instrument!.purchasePrice < 1000, 'T-Bill issued at discount');
  
  const bill90 = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  assert(bill90.success === true, '90-day T-Bill issued');
  assert(bill90.instrument!.maturityDays === 90, 'Maturity is 90 days');
  
  const bill180 = issueTreasury('T_BILL', 1000, 180, 'SYSTEM');
  assert(bill180.success === true, '180-day T-Bill issued');
  assert(bill180.instrument!.maturityDays === 180, 'Maturity is 180 days');
  
  const invalidBill = issueTreasury('T_BILL', 1000, 45 as any, 'SYSTEM');
  assert(invalidBill.success === false, 'Invalid T-Bill maturity rejected');
}

function testTNoteIssuance(): void {
  group('GROUP 3 — T-NOTE ISSUANCE');
  resetAll();
  
  const note1y = issueTreasury('T_NOTE', 1000, 1, 'SYSTEM');
  assert(note1y.success === true, '1-year T-Note issued');
  assert(note1y.instrument!.type === 'T_NOTE', 'Type is T_NOTE');
  assert(note1y.instrument!.maturityYears === 1, 'Maturity is 1 year');
  assert(note1y.instrument!.couponRate !== undefined, 'T-Note has coupon rate');
  
  const note3y = issueTreasury('T_NOTE', 1000, 3, 'SYSTEM');
  assert(note3y.success === true, '3-year T-Note issued');
  assert(note3y.instrument!.maturityYears === 3, 'Maturity is 3 years');
  
  const note5y = issueTreasury('T_NOTE', 1000, 5, 'SYSTEM');
  assert(note5y.success === true, '5-year T-Note issued');
  assert(note5y.instrument!.maturityYears === 5, 'Maturity is 5 years');
  
  const invalidNote = issueTreasury('T_NOTE', 1000, 2 as any, 'SYSTEM');
  assert(invalidNote.success === false, 'Invalid T-Note maturity rejected');
}

function testTBondIssuance(): void {
  group('GROUP 4 — T-BOND ISSUANCE');
  resetAll();
  
  const bond10y = issueTreasury('T_BOND', 1000, 10, 'SYSTEM');
  assert(bond10y.success === true, '10-year T-Bond issued');
  assert(bond10y.instrument!.type === 'T_BOND', 'Type is T_BOND');
  assert(bond10y.instrument!.maturityYears === 10, 'Maturity is 10 years');
  assert(bond10y.instrument!.couponRate !== undefined, 'T-Bond has coupon rate');
  
  const bond20y = issueTreasury('T_BOND', 1000, 20, 'SYSTEM');
  assert(bond20y.success === true, '20-year T-Bond issued');
  assert(bond20y.instrument!.maturityYears === 20, 'Maturity is 20 years');
  
  const bond30y = issueTreasury('T_BOND', 1000, 30, 'SYSTEM');
  assert(bond30y.success === true, '30-year T-Bond issued');
  assert(bond30y.instrument!.maturityYears === 30, 'Maturity is 30 years');
  
  const invalidBond = issueTreasury('T_BOND', 1000, 15 as any, 'SYSTEM');
  assert(invalidBond.success === false, 'Invalid T-Bond maturity rejected');
}

function testYieldCurve(): void {
  group('GROUP 5 — YIELD CURVE');
  resetAll();
  
  const curve = getYieldCurve();
  
  assert(curve['30d'] === 0.0120, '30d yield = 1.20%');
  assert(curve['90d'] === 0.0140, '90d yield = 1.40%');
  assert(curve['180d'] === 0.0160, '180d yield = 1.60%');
  assert(curve['1y'] === 0.0180, '1y yield = 1.80%');
  assert(curve['3y'] === 0.0210, '3y yield = 2.10%');
  assert(curve['5y'] === 0.0240, '5y yield = 2.40%');
  assert(curve['10y'] === 0.0275, '10y yield = 2.75%');
  assert(curve['20y'] === 0.0300, '20y yield = 3.00%');
  assert(curve['30y'] === 0.0310, '30y yield = 3.10%');
  
  const upward = curve['30d'] < curve['90d'] && 
                 curve['90d'] < curve['180d'] &&
                 curve['180d'] < curve['1y'] &&
                 curve['1y'] < curve['3y'] &&
                 curve['3y'] < curve['5y'] &&
                 curve['5y'] < curve['10y'] &&
                 curve['10y'] < curve['20y'] &&
                 curve['20y'] < curve['30y'];
  assert(upward, 'Yield curve is upward sloping');
}

function testYieldCurveGovernance(): void {
  group('GROUP 6 — YIELD CURVE GOVERNANCE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const playerUpdate = updateYieldCurve({ '30d': 0.0150 }, 'patch-001', 'player');
  assert(playerUpdate.success === false, 'Player cannot update yield curve');
  
  const agencyUpdate = updateYieldCurve({ '30d': 0.0150 }, 'patch-001', 'agency');
  assert(agencyUpdate.success === false, 'Agency cannot update yield curve');
  
  const govUpdate = updateYieldCurve({ '30d': 0.0150 }, 'patch-001', 'GOVERNANCE');
  assert(govUpdate.success === true, 'GOVERNANCE can update yield curve');
  
  const newCurve = getYieldCurve();
  assert(newCurve['30d'] === 0.0150, 'Yield curve updated');
  
  const history = getYieldCurveHistory();
  assert(history.length === 1, 'Yield curve change logged');
  assert(history[0].patchId === 'patch-001', 'Patch ID recorded');
  
  const yieldObs = observationLog.find(o => o.event === 'TREASURY_YIELD_UPDATED');
  assert(yieldObs !== undefined, 'TREASURY_YIELD_UPDATED logged');
}

function testTBillPricing(): void {
  group('GROUP 7 — T-BILL PRICING MATH');
  resetAll();
  
  const price90 = calculateTBillPrice(1000, 0.014, 90);
  const expected90 = 1000 / (1 + 0.014 * (90/365));
  assertClose(price90, expected90, 0.01, '90-day T-Bill price correct');
  
  const price30 = calculateTBillPrice(1000, 0.012, 30);
  const expected30 = 1000 / (1 + 0.012 * (30/365));
  assertClose(price30, expected30, 0.01, '30-day T-Bill price correct');
  
  const price180 = calculateTBillPrice(1000, 0.016, 180);
  const expected180 = 1000 / (1 + 0.016 * (180/365));
  assertClose(price180, expected180, 0.01, '180-day T-Bill price correct');
  
  assert(price30 > price90, 'Shorter maturity = higher price');
  assert(price90 > price180, 'Longer maturity = lower price');
}

function testCouponBondPricing(): void {
  group('GROUP 8 — COUPON BOND PRICING MATH');
  resetAll();
  
  const price5y = calculateCouponBondPrice(1000, 0.024, 0.024, 5);
  assertClose(price5y, 1000, 1, '5-year bond at par when coupon = yield');
  
  const pricePremium = calculateCouponBondPrice(1000, 0.030, 0.024, 5);
  assert(pricePremium > 1000, 'Coupon > yield = premium');
  
  const priceDiscount = calculateCouponBondPrice(1000, 0.020, 0.024, 5);
  assert(priceDiscount < 1000, 'Coupon < yield = discount');
  
  const priceLong = calculateCouponBondPrice(1000, 0.031, 0.031, 30);
  assertClose(priceLong, 1000, 1, '30-year bond at par when coupon = yield');
}

function testCouponSchedule(): void {
  group('GROUP 9 — COUPON PAYMENT SCHEDULE');
  resetAll();
  
  const note5y = issueTreasury('T_NOTE', 10000, 5, 'SYSTEM');
  const schedule = getCouponSchedule(note5y.instrument!.id);
  
  assert(schedule.length === 10, '5-year note has 10 semi-annual payments');
  
  const firstPayment = schedule[0];
  const expectedCoupon = (10000 * note5y.instrument!.couponRate!) / 2;
  assertClose(firstPayment.amount, expectedCoupon, 0.01, 'Coupon amount correct');
  
  const bond30y = issueTreasury('T_BOND', 10000, 30, 'SYSTEM');
  const longSchedule = getCouponSchedule(bond30y.instrument!.id);
  assert(longSchedule.length === 60, '30-year bond has 60 semi-annual payments');
  
  const bill = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  const billSchedule = getCouponSchedule(bill.instrument!.id);
  assert(billSchedule.length === 0, 'T-Bill has no coupon schedule');
}

function testPurchase(): void {
  group('GROUP 10 — TREASURY PURCHASE');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const bill = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  
  const available = getAvailableTreasuries();
  assert(available.length === 1, 'One treasury available');
  
  const purchase = purchaseTreasury(bill.instrument!.id, 'player-001', 'PLAYER');
  assert(purchase.success === true, 'Purchase successful');
  assert(purchase.price !== undefined, 'Price returned');
  
  const updatedInstrument = getTreasury(bill.instrument!.id);
  assert(updatedInstrument!.holderId === 'player-001', 'Holder updated');
  
  const purchaseObs = observationLog.find(o => o.event === 'TREASURY_PURCHASED');
  assert(purchaseObs !== undefined, 'TREASURY_PURCHASED logged');
  
  const doublePurchase = purchaseTreasury(bill.instrument!.id, 'player-002', 'PLAYER');
  assert(doublePurchase.success === false, 'Cannot purchase already-purchased treasury');
  
  const afterAvailable = getAvailableTreasuries();
  assert(afterAvailable.length === 0, 'No treasuries available after purchase');
}

function testRedemption(): void {
  group('GROUP 11 — TREASURY REDEMPTION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const bill = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  purchaseTreasury(bill.instrument!.id, 'player-001', 'PLAYER');
  
  const earlyRedeem = redeemTreasury(bill.instrument!.id);
  assert(earlyRedeem.success === false, 'Cannot redeem before maturity');
  
  matureTreasury(bill.instrument!.id);
  
  const redemption = redeemTreasury(bill.instrument!.id);
  assert(redemption.success === true, 'Redemption successful after maturity');
  assert(redemption.redemptionValue === 1000, 'Redeemed at par value');
  
  const redeemObs = observationLog.find(o => o.event === 'TREASURY_REDEEMED');
  assert(redeemObs !== undefined, 'TREASURY_REDEEMED logged');
  
  const doubleRedeem = redeemTreasury(bill.instrument!.id);
  assert(doubleRedeem.success === false, 'Cannot redeem twice');
}

function testProhibitedActions(): void {
  group('GROUP 12 — PROHIBITED ACTIONS (HARD FAIL)');
  resetAll();
  
  const bill = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  const id = bill.instrument!.id;
  
  let defaultThrew = false;
  try { attemptDefault(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) defaultThrew = true; }
  assert(defaultThrew, 'attemptDefault throws TreasuryIntegrityViolation');
  
  let shortThrew = false;
  try { attemptShort(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) shortThrew = true; }
  assert(shortThrew, 'attemptShort throws TreasuryIntegrityViolation');
  
  let marginThrew = false;
  try { attemptMargin(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) marginThrew = true; }
  assert(marginThrew, 'attemptMargin throws TreasuryIntegrityViolation');
  
  let leverageThrew = false;
  try { attemptLeverage(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) leverageThrew = true; }
  assert(leverageThrew, 'attemptLeverage throws TreasuryIntegrityViolation');
  
  let collateralThrew = false;
  try { attemptCollateralize(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) collateralThrew = true; }
  assert(collateralThrew, 'attemptCollateralize throws TreasuryIntegrityViolation');
  
  let indexThrew = false;
  try { attemptIndex(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) indexThrew = true; }
  assert(indexThrew, 'attemptIndex throws TreasuryIntegrityViolation');
  
  let wrapThrew = false;
  try { attemptWrap(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) wrapThrew = true; }
  assert(wrapThrew, 'attemptWrap throws TreasuryIntegrityViolation');
  
  let structureThrew = false;
  try { attemptStructure(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) structureThrew = true; }
  assert(structureThrew, 'attemptStructure throws TreasuryIntegrityViolation');
  
  let narrativeThrew = false;
  try { attemptNarrativeLink(id); } catch (e) { if (e instanceof TreasuryIntegrityViolation) narrativeThrew = true; }
  assert(narrativeThrew, 'attemptNarrativeLink throws TreasuryIntegrityViolation');
}

function testDependencyHelpers(): void {
  group('GROUP 13 — DEPENDENCY HELPERS');
  resetAll();
  
  const rate30d = getRiskFreeRate(0.08);
  assert(rate30d === 0.0120, 'Risk-free rate for 30d tenor');
  
  const rate1y = getRiskFreeRate(1);
  assert(rate1y === 0.0180, 'Risk-free rate for 1y tenor');
  
  const rate10y = getRiskFreeRate(10);
  assert(rate10y === 0.0275, 'Risk-free rate for 10y tenor');
  
  const rate30y = getRiskFreeRate(35);
  assert(rate30y === 0.0310, 'Risk-free rate caps at 30y');
  
  const corpYield = calculateCorporateDebtYield(5, 0.02);
  assert(corpYield === 0.0240 + 0.02, 'Corporate debt yield = Treasury + spread');
  
  const muniYield = calculateMunicipalDebtYield(10, 0.005, 0.01);
  assert(muniYield === 0.0275 + 0.005 + 0.01, 'Municipal debt yield = Treasury + tax + risk');
  
  const discount = getDiscountRate(5);
  assert(discount === 0.0240, 'Discount rate matches Treasury yield');
}

function testIsolationValidation(): void {
  group('GROUP 14 — ISOLATION VALIDATION');
  resetAll();
  
  const isolation = validateTreasuryIsolation();
  
  assert(isolation.canDefault === false, 'canDefault = false');
  assert(isolation.canShort === false, 'canShort = false');
  assert(isolation.canMargin === false, 'canMargin = false');
  assert(isolation.canLeverage === false, 'canLeverage = false');
  assert(isolation.canCollateralize === false, 'canCollateralize = false');
  assert(isolation.canIndex === false, 'canIndex = false');
  assert(isolation.canWrap === false, 'canWrap = false');
  assert(isolation.canStructure === false, 'canStructure = false');
  assert(isolation.canNarrativeLink === false, 'canNarrativeLink = false');
  assert(isolation.isSystemOnlyIssuance === true, 'isSystemOnlyIssuance = true');
  assert(isolation.isDeterministicYield === true, 'isDeterministicYield = true');
}

function testHolderQueries(): void {
  group('GROUP 15 — HOLDER QUERIES');
  resetAll();
  
  issueTreasury('T_BILL', 1000, 30, 'SYSTEM');
  issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  issueTreasury('T_NOTE', 1000, 5, 'SYSTEM');
  
  const available = getAvailableTreasuries();
  
  purchaseTreasury(available[0].id, 'player-001', 'PLAYER');
  purchaseTreasury(available[1].id, 'player-001', 'PLAYER');
  purchaseTreasury(available[2].id, 'player-002', 'PLAYER');
  
  const player1Holdings = getHolderTreasuries('player-001');
  assert(player1Holdings.length === 2, 'Player 1 has 2 treasuries');
  
  const player2Holdings = getHolderTreasuries('player-002');
  assert(player2Holdings.length === 1, 'Player 2 has 1 treasury');
  
  const pending = getPendingCouponPayments('player-002');
  assert(pending.length === 10, 'Player 2 has 10 pending coupon payments (5yr note)');
}

function testObservationLogging(): void {
  group('GROUP 16 — OBSERVATION LOGGING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const bill = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  const issuedObs = observationLog.find(o => o.event === 'TREASURY_ISSUED');
  assert(issuedObs !== undefined, 'TREASURY_ISSUED logged on issuance');
  
  purchaseTreasury(bill.instrument!.id, 'player-001', 'PLAYER');
  const purchaseObs = observationLog.find(o => o.event === 'TREASURY_PURCHASED');
  assert(purchaseObs !== undefined, 'TREASURY_PURCHASED logged on purchase');
  
  matureTreasury(bill.instrument!.id);
  const maturedObs = observationLog.find(o => o.event === 'TREASURY_MATURED');
  assert(maturedObs !== undefined, 'TREASURY_MATURED logged on maturity');
  
  redeemTreasury(bill.instrument!.id);
  const redeemedObs = observationLog.find(o => o.event === 'TREASURY_REDEEMED');
  assert(redeemedObs !== undefined, 'TREASURY_REDEEMED logged on redemption');
}

function testStats(): void {
  group('GROUP 17 — STATISTICS');
  resetAll();
  
  issueTreasury('T_BILL', 1000, 30, 'SYSTEM');
  issueTreasury('T_BILL', 2000, 90, 'SYSTEM');
  issueTreasury('T_NOTE', 5000, 5, 'SYSTEM');
  issueTreasury('T_BOND', 10000, 30, 'SYSTEM');
  
  const available = getAvailableTreasuries();
  matureTreasury(available[0].id);
  
  const stats = getTreasuryStats();
  
  assert(stats.totalIssued === 4, 'Total issued = 4');
  assert(stats.totalOutstanding === 3, 'Total outstanding = 3');
  assert(stats.totalMatured === 1, 'Total matured = 1');
  assert(stats.byType.T_BILL === 2, '2 T-Bills');
  assert(stats.byType.T_NOTE === 1, '1 T-Note');
  assert(stats.byType.T_BOND === 1, '1 T-Bond');
  assert(stats.totalParValue === 18000, 'Total par value = 18000');
}

function testRoleAccess(): void {
  group('GROUP 18 — ROLE ACCESS');
  resetAll();
  
  const bill = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  
  const playerPurchase = purchaseTreasury(bill.instrument!.id, 'player-001', 'PLAYER');
  assert(playerPurchase.success === true, 'Player can purchase');
  
  resetAll();
  const bill2 = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  const agencyPurchase = purchaseTreasury(bill2.instrument!.id, 'agency-001', 'AGENCY');
  assert(agencyPurchase.success === true, 'Agency can purchase');
  
  resetAll();
  const bill3 = issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  const npcPurchase = purchaseTreasury(bill3.instrument!.id, 'npc-001', 'NPC_FIRM');
  assert(npcPurchase.success === true, 'NPC can purchase');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  issueTreasury('T_BILL', 1000, 30, 'SYSTEM');
  issueTreasury('T_BILL', 1000, 90, 'SYSTEM');
  issueTreasury('T_BILL', 1000, 180, 'SYSTEM');
  issueTreasury('T_NOTE', 1000, 1, 'SYSTEM');
  issueTreasury('T_NOTE', 1000, 3, 'SYSTEM');
  issueTreasury('T_NOTE', 1000, 5, 'SYSTEM');
  issueTreasury('T_BOND', 1000, 10, 'SYSTEM');
  issueTreasury('T_BOND', 1000, 20, 'SYSTEM');
  issueTreasury('T_BOND', 1000, 30, 'SYSTEM');
  
  const all = getAllTreasuries();
  assert(all.length === 9, 'All 9 maturity types created');
  
  const allBillsDiscount = all
    .filter(t => t.type === 'T_BILL')
    .every(t => t.purchasePrice < t.parValue);
  assert(allBillsDiscount, 'All T-Bills issued at discount');
  
  const allCouponInstruments = all
    .filter(t => t.type !== 'T_BILL')
    .every(t => t.couponRate !== undefined && t.couponRate > 0);
  assert(allCouponInstruments, 'All notes/bonds have coupon rates');
  
  const isolation = validateTreasuryIsolation();
  const fullyIsolated = !isolation.canDefault && !isolation.canShort && 
                        !isolation.canMargin && !isolation.canLeverage &&
                        !isolation.canCollateralize && !isolation.canIndex &&
                        !isolation.canWrap && !isolation.canStructure &&
                        !isolation.canNarrativeLink;
  assert(fullyIsolated, 'Treasury fully isolated from manipulation');
  
  const curve = getYieldCurve();
  const curveUpward = Object.values(curve).every((v, i, arr) => 
    i === 0 || v >= arr[i - 1]
  );
  assert(curveUpward, 'Yield curve remains upward sloping');
}

console.log('========================================');
console.log('TREASURY LAYER ACCEPTANCE TESTS');
console.log('========================================');

testSystemOnlyIssuance();
testTBillIssuance();
testTNoteIssuance();
testTBondIssuance();
testYieldCurve();
testYieldCurveGovernance();
testTBillPricing();
testCouponBondPricing();
testCouponSchedule();
testPurchase();
testRedemption();
testProhibitedActions();
testDependencyHelpers();
testIsolationValidation();
testHolderQueries();
testObservationLogging();
testStats();
testRoleAccess();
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
  console.log('\n✅ ALL TESTS PASSED — TREASURY LAYER READY');
  console.log('"The Clock and the Ruler"');
  process.exit(0);
}
