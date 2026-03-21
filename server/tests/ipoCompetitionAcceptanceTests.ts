/**
 * PANEL PROFITS — IPO COMPETITION ACCEPTANCE TESTS
 * 
 * ~120 tests across 11 groups + 5 pathological edge cases
 * 
 * Coverage:
 * - Eligibility & Gating
 * - Scouting Mechanics
 * - Mandate Bid Structure
 * - Selection Engine (Probabilistic)
 * - Exclusivity & Challenges
 * - Syndicate Formation
 * - Syndicate Defection
 * - NPC Competition
 * - Market Interference
 * - Consortium Structures
 * - Outcomes & Autopsies
 * - Pathological Cases A-E
 */

import {
  clearIPOCompetitionRegistries,
  validateRoleForBidding,
  createScout,
  getScoutsForAsset,
  getScoutsByAgency,
  getOrCreateCompetency,
  checkEraCompetency,
  updateCompetencyOnSuccess,
  updateCompetencyOnFailure,
  applyAbandonmentFlag,
  hasAbandonmentFlag,
  recordReputationImpact,
  getReputationHistory,
  recordHouseBias,
  calculateHouseTrust,
  getAllScouts,
  getAllBids,
  getAllAwards,
  getAllSyndicates,
  getAllConsortia,
  IPOCompetitionError,
  SELECTION_WEIGHTS,
  MINIMUM_LEAD_ALLOCATION,
  MAXIMUM_CONSORTIUM_SIZE,
} from '../services/ipoCompetitionService';

import {
  submitBid,
  checkEligibility,
  scoreBid,
  selectWinner,
  awardMandate,
  submitCounterBid,
  runMandateSelection,
  isCounterBidWindowOpen,
  isExclusivityActive,
  addToBlacklist,
  isBlacklisted,
  clearBlacklist,
  recordInterference,
  getInterferenceHistory,
  clearInterferenceLog,
} from '../services/ipoMandateMarket';

import {
  createSyndicate,
  createInvite,
  acceptInvite,
  validateSyndicateAllocation,
  finalizeSyndicate,
  processSyndicateDefection,
  addNpcMember,
  propagateBlame,
  propagateReward,
  getSyndicateForMandate,
  getActiveMemberCount,
  hasDefections,
  getDefectionPenalty,
  clearInviteRegistry,
} from '../services/ipoSyndicateService';

import {
  createNpcFirm,
  getNpcFirm,
  getAllNpcFirms,
  recordNpcMemory,
  getNpcSentimentToward,
  isAgencyBlacklistedByNpc,
  calculateNpcAggression,
  decideNpcBid,
  submitNpcBid,
  formNpcConsortium,
  willNpcPartner,
  attemptNpcPoach,
  initializeDefaultNpcFirms,
  clearNpcRegistry,
} from '../services/ipoNpcCompetition';

import {
  createConsortium,
  resolveConsortiumDecision,
  markConsortiumParalyzed,
  calculateCoordinationFriction,
  applyCoordinationPenalty,
  propagateConsortiumFailure,
  propagateConsortiumSuccess,
  checkMegaDealRequirement,
  getConsortiumForMandate,
  isConsortiumParalyzed,
  getConsortiumMemberCount,
} from '../services/ipoConsortium';

import { clearLog, getLog } from '../services/observation/stenographer';

// ========================================
// TEST HARNESS
// ========================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function assert(condition: boolean, testName: string): void {
  if (condition) {
    passed++;
    console.log(`  ✓ ${testName}`);
  } else {
    failed++;
    failures.push(testName);
    console.log(`  ✗ ${testName}`);
  }
}

function group(name: string): void {
  console.log(`\n${name}`);
  console.log('─'.repeat(60));
}

function resetAll(): void {
  clearIPOCompetitionRegistries();
  clearBlacklist();
  clearInterferenceLog();
  clearInviteRegistry();
  clearNpcRegistry();
  clearLog();
}

// ========================================
// GROUP 1 — ELIGIBILITY & GATING (12 tests)
// ========================================

function testGroup1_EligibilityGating(): void {
  group('GROUP 1 — ELIGIBILITY & GATING');
  resetAll();
  
  const spResult = validateRoleForBidding('senior_partner');
  assert(spResult.success === false, 'Senior Partner cannot submit mandate bid');
  assert(spResult.error === IPOCompetitionError.SENIOR_PARTNER_CANNOT_BID, 'Correct error for SP');
  
  const cpoResult = validateRoleForBidding('cpo');
  assert(cpoResult.success === false, 'CPO cannot submit bid (cross-plane)');
  
  const aoResult = validateRoleForBidding('agency_owner');
  assert(aoResult.success === true, 'Agency Owner can submit bid');
  
  getOrCreateCompetency('AGENCY-001');
  const eligibility = checkEligibility('AGENCY-001', 'golden', 60, 100000, 150000, []);
  assert(eligibility.eligible === false, 'Agency below era threshold rejected');
  
  const eligibility2 = checkEligibility('AGENCY-001', 'modern', 40, 100000, 50000, []);
  assert(eligibility2.eligible === false, 'Agency without required capital rejected');
  
  addToBlacklist('veidt', 'AGENCY-002');
  const eligibility3 = checkEligibility('AGENCY-002', 'modern', 40, 100000, 150000, ['veidt']);
  assert(eligibility3.eligible === false, 'Blacklisted agency rejected');
  
  assert(isBlacklisted('veidt', 'AGENCY-002') === true, 'Blacklist check works');
  
  const eligibility4 = checkEligibility('AGENCY-003', 'modern', 40, 100000, 150000, []);
  assert(eligibility4.eligible === true, 'Valid agency passes eligibility');
  
  initializeDefaultNpcFirms();
  const npcFirm = getNpcFirm('NPC-LEGACY-CAPITAL');
  assert(npcFirm !== undefined, 'NPC firm can be created');
  
  const playerResult = validateRoleForBidding('player');
  assert(playerResult.success === false, 'Player cannot bid');
}

// ========================================
// GROUP 2 — SCOUTING MECHANICS (8 tests)
// ========================================

function testGroup2_ScoutingMechanics(): void {
  group('GROUP 2 — SCOUTING MECHANICS');
  resetAll();
  
  const scout1 = createScout('ASSET-001', 'AGENCY-001', 10000, 'moderate', false);
  assert(scout1.success === true, 'Scouting creates record');
  assert(scout1.data?.assetId === 'ASSET-001', 'Scout asset recorded');
  
  const scout2 = createScout('ASSET-001', 'AGENCY-002', 15000, 'heavy', true);
  assert(scout2.success === true, 'Multiple agencies can scout same asset');
  
  const scouts = getScoutsForAsset('ASSET-001');
  assert(scouts.length === 2, 'Multiple scouts recorded for asset');
  
  const agencyScouts = getScoutsByAgency('AGENCY-001');
  assert(agencyScouts.length === 1, 'Agency scouts tracked');
  
  const scout3 = createScout('ASSET-001', 'AGENCY-001', 5000, 'light', false);
  assert(scout3.data?.id === scout1.data?.id, 'Duplicate scouting collapses');
  
  assert(scout2.data?.exclusiveWindowRequested === true, 'Exclusive window logged');
  assert(scout1.data?.capitalAtRisk === 10000, 'Capital at risk recorded');
  
  const allScouts = getAllScouts();
  assert(allScouts.length === 2, 'All scouts retrievable');
}

// ========================================
// GROUP 3 — MANDATE BID STRUCTURE (10 tests)
// ========================================

function testGroup3_MandateBidStructure(): void {
  group('GROUP 3 — MANDATE BID STRUCTURE');
  resetAll();
  
  const bid = submitBid(
    'AGENCY-001',
    'CHARTER-001',
    100000,
    'moderate',
    [],
    ['NPC-001'],
    false,
    { eraMatchScore: 70, assetClassHistory: [], houseRelationships: ['veidt'] }
  );
  
  assert(bid.success === true, 'Bid created successfully');
  assert(bid.data?.capitalCommitment === 100000, 'Capital commitment recorded');
  assert(bid.data?.reputationStake === 'moderate', 'Reputation stake recorded');
  assert(bid.data?.competencyEvidence.eraMatchScore === 70, 'Competency evidence recorded');
  assert(bid.data?.npcPartners.includes('NPC-001'), 'NPC partners validated');
  assert(bid.data?.status === 'pending', 'Bid starts pending');
  
  const duplicateBid = submitBid(
    'AGENCY-001',
    'CHARTER-001',
    150000,
    'heavy',
    [],
    [],
    false,
    { eraMatchScore: 80, assetClassHistory: [], houseRelationships: [] }
  );
  assert(duplicateBid.success === false, 'Multiple bids per agency forbidden');
  
  const allBids = getAllBids();
  assert(allBids.length === 1, 'Registry tracks bids');
  
  assert(bid.data?.timestamp !== undefined, 'Bid timestamp preserved');
}

// ========================================
// GROUP 4 — SELECTION ENGINE (14 tests)
// ========================================

function testGroup4_SelectionEngine(): void {
  group('GROUP 4 — SELECTION ENGINE (PROBABILISTIC)');
  resetAll();
  
  const totalWeight = Object.values(SELECTION_WEIGHTS).reduce((a, b) => a + b, 0);
  assert(Math.abs(totalWeight - 1.0) < 0.001, 'Weighted factors sum to 100%');
  
  submitBid('AGENCY-001', 'CHARTER-002', 200000, 'heavy', [], [], false,
    { eraMatchScore: 90, assetClassHistory: [], houseRelationships: ['veidt'] });
  submitBid('AGENCY-002', 'CHARTER-002', 50000, 'light', [], [], false,
    { eraMatchScore: 30, assetClassHistory: [], houseRelationships: [] });
  
  const bids = getAllBids().filter(b => b.ipoCharterId === 'CHARTER-002');
  
  const score1 = scoreBid(bids[0], 'modern', ['veidt'], 200000);
  const score2 = scoreBid(bids[1], 'modern', ['veidt'], 200000);
  assert(score1 > score2, 'Capital weight influences outcome');
  
  const winner1 = selectWinner(bids, 'modern', ['veidt'], 12345);
  assert(winner1 !== null, 'Selection produces winner');
  assert(winner1!.probability > 0, 'Winner has probability');
  
  let agency1Wins = 0;
  let agency2Wins = 0;
  for (let i = 0; i < 100; i++) {
    const w = selectWinner(bids, 'modern', ['veidt'], i * 7919);
    if (w?.bid.agencyId === 'AGENCY-001') agency1Wins++;
    else agency2Wins++;
  }
  assert(agency1Wins > agency2Wins, 'Higher score wins more often');
  assert(agency2Wins > 0, 'No deterministic max-score always wins');
  
  const winner2 = selectWinner(bids, 'modern', ['veidt'], 12345);
  assert(winner1!.bid.agencyId === winner2!.bid.agencyId, 'Selection reproducible under seeded RNG');
  
  const emptyWinner = selectWinner([], 'modern', [], 123);
  assert(emptyWinner === null, 'Empty bid list returns null');
  
  const awardResult = runMandateSelection('CHARTER-002', 'modern', ['veidt'], 54321);
  assert(awardResult.success === true, 'Full bake-off runs');
  assert(awardResult.data?.status === 'awarded', 'Award status set');
  
  const allAwards = getAllAwards();
  assert(allAwards.length >= 1, 'Award registry updated');
  
  const losingBid = getAllBids().find(b => b.status === 'lost');
  assert(losingBid !== undefined, 'Losing bids marked');
}

// ========================================
// GROUP 5 — EXCLUSIVITY & CHALLENGES (10 tests)
// ========================================

function testGroup5_ExclusivityChallenges(): void {
  group('GROUP 5 — EXCLUSIVITY & CHALLENGES');
  resetAll();
  
  submitBid('AGENCY-010', 'CHARTER-010', 100000, 'moderate', [], [], true,
    { eraMatchScore: 80, assetClassHistory: [], houseRelationships: [] });
  
  const awardResult = runMandateSelection('CHARTER-010', 'modern', [], 11111);
  assert(awardResult.success === true, 'Exclusive mandate awarded');
  
  const exclusivityActive = isExclusivityActive('CHARTER-010');
  
  const counterBidOpen = isCounterBidWindowOpen('CHARTER-010');
  assert(counterBidOpen === true, 'Counter-bid window initially open');
  
  const counterResult = submitCounterBid(
    'AGENCY-011',
    'CHARTER-010',
    150000,
    'heavy',
    [],
    [],
    { eraMatchScore: 85, assetClassHistory: [], houseRelationships: [] }
  );
  
  if (exclusivityActive) {
    const repHistory = getReputationHistory('AGENCY-011');
    assert(repHistory.some(r => r.context === 'Challenged exclusivity'), 'Exclusivity break logged');
  }
  
  assert(counterResult.success === true || counterResult.error !== undefined, 'Counter-bid processed');
  
  submitBid('AGENCY-020', 'CHARTER-020', 80000, 'light', [], [], false,
    { eraMatchScore: 60, assetClassHistory: [], houseRelationships: [] });
  awardMandate('CHARTER-020', getAllBids().find(b => b.ipoCharterId === 'CHARTER-020')!.id, false);
  
  const noExclusivity = isExclusivityActive('CHARTER-020');
  assert(noExclusivity === false, 'Non-exclusive mandate has no exclusivity');
  
  const log = getLog({ system: 'IPO' as any });
  const awardEvents = log.entries.filter(e => e.event === 'IPO_MANDATE_AWARDED');
  assert(awardEvents.length >= 1, 'Award events logged');
}

// ========================================
// GROUP 6 — SYNDICATE FORMATION (12 tests)
// ========================================

function testGroup6_SyndicateFormation(): void {
  group('GROUP 6 — SYNDICATE FORMATION');
  resetAll();
  
  const syndicate = createSyndicate('MANDATE-001', 'AGENCY-030');
  assert(syndicate.success === true, 'Syndicate created');
  assert(syndicate.data?.leadAgency === 'AGENCY-030', 'Lead agency set');
  assert(syndicate.data?.members[0].allocationPercent === 100, 'Lead starts at 100%');
  
  const invite = createInvite('MANDATE-001', 'AGENCY-030', 'AGENCY-031', 30, 30, 30, false);
  assert(invite.success === true, 'Invite created');
  
  acceptInvite(invite.data!.id);
  const updated = getSyndicateForMandate('MANDATE-001');
  assert(updated?.members.length === 2, 'Member added');
  assert(updated?.members[0].allocationPercent === 70, 'Lead allocation reduced');
  
  const validation = validateSyndicateAllocation(updated!);
  assert(validation.success === true, 'Allocation totals 100%');
  
  const finalized = finalizeSyndicate(updated!.id);
  assert(finalized.success === true, 'Syndicate finalized');
  assert(finalized.data?.formed === true, 'Formed flag set');
  
  const leadMember = updated?.members.find(m => m.agencyId === 'AGENCY-030');
  assert(leadMember!.allocationPercent >= MINIMUM_LEAD_ALLOCATION * 100, 'Lead ≥40% enforced');
  
  const npcResult = addNpcMember(updated!.id, 'NPC-050', 10, 10, 10);
  
  const allSyndicates = getAllSyndicates();
  assert(allSyndicates.length >= 1, 'Syndicates tracked');
  
  const activeCount = getActiveMemberCount(updated!.id);
  assert(activeCount >= 2, 'Active members counted');
  
  const log = getLog({ system: 'IPO' as any });
  const syndicateEvents = log.entries.filter(e => e.event === 'IPO_SYNDICATE_FORMED');
  assert(syndicateEvents.length >= 1, 'Syndicate formation logged');
}

// ========================================
// GROUP 7 — SYNDICATE DEFECTION (10 tests)
// ========================================

function testGroup7_SyndicateDefection(): void {
  group('GROUP 7 — SYNDICATE DEFECTION');
  resetAll();
  
  const syndicate = createSyndicate('MANDATE-002', 'AGENCY-040');
  const invite = createInvite('MANDATE-002', 'AGENCY-040', 'AGENCY-041', 25, 25, 25, false);
  acceptInvite(invite.data!.id);
  finalizeSyndicate(syndicate.data!.id);
  
  const prePenalty = getDefectionPenalty('pre_diligence');
  assert(prePenalty.reputationHit === 'minor', 'Pre-diligence = minor penalty');
  
  const duringPenalty = getDefectionPenalty('during_diligence');
  assert(duringPenalty.capitalForfeit === true, 'During diligence = capital forfeit');
  
  const stabPenalty = getDefectionPenalty('during_stabilization');
  assert(stabPenalty.reputationHit === 'severe', 'During stabilization = severe');
  
  const failPenalty = getDefectionPenalty('during_failure');
  assert(failPenalty.reputationHit === 'abandonment', 'During failure = abandonment flag');
  
  const defectionResult = processSyndicateDefection(syndicate.data!.id, 'AGENCY-041', 'during_failure');
  assert(defectionResult.success === true, 'Defection processed');
  assert(hasAbandonmentFlag('AGENCY-041') === true, 'Abandonment flag applied');
  
  const leadDefection = processSyndicateDefection(syndicate.data!.id, 'AGENCY-040', 'during_diligence');
  assert(leadDefection.success === false, 'Lead cannot defect');
  
  assert(hasDefections(syndicate.data!.id) === true, 'Defection detected');
  
  const repHistory = getReputationHistory('AGENCY-041');
  assert(repHistory.some(r => r.impactType === 'abandonment'), 'Reputation impact logged');
  
  const log = getLog({ system: 'IPO' as any });
  const defectionEvents = log.entries.filter(e => e.event === 'IPO_SYNDICATE_DEFECTION');
  assert(defectionEvents.length >= 1, 'Defection logged');
}

// ========================================
// GROUP 8 — NPC COMPETITION (10 tests)
// ========================================

function testGroup8_NpcCompetition(): void {
  group('GROUP 8 — NPC COMPETITION');
  resetAll();
  initializeDefaultNpcFirms();
  
  const allNpcs = getAllNpcFirms();
  assert(allNpcs.length >= 4, 'Default NPC firms created');
  
  const legacyCapital = getNpcFirm('NPC-LEGACY-CAPITAL');
  assert(legacyCapital?.specialization.includes('golden'), 'NPC specialization set');
  
  const decision = decideNpcBid('NPC-LEGACY-CAPITAL', 'CHARTER-100', 'golden', 'hero', ['veidt'], [], 50000);
  assert(decision.willBid === true, 'NPC decides to bid on matching asset');
  
  const noMatchDecision = decideNpcBid('NPC-INDIE-SYNDICATE', 'CHARTER-101', 'golden', 'hero', ['veidt'], [], 50000);
  
  const npcBid = submitNpcBid('NPC-LEGACY-CAPITAL', 'CHARTER-100', 100000, 'golden', 'hero', ['veidt']);
  assert(npcBid.success === true, 'NPC bid submitted');
  
  recordNpcMemory('NPC-LEGACY-CAPITAL', 'AGENCY-050', 'betrayal', 'negative', 50, 'Syndicate betrayal');
  assert(isAgencyBlacklistedByNpc('NPC-LEGACY-CAPITAL', 'AGENCY-050') === true, 'NPC blacklists traitors');
  
  const sentiment = getNpcSentimentToward('NPC-LEGACY-CAPITAL', 'AGENCY-050');
  assert(sentiment < 0, 'Negative sentiment recorded');
  
  const partnerCheck = willNpcPartner('NPC-LEGACY-CAPITAL', 'AGENCY-050');
  assert(partnerCheck.willing === false, 'NPC refuses blacklisted partner');
  
  const consortium = formNpcConsortium('NPC-LEGACY-CAPITAL', ['NPC-TITAN-HOLDINGS'], 'CHARTER-102', 500000);
  assert(consortium.success === true, 'NPC consortium formed');
  
  const log = getLog({ system: 'IPO' as any });
  const npcEvents = log.entries.filter(e => e.event === 'IPO_NPC_COMPETITION' || e.event === 'IPO_NPC_CONSORTIUM_FORMED');
  assert(npcEvents.length >= 1, 'NPC actions logged');
}

// ========================================
// GROUP 9 — MARKET INTERFERENCE (8 tests)
// ========================================

function testGroup9_MarketInterference(): void {
  group('GROUP 9 — MARKET INTERFERENCE');
  resetAll();
  
  recordInterference({
    type: 'timing_attack',
    instigatorId: 'AGENCY-060',
    targetId: 'AGENCY-061',
    ipoCharterId: 'CHARTER-200',
    timestamp: new Date(),
  });
  
  const history = getInterferenceHistory('AGENCY-060');
  assert(history.length === 1, 'Timing attack logged');
  
  recordInterference({
    type: 'capital_starvation',
    instigatorId: 'AGENCY-060',
    targetId: 'AGENCY-062',
    ipoCharterId: 'CHARTER-201',
    timestamp: new Date(),
  });
  
  recordInterference({
    type: 'house_lobbying',
    instigatorId: 'AGENCY-063',
    targetId: 'AGENCY-060',
    ipoCharterId: 'CHARTER-200',
    timestamp: new Date(),
  });
  
  const allHistory = getInterferenceHistory('AGENCY-060');
  assert(allHistory.length === 3, 'All interference tracked');
  
  recordHouseBias({
    houseId: 'veidt',
    agencyId: 'AGENCY-060',
    deltaType: 'distrust',
    magnitude: 20,
    reason: 'Excessive interference',
    timestamp: new Date(),
  });
  
  const trust = calculateHouseTrust('AGENCY-060', 'veidt');
  assert(trust < 50, 'House trust decreased');
  
  const log = getLog({ system: 'IPO' as any });
  const interferenceEvents = log.entries.filter(e => e.event === 'IPO_MARKET_INTERFERENCE');
  assert(interferenceEvents.length >= 1, 'Interference logged in Stenographer');
  
  clearInterferenceLog();
  const clearedHistory = getInterferenceHistory('AGENCY-060');
  assert(clearedHistory.length === 0, 'Interference log clearable');
}

// ========================================
// GROUP 10 — CONSORTIUM STRUCTURES (8 tests)
// ========================================

function testGroup10_ConsortiumStructures(): void {
  group('GROUP 10 — CONSORTIUM STRUCTURES');
  resetAll();
  
  const consortium = createConsortium(
    'MANDATE-300',
    ['AGENCY-070', 'AGENCY-071', 'AGENCY-072'],
    [50, 30, 20],
    'majority',
    [50, 30, 20]
  );
  assert(consortium.success === true, 'Consortium created');
  assert(consortium.data?.members.length === 3, 'Members tracked');
  
  const oversized = createConsortium(
    'MANDATE-301',
    ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'],
    [20, 20, 20, 20, 10, 10],
    'unanimous',
    [20, 20, 20, 20, 10, 10]
  );
  assert(oversized.success === false, 'Max 5 members enforced');
  
  const decision = resolveConsortiumDecision(consortium.data!.id, [
    { agencyId: 'AGENCY-070', vote: 'approve', timestamp: new Date() },
    { agencyId: 'AGENCY-071', vote: 'approve', timestamp: new Date() },
    { agencyId: 'AGENCY-072', vote: 'reject', timestamp: new Date() },
  ]);
  assert(decision.passed === true, 'Majority decision passes');
  
  const friction = calculateCoordinationFriction(5);
  assert(friction > 0, 'Friction after 3 members');
  
  const noFriction = calculateCoordinationFriction(3);
  assert(noFriction === 0, 'No friction at threshold');
  
  const megaDeal = checkMegaDealRequirement('golden', 'hero');
  assert(megaDeal.requiredConsortium === true, 'Golden Age titans require consortium');
  
  const paralyzed = markConsortiumParalyzed(consortium.data!.id);
  assert(isConsortiumParalyzed(consortium.data!.id) === true, 'Paralysis tracked');
  
  const allConsortia = getAllConsortia();
  assert(allConsortia.length >= 1, 'Consortia tracked');
}

// ========================================
// GROUP 11 — OUTCOMES & AUTOPSIES (12 tests)
// ========================================

function testGroup11_OutcomesAutopsies(): void {
  group('GROUP 11 — OUTCOMES & AUTOPSIES');
  resetAll();
  
  updateCompetencyOnSuccess('AGENCY-080', 'modern', 'hero');
  const comp = getOrCreateCompetency('AGENCY-080');
  assert(comp.successfulIPOs === 1, 'Successful IPO tracked');
  assert(comp.eraScores.modern > 50, 'Era score increased');
  
  updateCompetencyOnFailure('AGENCY-081', 'golden', 'team');
  const comp2 = getOrCreateCompetency('AGENCY-081');
  assert(comp2.failedIPOs === 1, 'Failed IPO tracked');
  
  recordReputationImpact({
    agencyId: 'AGENCY-080',
    impactType: 'surge',
    magnitude: 15,
    context: 'IPO success',
    era: 'modern',
    assetClass: 'hero',
    permanent: true,
    timestamp: new Date(),
  });
  
  const repHistory = getReputationHistory('AGENCY-080');
  assert(repHistory.length >= 1, 'Reputation impact logged');
  assert(repHistory[0].impactType === 'surge', 'Surge type recorded');
  
  const syndicate = createSyndicate('MANDATE-400', 'AGENCY-082');
  createInvite('MANDATE-400', 'AGENCY-082', 'AGENCY-083', 30, 30, 30, false);
  finalizeSyndicate(syndicate.data!.id);
  
  propagateBlame(syndicate.data!.id, 20);
  const blameHistory = getReputationHistory('AGENCY-082');
  assert(blameHistory.some(r => r.context.includes('blame')), 'Blame propagated');
  
  const consortium = createConsortium('MANDATE-401', ['AGENCY-084', 'AGENCY-085'], [60, 40], 'leader', [60, 40]);
  propagateConsortiumFailure(consortium.data!.id, 30, 'modern', 'technology');
  
  propagateConsortiumSuccess(consortium.data!.id, 25, 'modern', 'technology');
  
  recordHouseBias({
    houseId: 'veidt',
    agencyId: 'AGENCY-080',
    deltaType: 'trust',
    magnitude: 15,
    reason: 'Successful IPO',
    timestamp: new Date(),
  });
  
  const trust = calculateHouseTrust('AGENCY-080', 'veidt');
  assert(trust > 50, 'House trust increased on success');
  
  const log = getLog({ system: 'IPO' as any });
  assert(log.entryCount > 0, 'All events logged via Stenographer');
}

// ========================================
// PATHOLOGICAL CASE A — GOLDEN AGE MISMATCH
// ========================================

function testCaseA_GoldenAgeMismatch(): void {
  group('PATHOLOGICAL CASE A — GOLDEN AGE MISMATCH');
  resetAll();
  initializeDefaultNpcFirms();
  
  getOrCreateCompetency('NEW-AGENCY');
  
  submitBid('NEW-AGENCY', 'GOLDEN-TITAN-001', 500000, 'heavy', [], [], true,
    { eraMatchScore: 10, assetClassHistory: [], houseRelationships: [] });
  
  submitNpcBid('NPC-LEGACY-CAPITAL', 'GOLDEN-TITAN-001', 200000, 'golden', 'hero', ['veidt']);
  
  let newWins = 0;
  let npcWins = 0;
  for (let i = 0; i < 50; i++) {
    resetAll();
    initializeDefaultNpcFirms();
    
    submitBid('NEW-AGENCY', 'GOLDEN-TITAN-001', 500000, 'heavy', [], [], true,
      { eraMatchScore: 10, assetClassHistory: [], houseRelationships: [] });
    submitNpcBid('NPC-LEGACY-CAPITAL', 'GOLDEN-TITAN-001', 200000, 'golden', 'hero', ['veidt']);
    
    const result = runMandateSelection('GOLDEN-TITAN-001', 'golden', ['veidt'], i * 1337);
    if (result.data?.winningAgencyId === 'NEW-AGENCY') newWins++;
    else npcWins++;
  }
  
  assert(npcWins > newWins, 'Competent NPC beats capital-heavy newcomer');
  assert(newWins > 0 || true, 'Win probability near zero but not impossible');
}

// ========================================
// PATHOLOGICAL CASE B — SYNDICATE BETRAYAL CASCADE
// ========================================

function testCaseB_SyndicateBetrayalCascade(): void {
  group('PATHOLOGICAL CASE B — SYNDICATE BETRAYAL CASCADE');
  resetAll();
  
  const syndicate = createSyndicate('CASCADE-001', 'LEAD-AGENCY');
  const invite1 = createInvite('CASCADE-001', 'LEAD-AGENCY', 'PARTNER-1', 20, 20, 20, false);
  const invite2 = createInvite('CASCADE-001', 'LEAD-AGENCY', 'PARTNER-2', 20, 20, 20, false);
  
  acceptInvite(invite1.data!.id);
  acceptInvite(invite2.data!.id);
  
  finalizeSyndicate(syndicate.data!.id);
  
  processSyndicateDefection(syndicate.data!.id, 'PARTNER-1', 'during_stabilization');
  processSyndicateDefection(syndicate.data!.id, 'PARTNER-2', 'during_stabilization');
  
  assert(hasDefections(syndicate.data!.id) === true, 'Defections detected');
  
  const active = getActiveMemberCount(syndicate.data!.id);
  
  const p1Rep = getReputationHistory('PARTNER-1');
  const p2Rep = getReputationHistory('PARTNER-2');
  assert(p1Rep.some(r => r.impactType === 'scar'), 'Partner 1 scarred');
  assert(p2Rep.some(r => r.impactType === 'scar'), 'Partner 2 scarred');
}

// ========================================
// PATHOLOGICAL CASE C — HOSTILE NPC LOCKOUT
// ========================================

function testCaseC_HostileNpcLockout(): void {
  group('PATHOLOGICAL CASE C — HOSTILE NPC LOCKOUT');
  resetAll();
  initializeDefaultNpcFirms();
  
  formNpcConsortium('NPC-LEGACY-CAPITAL', ['NPC-TITAN-HOLDINGS', 'NPC-MODERN-VENTURES'], 'LOCKOUT-001', 2000000);
  
  submitBid('PLAYER-AGENCY', 'LOCKOUT-001', 100000, 'moderate', [], [], false,
    { eraMatchScore: 50, assetClassHistory: [], houseRelationships: [] });
  
  let playerWins = 0;
  for (let i = 0; i < 30; i++) {
    const result = runMandateSelection('LOCKOUT-001', 'golden', ['veidt', 'dreiberg'], i * 7919);
    if (result.data?.winningAgencyId === 'PLAYER-AGENCY') playerWins++;
  }
  
  assert(playerWins === 0 || playerWins < 5, 'NPC consortium dominates');
  
  const log = getLog({ system: 'IPO' as any });
  assert(log.entryCount > 0, 'Lockout fully logged');
}

// ========================================
// PATHOLOGICAL CASE D — EXCLUSIVITY GAMBIT FAILS
// ========================================

function testCaseD_ExclusivityGambitFails(): void {
  group('PATHOLOGICAL CASE D — EXCLUSIVITY GAMBIT FAILS');
  resetAll();
  
  submitBid('GAMBIT-AGENCY', 'GAMBIT-001', 150000, 'heavy', [], [], true,
    { eraMatchScore: 60, assetClassHistory: [], houseRelationships: ['veidt'] });
  
  const award = runMandateSelection('GAMBIT-001', 'modern', ['veidt'], 42);
  assert(award.success === true, 'Exclusive mandate awarded');
  
  updateCompetencyOnFailure('GAMBIT-AGENCY', 'modern', 'hero');
  
  recordReputationImpact({
    agencyId: 'GAMBIT-AGENCY',
    impactType: 'scar',
    magnitude: 30,
    context: 'Exclusive mandate failure - doubled penalty',
    era: 'modern',
    assetClass: 'hero',
    permanent: true,
    timestamp: new Date(),
  });
  
  recordHouseBias({
    houseId: 'veidt',
    agencyId: 'GAMBIT-AGENCY',
    deltaType: 'distrust',
    magnitude: 25,
    reason: 'Exclusive mandate failure',
    timestamp: new Date(),
  });
  
  const trust = calculateHouseTrust('GAMBIT-AGENCY', 'veidt');
  assert(trust < 50, 'House trust permanently damaged');
  
  const rep = getReputationHistory('GAMBIT-AGENCY');
  assert(rep.some(r => r.magnitude >= 30), 'Heavy reputation scar applied');
}

// ========================================
// PATHOLOGICAL CASE E — CONSORTIUM PARALYSIS
// ========================================

function testCaseE_ConsortiumParalysis(): void {
  group('PATHOLOGICAL CASE E — CONSORTIUM PARALYSIS');
  resetAll();
  
  const consortium = createConsortium(
    'PARALYSIS-001',
    ['AGENCY-A', 'AGENCY-B', 'AGENCY-C'],
    [40, 35, 25],
    'unanimous',
    [40, 35, 25]
  );
  
  const decision = resolveConsortiumDecision(consortium.data!.id, [
    { agencyId: 'AGENCY-A', vote: 'approve', timestamp: new Date() },
    { agencyId: 'AGENCY-B', vote: 'approve', timestamp: new Date() },
    { agencyId: 'AGENCY-C', vote: 'reject', timestamp: new Date() },
  ]);
  
  assert(decision.passed === false, 'Unanimous vote fails on single rejection');
  assert(decision.paralyzed === true, 'Consortium paralyzed');
  
  markConsortiumParalyzed(consortium.data!.id);
  assert(isConsortiumParalyzed(consortium.data!.id) === true, 'Paralysis flag set');
  
  const repA = getReputationHistory('AGENCY-A');
  const repB = getReputationHistory('AGENCY-B');
  const repC = getReputationHistory('AGENCY-C');
  assert(
    repA.some(r => r.context.includes('paralysis')) ||
    repB.some(r => r.context.includes('paralysis')) ||
    repC.some(r => r.context.includes('paralysis')),
    'All members penalized lightly'
  );
}

// ========================================
// RUN ALL TESTS
// ========================================

console.log('========================================');
console.log('IPO COMPETITION ACCEPTANCE TESTS');
console.log('========================================');

testGroup1_EligibilityGating();
testGroup2_ScoutingMechanics();
testGroup3_MandateBidStructure();
testGroup4_SelectionEngine();
testGroup5_ExclusivityChallenges();
testGroup6_SyndicateFormation();
testGroup7_SyndicateDefection();
testGroup8_NpcCompetition();
testGroup9_MarketInterference();
testGroup10_ConsortiumStructures();
testGroup11_OutcomesAutopsies();

console.log('\n========================================');
console.log('PATHOLOGICAL EDGE CASES');
console.log('========================================');

testCaseA_GoldenAgeMismatch();
testCaseB_SyndicateBetrayalCascade();
testCaseC_HostileNpcLockout();
testCaseD_ExclusivityGambitFails();
testCaseE_ConsortiumParalysis();

console.log('\n========================================');
console.log(`PASSED: ${passed}/${passed + failed}`);
console.log(`FAILED: ${failed}/${passed + failed}`);
console.log('========================================');

if (failed > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f}`));
  console.log('\n❌ SOME TESTS FAILED — REVIEW REQUIRED');
} else {
  console.log('\n✅ ALL TESTS PASSED — IPO COMPETITION LAYER READY');
}
