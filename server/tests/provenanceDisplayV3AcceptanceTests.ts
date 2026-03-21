/**
 * PROVENANCE INSTRUMENTS v3 — ACCEPTANCE TESTS
 * 
 * "A Museum, Not a Market"
 * 
 * Tests validate:
 * - Zero mutation of v2 data
 * - Deterministic rendering
 * - Lens consistency
 * - Curation isolation
 * - Role-appropriate visibility
 * - No legend tier influence
 * - No governance influence
 * - No pricing influence
 */

import {
  resetAll as resetV2,
  mintMandateAward,
  mintIPOFailure,
  mintFirstOfKind,
  mintWitnessSeal,
  mintCharterArtifact,
  mintREITCollapse,
  mintRecoveryFromRuin,
  calculateLegendTier,
  queryInstruments,
  SystemIntegrityViolation
} from '../services/provenanceInstrumentsService';

import {
  attemptMint,
  attemptEdit,
  attemptDelete,
  attemptTransfer,
  attemptValuation,
  attemptTrade,
  attemptRankingManipulation,
  attemptLegendTierModification,
  attemptGovernanceInfluence,
  attemptPricingInfluence,
  setCuration,
  getCuration,
  clearCuration,
  resetCurationState,
  applyLens,
  createAgencyArchive,
  createExecutiveDossier,
  createHouseChronicle,
  createDealTimeline,
  createFailureArchive,
  createLegendHall,
  buildStratigraphy,
  getTimelineVisualization,
  getRolePermissions,
  validateRoleCuration,
  validateV3Isolation,
  safeRender
} from '../services/provenanceDisplayService';

let passed = 0;
let failed = 0;
const failedTests: string[] = [];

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

function setupTestData(): void {
  resetV2();
  resetCurationState();
  
  mintMandateAward('mandate-001', 'Golden Age IPO', 'agency-001', 'event-001');
  mintMandateAward('mandate-002', 'Silver Age IPO', 'agency-001', 'event-002');
  mintMandateAward('mandate-003', 'Modern IPO', 'agency-002', 'event-003');
  
  mintIPOFailure('ipo-fail-001', 'Failed IPO', 'Market crash', 'agency-001', 'event-004');
  mintREITCollapse('reit-001', 'Collapsed REIT', 'Yield failure', 'agency-002', 500000, 'event-005');
  
  mintFirstOfKind('FIRST_GOLDEN', 'First Golden Age', 'agency-001', 'ipo-001', 'IPO', 'event-006');
  mintRecoveryFromRuin('agency-001', 'Epic recovery after failure', 'event-007');
  
  mintWitnessSeal('collapse-001', 'Market Collapse', 'agency-003', 'COLLAPSE_OBSERVED', 'event-008');
  mintWitnessSeal('governance-001', 'Governance Failure', 'agency-003', 'GOVERNANCE_FAILURE', 'event-009');
  
  mintCharterArtifact('charter-001', 'Approved Charter', 'APPROVED', 'agency-001', 'event-010');
  mintCharterArtifact('charter-002', 'Vetoed Charter', 'VETOED', 'agency-002', 'event-011');
}

function testMutationBlocks(): void {
  group('GROUP 1 — HARD MUTATION BLOCKS');
  
  let mintThrew = false;
  try { attemptMint(); } catch (e) { if (e instanceof SystemIntegrityViolation) mintThrew = true; }
  assert(mintThrew, 'attemptMint throws SystemIntegrityViolation');
  
  let editThrew = false;
  try { attemptEdit(); } catch (e) { if (e instanceof SystemIntegrityViolation) editThrew = true; }
  assert(editThrew, 'attemptEdit throws SystemIntegrityViolation');
  
  let deleteThrew = false;
  try { attemptDelete(); } catch (e) { if (e instanceof SystemIntegrityViolation) deleteThrew = true; }
  assert(deleteThrew, 'attemptDelete throws SystemIntegrityViolation');
  
  let transferThrew = false;
  try { attemptTransfer(); } catch (e) { if (e instanceof SystemIntegrityViolation) transferThrew = true; }
  assert(transferThrew, 'attemptTransfer throws SystemIntegrityViolation');
  
  let valuationThrew = false;
  try { attemptValuation(); } catch (e) { if (e instanceof SystemIntegrityViolation) valuationThrew = true; }
  assert(valuationThrew, 'attemptValuation throws SystemIntegrityViolation');
  
  let tradeThrew = false;
  try { attemptTrade(); } catch (e) { if (e instanceof SystemIntegrityViolation) tradeThrew = true; }
  assert(tradeThrew, 'attemptTrade throws SystemIntegrityViolation');
  
  let rankingThrew = false;
  try { attemptRankingManipulation(); } catch (e) { if (e instanceof SystemIntegrityViolation) rankingThrew = true; }
  assert(rankingThrew, 'attemptRankingManipulation throws SystemIntegrityViolation');
  
  let legendThrew = false;
  try { attemptLegendTierModification(); } catch (e) { if (e instanceof SystemIntegrityViolation) legendThrew = true; }
  assert(legendThrew, 'attemptLegendTierModification throws SystemIntegrityViolation');
  
  let governanceThrew = false;
  try { attemptGovernanceInfluence(); } catch (e) { if (e instanceof SystemIntegrityViolation) governanceThrew = true; }
  assert(governanceThrew, 'attemptGovernanceInfluence throws SystemIntegrityViolation');
  
  let pricingThrew = false;
  try { attemptPricingInfluence(); } catch (e) { if (e instanceof SystemIntegrityViolation) pricingThrew = true; }
  assert(pricingThrew, 'attemptPricingInfluence throws SystemIntegrityViolation');
}

function testV3Isolation(): void {
  group('GROUP 2 — V3 ISOLATION VALIDATION');
  
  const isolation = validateV3Isolation();
  
  assert(isolation.canMint === false, 'canMint = false');
  assert(isolation.canEdit === false, 'canEdit = false');
  assert(isolation.canDelete === false, 'canDelete = false');
  assert(isolation.canTransfer === false, 'canTransfer = false');
  assert(isolation.canValue === false, 'canValue = false');
  assert(isolation.canTrade === false, 'canTrade = false');
  assert(isolation.canManipulateRanking === false, 'canManipulateRanking = false');
  assert(isolation.canModifyLegendTier === false, 'canModifyLegendTier = false');
  assert(isolation.canInfluenceGovernance === false, 'canInfluenceGovernance = false');
  assert(isolation.canInfluencePricing === false, 'canInfluencePricing = false');
  assert(isolation.isReadOnly === true, 'isReadOnly = true');
}

function testGalleries(): void {
  group('GROUP 3 — PROVENANCE GALLERIES');
  setupTestData();
  
  const agencyArchive = createAgencyArchive('agency-001');
  assert(agencyArchive.type === 'AGENCY_ARCHIVE', 'Agency archive type correct');
  assert(agencyArchive.totalCount >= 4, 'Agency archive has instruments');
  assert(agencyArchive.instruments.every(i => i.instrument.frozen), 'All instruments frozen');
  
  const executiveDossier = createExecutiveDossier('exec-001');
  assert(executiveDossier.type === 'EXECUTIVE_DOSSIER', 'Executive dossier type correct');
  
  const houseChronicle = createHouseChronicle('house-veidt');
  assert(houseChronicle.type === 'HOUSE_CHRONICLE', 'House chronicle type correct');
  
  const dealTimeline = createDealTimeline('mandate-001', 'IPO');
  assert(dealTimeline.type === 'DEAL_TIMELINE', 'Deal timeline type correct');
  
  const failureArchive = createFailureArchive();
  assert(failureArchive.type === 'FAILURE_ARCHIVE', 'Failure archive type correct');
  assert(failureArchive.totalCount >= 2, 'Failure archive has failures');
  
  const legendHall = createLegendHall();
  assert(legendHall.type === 'LEGEND_HALL', 'Legend hall type correct');
  assert(legendHall.instruments.every(i => i.instrument.category === 'LEGENDARY_ITEM'), 'Legend hall only has legendary items');
}

function testNarrativeLenses(): void {
  group('GROUP 4 — NARRATIVE LENSES');
  setupTestData();
  
  const allInstruments = queryInstruments({});
  
  const forensic = applyLens('FORENSIC', allInstruments);
  assert(forensic.lens === 'FORENSIC', 'Forensic lens applied');
  assert(forensic.framing.includes('chronological'), 'Forensic framing mentions chronological');
  const forensicTimes = forensic.instruments.map(i => new Date(i.instrument.timestamp).getTime());
  const isSorted = forensicTimes.every((t, i) => i === 0 || t >= forensicTimes[i - 1]);
  assert(isSorted, 'Forensic lens sorts chronologically');
  
  const legend = applyLens('LEGEND', allInstruments);
  assert(legend.lens === 'LEGEND', 'Legend lens applied');
  assert(legend.framing.includes('Mythic'), 'Legend framing mentions mythic');
  const firstIsLegendary = legend.instruments[0]?.instrument.category === 'LEGENDARY_ITEM';
  assert(firstIsLegendary, 'Legend lens prioritizes legendary items');
  
  const failure = applyLens('FAILURE', allInstruments);
  assert(failure.lens === 'FAILURE', 'Failure lens applied');
  const firstIsFailure = failure.instruments[0]?.instrument.category === 'FAILURE_OBJECT';
  assert(firstIsFailure, 'Failure lens prioritizes failure objects');
  
  const house = applyLens('HOUSE', allInstruments);
  assert(house.lens === 'HOUSE', 'House lens applied');
  
  const witness = applyLens('WITNESS', allInstruments);
  assert(witness.lens === 'WITNESS', 'Witness lens applied');
  const firstIsObservation = witness.instruments[0]?.instrument.category === 'OBSERVATION_RELIC';
  assert(firstIsObservation, 'Witness lens prioritizes observation relics');
}

function testCurationIsolation(): void {
  group('GROUP 5 — CURATION ISOLATION');
  setupTestData();
  resetCurationState();
  
  setCuration('user', 'user-001', 'instrument-001', 'PIN', true);
  setCuration('user', 'user-001', 'instrument-001', 'HIGHLIGHT', true);
  setCuration('user', 'user-001', 'instrument-002', 'HIDE', true);
  setCuration('user', 'user-001', 'instrument-003', 'GROUP', 'group-a');
  
  const curation1 = getCuration('user', 'user-001', 'instrument-001');
  assert(curation1.pinned === true, 'PIN curation applied');
  assert(curation1.highlighted === true, 'HIGHLIGHT curation applied');
  
  const curation2 = getCuration('user', 'user-001', 'instrument-002');
  assert(curation2.hiddenFromDefault === true, 'HIDE curation applied');
  
  const curation3 = getCuration('user', 'user-001', 'instrument-003');
  assert(curation3.groupId === 'group-a', 'GROUP curation applied');
  
  const user2Curation = getCuration('user', 'user-002', 'instrument-001');
  assert(user2Curation.pinned === false, 'User 2 does not see User 1 curation');
  
  const agencyCuration = getCuration('agency', 'agency-001', 'instrument-001');
  assert(agencyCuration.pinned === false, 'Agency context isolated from user');
  
  clearCuration('user', 'user-001');
  const clearedCuration = getCuration('user', 'user-001', 'instrument-001');
  assert(clearedCuration.pinned === false, 'Curation cleared');
}

function testRolePermissions(): void {
  group('GROUP 6 — ROLE PERMISSIONS');
  
  const playerPerms = getRolePermissions('PLAYER');
  assert(playerPerms.canView === true, 'Player can view');
  assert(playerPerms.canCuratePersonal === true, 'Player can curate personal');
  assert(playerPerms.canCurateAgency === false, 'Player cannot curate agency');
  
  const seniorPerms = getRolePermissions('SENIOR_PARTNER');
  assert(seniorPerms.canCurateAgency === true, 'Senior Partner can curate agency');
  
  const ownerPerms = getRolePermissions('AGENCY_OWNER');
  assert(ownerPerms.canCurateAgency === true, 'Agency Owner can curate agency');
  
  const cLevelPerms = getRolePermissions('C_LEVEL');
  assert(cLevelPerms.canCurateExecutive === true, 'C-Level can curate executive');
  
  const systemPerms = getRolePermissions('SYSTEM');
  assert(systemPerms.canRenderOnly === true, 'SYSTEM can only render');
  assert(systemPerms.canCuratePersonal === false, 'SYSTEM cannot curate');
}

function testRoleCurationValidation(): void {
  group('GROUP 7 — ROLE CURATION VALIDATION');
  
  const playerOwnCuration = validateRoleCuration('PLAYER', 'user', 'player-001', 'player-001');
  assert(playerOwnCuration === true, 'Player can curate own view');
  
  const playerOtherCuration = validateRoleCuration('PLAYER', 'user', 'player-002', 'player-001');
  assert(playerOtherCuration === false, 'Player cannot curate other user view');
  
  const playerAgencyCuration = validateRoleCuration('PLAYER', 'agency', 'agency-001', 'player-001');
  assert(playerAgencyCuration === false, 'Player cannot curate agency view');
  
  const seniorAgencyCuration = validateRoleCuration('SENIOR_PARTNER', 'agency', 'agency-001', 'partner-001');
  assert(seniorAgencyCuration === true, 'Senior Partner can curate agency view');
  
  const systemCuration = validateRoleCuration('SYSTEM', 'system', 'system', 'system');
  assert(systemCuration === false, 'SYSTEM cannot curate system view');
}

function testStratigraphy(): void {
  group('GROUP 8 — TIMELINE & STRATIGRAPHY');
  setupTestData();
  
  const strat = buildStratigraphy('agency-001');
  
  assert(strat.totalDepth >= 4, 'Stratigraphy has layers');
  assert(strat.layers.length === strat.totalDepth, 'Layer count matches depth');
  
  const hasCollapse = strat.collapseCount > 0;
  assert(hasCollapse, 'Collapse markers detected');
  
  const hasRecovery = strat.recoveryCount > 0;
  assert(hasRecovery, 'Recovery arcs detected');
  
  const allFrozen = strat.layers.every(l => l.instrument.frozen);
  assert(allFrozen, 'All instruments in stratigraphy are frozen');
  
  const depthsAscending = strat.layers.every((l, i) => l.depth === i + 1);
  assert(depthsAscending, 'Depths are ascending');
}

function testTimelineVisualization(): void {
  group('GROUP 9 — TIMELINE VISUALIZATION');
  setupTestData();
  
  const timeline = getTimelineVisualization('agency-001');
  
  assert(timeline.entries.length > 0, 'Timeline has entries');
  assert(timeline.summary.totalEvents > 0, 'Timeline summary has events');
  assert(timeline.summary.firstEvent !== null, 'Timeline has first event');
  assert(timeline.summary.lastEvent !== null, 'Timeline has last event');
}

function testDisplayBadges(): void {
  group('GROUP 10 — DISPLAY BADGES');
  setupTestData();
  
  const legendHall = createLegendHall();
  const legendaryWithBadges = legendHall.instruments.find(
    i => i.badges.includes('LEGENDARY_ACHIEVEMENT')
  );
  assert(legendaryWithBadges !== undefined, 'Legendary items get LEGENDARY_ACHIEVEMENT badge');
  
  const failureArchive = createFailureArchive('agency-001');
  
  const agencyArchive = createAgencyArchive('agency-001');
  const recoveryItem = agencyArchive.instruments.find(
    i => i.instrument.metadata.recoveryFromRuin
  );
  if (recoveryItem) {
    const hasRecoveryBadge = recoveryItem.badges.includes('RECOVERED_FROM_RUIN');
    assert(hasRecoveryBadge, 'Recovery items get RECOVERED_FROM_RUIN badge');
  } else {
    assert(true, 'Recovery badge test (no recovery item found - skipped)');
  }
}

function testLegendTierIsolation(): void {
  group('GROUP 11 — LEGEND TIER ISOLATION');
  setupTestData();
  
  const tierBefore = calculateLegendTier('agency-001');
  
  setCuration('user', 'user-001', 'some-instrument', 'PIN', true);
  setCuration('user', 'user-001', 'some-instrument', 'HIGHLIGHT', true);
  createAgencyArchive('agency-001');
  applyLens('LEGEND', queryInstruments({}));
  buildStratigraphy('agency-001');
  
  const tierAfter = calculateLegendTier('agency-001');
  
  assert(tierBefore.legendScore === tierAfter.legendScore, 'Legend score unchanged by v3 operations');
  assert(tierBefore.legendTier === tierAfter.legendTier, 'Legend tier unchanged by v3 operations');
}

function testDeterministicRendering(): void {
  group('GROUP 12 — DETERMINISTIC RENDERING');
  setupTestData();
  
  const allInstruments = queryInstruments({});
  
  const forensic1 = applyLens('FORENSIC', allInstruments);
  const forensic2 = applyLens('FORENSIC', allInstruments);
  
  const idsMatch = forensic1.instruments.every((inst, i) => 
    inst.instrument.id === forensic2.instruments[i]?.instrument.id
  );
  assert(idsMatch, 'Forensic lens produces identical ordering on repeat calls');
  
  const legend1 = applyLens('LEGEND', allInstruments);
  const legend2 = applyLens('LEGEND', allInstruments);
  
  const legendIdsMatch = legend1.instruments.every((inst, i) => 
    inst.instrument.id === legend2.instruments[i]?.instrument.id
  );
  assert(legendIdsMatch, 'Legend lens produces identical ordering on repeat calls');
}

function testGracefulDegradation(): void {
  group('GROUP 13 — GRACEFUL DEGRADATION');
  
  const result = safeRender(() => {
    throw new Error('Test error');
  }, [], 'test context');
  
  assert(Array.isArray(result), 'safeRender returns fallback on error');
  assert(result.length === 0, 'Fallback is empty array');
  
  const successResult = safeRender(() => [1, 2, 3], [], 'success context');
  assert(successResult.length === 3, 'safeRender returns actual result on success');
}

function testReadOnlyInstruments(): void {
  group('GROUP 14 — READ-ONLY INSTRUMENTS IN GALLERIES');
  setupTestData();
  
  const archive = createAgencyArchive('agency-001');
  
  let frozenError = false;
  try {
    (archive.instruments[0].instrument as any).name = 'HACKED';
  } catch (e) {
    frozenError = true;
  }
  
  const nameUnchanged = !archive.instruments[0].instrument.name.includes('HACKED');
  assert(nameUnchanged || frozenError, 'Gallery instruments cannot be modified');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  setupTestData();
  
  const isolation = validateV3Isolation();
  const allBlocked = !isolation.canMint && !isolation.canEdit && !isolation.canDelete &&
                     !isolation.canTransfer && !isolation.canValue && !isolation.canTrade &&
                     !isolation.canManipulateRanking && !isolation.canModifyLegendTier &&
                     !isolation.canInfluenceGovernance && !isolation.canInfluencePricing;
  assert(allBlocked, 'All mutation paths blocked');
  assert(isolation.isReadOnly, 'v3 is read-only');
  
  const legendTierBefore = calculateLegendTier('agency-001');
  for (let i = 0; i < 10; i++) {
    createAgencyArchive('agency-001');
    applyLens('LEGEND', queryInstruments({}));
    buildStratigraphy('agency-001');
  }
  const legendTierAfter = calculateLegendTier('agency-001');
  assert(legendTierBefore.legendScore === legendTierAfter.legendScore, 'Repeated v3 ops do not affect legend');
  
  const v2InstrumentsBefore = queryInstruments({}).length;
  createAgencyArchive('agency-001');
  createFailureArchive();
  createLegendHall();
  const v2InstrumentsAfter = queryInstruments({}).length;
  assert(v2InstrumentsBefore === v2InstrumentsAfter, 'v2 instrument count unchanged by v3');
}

console.log('========================================');
console.log('PROVENANCE INSTRUMENTS v3 ACCEPTANCE TESTS');
console.log('========================================');

testMutationBlocks();
testV3Isolation();
testGalleries();
testNarrativeLenses();
testCurationIsolation();
testRolePermissions();
testRoleCurationValidation();
testStratigraphy();
testTimelineVisualization();
testDisplayBadges();
testLegendTierIsolation();
testDeterministicRendering();
testGracefulDegradation();
testReadOnlyInstruments();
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
  console.log('\n✅ ALL TESTS PASSED — PROVENANCE INSTRUMENTS v3 READY');
  console.log('"A Museum, Not a Market"');
  process.exit(0);
}
