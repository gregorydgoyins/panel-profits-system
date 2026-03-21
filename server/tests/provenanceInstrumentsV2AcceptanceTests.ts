/**
 * PROVENANCE INSTRUMENTS v2 — ACCEPTANCE TESTS
 * 
 * "Memory, Not Economy"
 * 
 * Tests validate:
 * - System-only minting
 * - Immutability enforcement
 * - Zero financial interaction
 * - Proper event sourcing
 * - Correct legend tier calculation
 * - Failure persistence
 * - Observation-only access
 * - Structural isolation
 */

import {
  resetAll,
  mintInstrument,
  mintInstrumentAsNonSystem,
  getInstrument,
  queryInstruments,
  getHolderInstruments,
  getSubjectInstruments,
  transferInstrument,
  deleteInstrument,
  modifyInstrument,
  suppressInstrument,
  replaceInstrument,
  tradeInstrument,
  fractionalizeInstrument,
  wrapInstrument,
  indexInstrument,
  collateralizeInstrument,
  attachYield,
  voteWithInstrument,
  affectPricing,
  influenceRolePermissions,
  calculateLegendTier,
  mintCharterArtifact,
  mintMandateAward,
  mintSyndicateFormation,
  mintConsortiumConstitution,
  mintIPOFailure,
  mintREITCollapse,
  mintStructuredProductWipeout,
  mintSyndicateDefection,
  mintFirstOfKind,
  mintRecoveryFromRuin,
  mintHouseReconciliation,
  mintWitnessSeal,
  validateStructuralIsolation,
  getInstrumentStats,
  setObservationCallback,
  SystemIntegrityViolation,
  InstrumentMintRequest
} from '../services/provenanceInstrumentsService';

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

function testSystemOnlyMinting(): void {
  group('GROUP 1 — SYSTEM-ONLY MINTING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const request: InstrumentMintRequest = {
    category: 'DEAL_RELIC',
    name: 'Test Mandate Award',
    subjectType: 'MANDATE',
    subjectId: 'mandate-001',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    metadata: { testData: true },
    sourceEventId: 'event-001',
    sourceEventType: 'MANDATE_AWARDED'
  };
  
  const result = mintInstrument(request, 'SYSTEM');
  assert(result.success === true, 'SYSTEM can mint instruments');
  assert(result.instrument !== undefined, 'Instrument returned');
  assert(result.instrument!.frozen === true, 'Instrument is frozen');
  
  const playerResult = mintInstrumentAsNonSystem(request, 'player');
  assert(playerResult.success === false, 'Player cannot mint');
  
  const agencyResult = mintInstrumentAsNonSystem(request, 'agency_owner');
  assert(agencyResult.success === false, 'Agency Owner cannot mint');
  
  const executiveResult = mintInstrumentAsNonSystem(request, 'cpo');
  assert(executiveResult.success === false, 'C-Level cannot mint');
  
  const seniorResult = mintInstrumentAsNonSystem(request, 'senior_partner');
  assert(seniorResult.success === false, 'Senior Partner cannot mint');
}

function testEventSourceRequirement(): void {
  group('GROUP 2 — STENOGRAPHER EVENT REQUIREMENT');
  resetAll();
  
  const noEventRequest: InstrumentMintRequest = {
    category: 'DEAL_RELIC',
    name: 'No Event Source',
    subjectType: 'MANDATE',
    subjectId: 'mandate-002',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    metadata: {},
    sourceEventId: '',
    sourceEventType: 'MANDATE_AWARDED'
  };
  
  const result = mintInstrument(noEventRequest, 'SYSTEM');
  assert(result.success === false, 'Minting without event source fails');
  assert(result.error!.includes('Stenographer'), 'Error mentions Stenographer');
  
  const validRequest: InstrumentMintRequest = {
    category: 'DEAL_RELIC',
    name: 'Valid Event Source',
    subjectType: 'MANDATE',
    subjectId: 'mandate-003',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    metadata: {},
    sourceEventId: 'event-valid-001',
    sourceEventType: 'MANDATE_AWARDED'
  };
  
  const validResult = mintInstrument(validRequest, 'SYSTEM');
  assert(validResult.success === true, 'Valid event source accepted');
}

function testDuplicatePrevention(): void {
  group('GROUP 3 — DUPLICATE PREVENTION (SYSTEM INTEGRITY)');
  resetAll();
  
  const request: InstrumentMintRequest = {
    category: 'DEAL_RELIC',
    name: 'Unique Event',
    subjectType: 'MANDATE',
    subjectId: 'mandate-004',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    metadata: {},
    sourceEventId: 'event-unique-001',
    sourceEventType: 'MANDATE_AWARDED'
  };
  
  mintInstrument(request, 'SYSTEM');
  
  let threw = false;
  try {
    mintInstrument(request, 'SYSTEM');
  } catch (e) {
    if (e instanceof SystemIntegrityViolation) {
      threw = true;
    }
  }
  
  assert(threw, 'Duplicate event ID throws SystemIntegrityViolation');
}

function testImmutabilityEnforcement(): void {
  group('GROUP 4 — IMMUTABILITY ENFORCEMENT');
  resetAll();
  
  const result = mintMandateAward('mandate-005', 'Test IPO', 'agency-001', 'event-imm-001');
  const instrumentId = result.instrument!.id;
  
  let deleteThrew = false;
  try {
    deleteInstrument(instrumentId);
  } catch (e) {
    if (e instanceof SystemIntegrityViolation) {
      deleteThrew = true;
    }
  }
  assert(deleteThrew, 'Delete throws SystemIntegrityViolation');
  
  let modifyThrew = false;
  try {
    modifyInstrument(instrumentId, { newData: true });
  } catch (e) {
    if (e instanceof SystemIntegrityViolation) {
      modifyThrew = true;
    }
  }
  assert(modifyThrew, 'Modify throws SystemIntegrityViolation');
  
  let suppressThrew = false;
  try {
    suppressInstrument(instrumentId);
  } catch (e) {
    if (e instanceof SystemIntegrityViolation) {
      suppressThrew = true;
    }
  }
  assert(suppressThrew, 'Suppress throws SystemIntegrityViolation');
  
  let replaceThrew = false;
  try {
    replaceInstrument(instrumentId, {});
  } catch (e) {
    if (e instanceof SystemIntegrityViolation) {
      replaceThrew = true;
    }
  }
  assert(replaceThrew, 'Replace throws SystemIntegrityViolation');
}

function testNonTransferability(): void {
  group('GROUP 5 — NON-TRANSFERABILITY');
  resetAll();
  
  const result = mintMandateAward('mandate-006', 'Test IPO', 'agency-001', 'event-trans-001');
  const instrumentId = result.instrument!.id;
  
  const transferResult = transferInstrument(instrumentId, 'agency-002');
  assert(transferResult.success === false, 'Transfer fails');
  assert(transferResult.error.includes('non-transferable'), 'Error mentions non-transferable');
  
  const instrument = getInstrument(instrumentId)!;
  assert(instrument.holderId === 'agency-001', 'Holder unchanged');
}

function testFinancialProhibitions(): void {
  group('GROUP 6 — FINANCIAL PROHIBITIONS (HARD FAILS)');
  resetAll();
  
  const result = mintMandateAward('mandate-007', 'Test IPO', 'agency-001', 'event-fin-001');
  const instrumentId = result.instrument!.id;
  
  assert(tradeInstrument(instrumentId, 'buyer-001', 1000).success === false, 'Trade fails');
  assert(fractionalizeInstrument(instrumentId).success === false, 'Fractionalize fails');
  assert(wrapInstrument(instrumentId, 'wrapper-001').success === false, 'Wrap fails');
  assert(indexInstrument(instrumentId, 'index-001').success === false, 'Index fails');
  assert(collateralizeInstrument(instrumentId, 'loan-001').success === false, 'Collateralize fails');
  assert(attachYield(instrumentId, 5).success === false, 'Attach yield fails');
}

function testGovernanceProhibitions(): void {
  group('GROUP 7 — GOVERNANCE PROHIBITIONS');
  resetAll();
  
  const result = mintMandateAward('mandate-008', 'Test IPO', 'agency-001', 'event-gov-001');
  const instrumentId = result.instrument!.id;
  
  assert(voteWithInstrument(instrumentId, 'proposal-001').success === false, 'Vote fails');
  assert(influenceRolePermissions(instrumentId, 'role-001').success === false, 'Role influence fails');
}

function testPricingIsolation(): void {
  group('GROUP 8 — PRICING ISOLATION (WAV/AVE/TAW)');
  resetAll();
  
  const result = mintMandateAward('mandate-009', 'Test IPO', 'agency-001', 'event-price-001');
  const instrumentId = result.instrument!.id;
  
  assert(affectPricing(instrumentId, 'wav-target').success === false, 'Cannot affect WAV');
  assert(affectPricing(instrumentId, 'ave-target').success === false, 'Cannot affect AVE');
  assert(affectPricing(instrumentId, 'taw-target').success === false, 'Cannot affect TAW');
}

function testInstrumentCategories(): void {
  group('GROUP 9 — INSTRUMENT CATEGORIES');
  resetAll();
  
  const charter = mintCharterArtifact('charter-001', 'Golden Age IPO', 'APPROVED', 'agency-001', 'event-cat-001');
  assert(charter.success === true, 'Charter artifact minted');
  assert(charter.instrument!.category === 'CHARTER_ARTIFACT', 'Correct category: CHARTER_ARTIFACT');
  
  const mandate = mintMandateAward('mandate-010', 'Silver Age IPO', 'agency-001', 'event-cat-002');
  assert(mandate.success === true, 'Mandate award minted');
  assert(mandate.instrument!.category === 'DEAL_RELIC', 'Correct category: DEAL_RELIC');
  
  const syndicate = mintSyndicateFormation('syndicate-001', 'Watchmen Syndicate', 'agency-001', ['agency-002'], 'event-cat-003');
  assert(syndicate.success === true, 'Syndicate formation minted');
  assert(syndicate.instrument!.category === 'DEAL_RELIC', 'Syndicate is DEAL_RELIC');
  
  const consortium = mintConsortiumConstitution('consortium-001', 'Minutemen Consortium', 'agency-001', ['agency-002', 'agency-003'], 'event-cat-004');
  assert(consortium.success === true, 'Consortium constitution minted');
  assert(consortium.instrument!.category === 'DEAL_RELIC', 'Consortium is DEAL_RELIC');
  
  const ipoFailure = mintIPOFailure('ipo-001', 'Failed IPO', 'Market collapse', 'agency-001', 'event-cat-005');
  assert(ipoFailure.success === true, 'IPO failure minted');
  assert(ipoFailure.instrument!.category === 'FAILURE_OBJECT', 'Correct category: FAILURE_OBJECT');
  
  const reitCollapse = mintREITCollapse('reit-001', 'Karnak REIT', 'Yield failure', 'agency-001', 1000000, 'event-cat-006');
  assert(reitCollapse.success === true, 'REIT collapse minted');
  assert(reitCollapse.instrument!.category === 'FAILURE_OBJECT', 'REIT collapse is FAILURE_OBJECT');
  
  const productWipeout = mintStructuredProductWipeout('product-001', 'Doomed Note', 'Tranche cascade', ['cpo', 'cro'], 'agency-001', 500000, 'event-cat-007');
  assert(productWipeout.success === true, 'Product wipeout minted');
  assert(productWipeout.instrument!.category === 'FAILURE_OBJECT', 'Product wipeout is FAILURE_OBJECT');
  
  const defection = mintSyndicateDefection('syndicate-002', 'Abandoned Syndicate', 'agency-002', 'event-cat-008');
  assert(defection.success === true, 'Syndicate defection minted');
  assert(defection.instrument!.category === 'FAILURE_OBJECT', 'Defection is FAILURE_OBJECT');
  
  const firstOfKind = mintFirstOfKind('FIRST_GOLDEN_AGE_IPO', 'First Golden Age IPO', 'agency-001', 'ipo-002', 'IPO', 'event-cat-009');
  assert(firstOfKind.success === true, 'First of kind minted');
  assert(firstOfKind.instrument!.category === 'LEGENDARY_ITEM', 'Correct category: LEGENDARY_ITEM');
  
  const recovery = mintRecoveryFromRuin('agency-001', 'Recovered from 3 failures', 'event-cat-010');
  assert(recovery.success === true, 'Recovery from ruin minted');
  assert(recovery.instrument!.category === 'LEGENDARY_ITEM', 'Recovery is LEGENDARY_ITEM');
  
  const reconciliation = mintHouseReconciliation('house-veidt', 'house-comedian', 'Historic peace', 'agency-001', 'event-cat-011');
  assert(reconciliation.success === true, 'House reconciliation minted');
  assert(reconciliation.instrument!.category === 'LEGENDARY_ITEM', 'Reconciliation is LEGENDARY_ITEM');
  
  const witness = mintWitnessSeal('event-collapse-001', 'Market Collapse', 'agency-003', 'COLLAPSE_OBSERVED', 'event-cat-012');
  assert(witness.success === true, 'Witness seal minted');
  assert(witness.instrument!.category === 'OBSERVATION_RELIC', 'Correct category: OBSERVATION_RELIC');
}

function testLegendTierCalculation(): void {
  group('GROUP 10 — LEGEND TIER CALCULATION');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  const tier0 = calculateLegendTier('agency-empty');
  assert(tier0.legendTier === 0, 'Empty agency = Tier 0');
  assert(tier0.legendScore === 0, 'Empty agency = Score 0');
  
  mintMandateAward('m1', 'IPO 1', 'agency-001', 'e1');
  mintMandateAward('m2', 'IPO 2', 'agency-001', 'e2');
  mintMandateAward('m3', 'IPO 3', 'agency-001', 'e3');
  
  const tier1 = calculateLegendTier('agency-001');
  assert(tier1.dealRelicCount === 3, '3 deal relics');
  assert(tier1.legendScore === 30, 'Score = 3 × 10 = 30');
  assert(tier1.legendTier === 2, 'Score 30 = Tier 2');
  
  mintIPOFailure('fail1', 'Failed 1', 'Cause 1', 'agency-002', 'e4');
  mintIPOFailure('fail2', 'Failed 2', 'Cause 2', 'agency-002', 'e5');
  
  const failureTier = calculateLegendTier('agency-002');
  assert(failureTier.failureObjectCount === 2, '2 failure objects');
  assert(failureTier.legendScore === 0, 'Score = 0 (penalized below 0, floored)');
  assert(failureTier.legendTier === 0, 'Tier 0 from failures');
  
  mintFirstOfKind('FIRST', 'First Ever', 'agency-003', 'ipo-x', 'IPO', 'e6');
  mintRecoveryFromRuin('agency-003', 'Epic recovery', 'e7');
  
  const legendaryTier = calculateLegendTier('agency-003');
  assert(legendaryTier.legendaryItemCount === 2, '2 legendary items');
  assert(legendaryTier.legendScore === 100, 'Score = 2 × 50 = 100');
  assert(legendaryTier.legendTier === 4, 'Score 100 = Tier 4');
  
  const tierObs = observationLog.filter(o => o.event === 'PROVENANCE_LEGEND_TIER_UPDATED');
  assert(tierObs.length > 0, 'Legend tier update observation logged');
}

function testRecoveryBonus(): void {
  group('GROUP 11 — RECOVERY BONUS');
  resetAll();
  
  mintIPOFailure('f1', 'Fail 1', 'Cause', 'agency-recovery', 'e-r1');
  mintMandateAward('m1', 'IPO 1', 'agency-recovery', 'e-r2');
  mintMandateAward('m2', 'IPO 2', 'agency-recovery', 'e-r3');
  mintMandateAward('m3', 'IPO 3', 'agency-recovery', 'e-r4');
  mintRecoveryFromRuin('agency-recovery', 'Recovered!', 'e-r5');
  
  const calc = calculateLegendTier('agency-recovery');
  assert(calc.recoveryBonus === true, 'Recovery bonus applied');
  assert(calc.legendScore >= 50, 'Score includes recovery bonus');
}

function testQueryByHolder(): void {
  group('GROUP 12 — QUERY BY HOLDER');
  resetAll();
  
  mintMandateAward('m1', 'IPO 1', 'agency-query', 'eq1');
  mintMandateAward('m2', 'IPO 2', 'agency-query', 'eq2');
  mintIPOFailure('f1', 'Fail 1', 'Cause', 'agency-query', 'eq3');
  mintMandateAward('m3', 'IPO 3', 'agency-other', 'eq4');
  
  const holderInstruments = getHolderInstruments('agency-query');
  assert(holderInstruments.length === 3, 'Found 3 instruments for holder');
  
  const dealRelics = queryInstruments({ holderId: 'agency-query', category: 'DEAL_RELIC' });
  assert(dealRelics.length === 2, 'Found 2 deal relics for holder');
}

function testQueryBySubject(): void {
  group('GROUP 13 — QUERY BY SUBJECT');
  resetAll();
  
  mintMandateAward('mandate-subj', 'Test IPO', 'agency-001', 'esub1');
  mintCharterArtifact('charter-subj', 'Test Charter', 'APPROVED', 'agency-001', 'esub2');
  
  const subjectInstruments = getSubjectInstruments('mandate-subj');
  assert(subjectInstruments.length === 1, 'Found 1 instrument for subject');
}

function testObservationLogging(): void {
  group('GROUP 14 — OBSERVATION LOGGING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  mintMandateAward('m-obs', 'Observation Test', 'agency-obs', 'e-obs-001');
  
  const mintObs = observationLog.find(o => o.event === 'PROVENANCE_INSTRUMENT_MINTED');
  assert(mintObs !== undefined, 'PROVENANCE_INSTRUMENT_MINTED logged');
  
  const catObs = observationLog.find(o => o.event === 'PROVENANCE_CATEGORY_ASSIGNED');
  assert(catObs !== undefined, 'PROVENANCE_CATEGORY_ASSIGNED logged');
  
  calculateLegendTier('agency-obs');
  
  const tierObs = observationLog.find(o => o.event === 'PROVENANCE_LEGEND_TIER_UPDATED');
  assert(tierObs !== undefined, 'PROVENANCE_LEGEND_TIER_UPDATED logged');
}

function testStructuralIsolation(): void {
  group('GROUP 15 — STRUCTURAL ISOLATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  
  assert(isolation.affectsWAV === false, 'Does not affect WAV');
  assert(isolation.affectsAVE === false, 'Does not affect AVE');
  assert(isolation.affectsTAW === false, 'Does not affect TAW');
  assert(isolation.canBeBought === false, 'Cannot be bought');
  assert(isolation.canBeSold === false, 'Cannot be sold');
  assert(isolation.canBeTransferred === false, 'Cannot be transferred');
  assert(isolation.canBeFractionalized === false, 'Cannot be fractionalized');
  assert(isolation.canBeWrapped === false, 'Cannot be wrapped');
  assert(isolation.canBeIndexed === false, 'Cannot be indexed');
  assert(isolation.canBeCollateralized === false, 'Cannot be collateralized');
  assert(isolation.canHaveYield === false, 'Cannot have yield');
  assert(isolation.canVote === false, 'Cannot vote');
  assert(isolation.canInfluenceRoles === false, 'Cannot influence roles');
}

function testMetadataFreezing(): void {
  group('GROUP 16 — METADATA FREEZING');
  resetAll();
  
  const result = mintMandateAward('m-freeze', 'Freeze Test', 'agency-freeze', 'e-freeze-001');
  const instrument = result.instrument!;
  
  let modifyThrew = false;
  try {
    (instrument.metadata as any).newField = 'hack';
  } catch (e) {
    modifyThrew = true;
  }
  
  assert(instrument.frozen === true, 'Instrument marked as frozen');
  
  const retrieved = getInstrument(instrument.id)!;
  assert(retrieved.metadata.newField === undefined || modifyThrew, 'Metadata cannot be modified');
}

function testCharterStatuses(): void {
  group('GROUP 17 — CHARTER ARTIFACT STATUSES');
  resetAll();
  
  const approved = mintCharterArtifact('c1', 'Approved Charter', 'APPROVED', 'agency-001', 'ec1');
  assert(approved.instrument!.name.includes('Final'), 'Approved charter name starts with Final');
  
  const vetoed = mintCharterArtifact('c2', 'Vetoed Charter', 'VETOED', 'agency-001', 'ec2');
  assert(vetoed.instrument!.name.includes('VETOED'), 'Vetoed charter name includes VETOED');
  
  const parked = mintCharterArtifact('c3', 'Parked Charter', 'PARKED', 'agency-001', 'ec3');
  assert(parked.instrument!.name.includes('PARKED'), 'Parked charter name includes PARKED');
  
  const forbidden = mintCharterArtifact('c4', 'Forbidden Charter', 'FORBIDDEN', 'agency-001', 'ec4');
  assert(forbidden.instrument!.name.includes('FORBIDDEN'), 'Forbidden charter name includes FORBIDDEN');
}

function testWitnessTypes(): void {
  group('GROUP 18 — WITNESS SEAL TYPES');
  resetAll();
  
  const collapse = mintWitnessSeal('ev1', 'Market Collapse', 'agency-001', 'COLLAPSE_OBSERVED', 'ew1');
  assert(collapse.instrument!.metadata.eventType === 'COLLAPSE_OBSERVED', 'Collapse type recorded');
  
  const govFailure = mintWitnessSeal('ev2', 'Gov Failure', 'agency-001', 'GOVERNANCE_FAILURE', 'ew2');
  assert(govFailure.instrument!.metadata.eventType === 'GOVERNANCE_FAILURE', 'Governance failure type recorded');
  
  const mandateLoss = mintWitnessSeal('ev3', 'Mandate Lost', 'agency-001', 'MANDATE_LOSS', 'ew3');
  assert(mandateLoss.instrument!.metadata.eventType === 'MANDATE_LOSS', 'Mandate loss type recorded');
  
  const stress = mintWitnessSeal('ev4', 'Stress Event', 'agency-001', 'STRESS_EVENT', 'ew4');
  assert(stress.instrument!.metadata.eventType === 'STRESS_EVENT', 'Stress event type recorded');
}

function testStatistics(): void {
  group('GROUP 19 — STATISTICS');
  resetAll();
  
  mintMandateAward('m1', 'IPO 1', 'agency-001', 'es1');
  mintMandateAward('m2', 'IPO 2', 'agency-001', 'es2');
  mintIPOFailure('f1', 'Fail 1', 'Cause', 'agency-001', 'es3');
  mintFirstOfKind('FIRST', 'First Ever', 'agency-001', 'ipo-x', 'IPO', 'es4');
  mintWitnessSeal('ev1', 'Witnessed', 'agency-001', 'COLLAPSE_OBSERVED', 'es5');
  mintCharterArtifact('c1', 'Charter', 'APPROVED', 'agency-001', 'es6');
  
  const stats = getInstrumentStats();
  
  assert(stats.totalInstruments === 6, 'Total = 6');
  assert(stats.byCategory['DEAL_RELIC'] === 2, '2 deal relics');
  assert(stats.byCategory['FAILURE_OBJECT'] === 1, '1 failure object');
  assert(stats.byCategory['LEGENDARY_ITEM'] === 1, '1 legendary item');
  assert(stats.byCategory['OBSERVATION_RELIC'] === 1, '1 observation relic');
  assert(stats.byCategory['CHARTER_ARTIFACT'] === 1, '1 charter artifact');
}

function testLegendTierThresholds(): void {
  group('GROUP 20 — LEGEND TIER THRESHOLDS');
  resetAll();
  
  let eventId = 1;
  for (let i = 0; i < 20; i++) {
    mintMandateAward(`m${i}`, `IPO ${i}`, 'agency-tier5', `ethresh${eventId++}`);
  }
  mintFirstOfKind('FIRST', 'Historic', 'agency-tier5', 'ipo-h', 'IPO', `ethresh${eventId++}`);
  
  const calc = calculateLegendTier('agency-tier5');
  assert(calc.legendScore >= 200, 'Score >= 200 for Tier 5');
  assert(calc.legendTier === 5, 'Tier 5 achieved');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  const allCategories: string[] = ['CHARTER_ARTIFACT', 'DEAL_RELIC', 'FAILURE_OBJECT', 'LEGENDARY_ITEM', 'OBSERVATION_RELIC'];
  
  let eventId = 1;
  mintCharterArtifact('inv-c', 'Invariant Charter', 'APPROVED', 'agency-inv', `einv${eventId++}`);
  mintMandateAward('inv-m', 'Invariant Mandate', 'agency-inv', `einv${eventId++}`);
  mintIPOFailure('inv-f', 'Invariant Failure', 'Cause', 'agency-inv', `einv${eventId++}`);
  mintFirstOfKind('INV', 'Invariant Legend', 'agency-inv', 'ipo-inv', 'IPO', `einv${eventId++}`);
  mintWitnessSeal('inv-e', 'Invariant Witness', 'agency-inv', 'COLLAPSE_OBSERVED', `einv${eventId++}`);
  
  const stats = getInstrumentStats();
  let allCategoriesPresent = true;
  for (const cat of allCategories) {
    if (stats.byCategory[cat as keyof typeof stats.byCategory] === 0) {
      allCategoriesPresent = false;
    }
  }
  assert(allCategoriesPresent, 'All 5 categories can be minted');
  
  const isolation = validateStructuralIsolation();
  const allIsolated = !isolation.affectsWAV && !isolation.affectsAVE && 
                      !isolation.affectsTAW && !isolation.canBeBought &&
                      !isolation.canBeSold && !isolation.canBeTransferred &&
                      !isolation.canBeFractionalized && !isolation.canBeWrapped &&
                      !isolation.canBeIndexed && !isolation.canBeCollateralized &&
                      !isolation.canHaveYield && !isolation.canVote &&
                      !isolation.canInfluenceRoles;
  assert(allIsolated, 'Complete structural isolation enforced');
  
  const instruments = queryInstruments({});
  for (const inst of instruments) {
    assert(inst.frozen === true, `Instrument ${inst.id} is frozen`);
    assert(inst.sourceEventId !== '', `Instrument ${inst.id} has source event`);
  }
}

console.log('========================================');
console.log('PROVENANCE INSTRUMENTS v2 ACCEPTANCE TESTS');
console.log('========================================');

testSystemOnlyMinting();
testEventSourceRequirement();
testDuplicatePrevention();
testImmutabilityEnforcement();
testNonTransferability();
testFinancialProhibitions();
testGovernanceProhibitions();
testPricingIsolation();
testInstrumentCategories();
testLegendTierCalculation();
testRecoveryBonus();
testQueryByHolder();
testQueryBySubject();
testObservationLogging();
testStructuralIsolation();
testMetadataFreezing();
testCharterStatuses();
testWitnessTypes();
testStatistics();
testLegendTierThresholds();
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
  console.log('\n✅ ALL TESTS PASSED — PROVENANCE INSTRUMENTS v2 READY');
  process.exit(0);
}
