/**
 * PROVENANCE TOKEN LAYER — ACCEPTANCE TESTS
 * 
 * Memory spine. Non-financial. Immutable. System-issued only.
 */

import {
  resetAll,
  issueToken,
  issueTokenAsNonSystem,
  getToken,
  queryTokens,
  getHolderTokens,
  getSubjectTokens,
  transferToken,
  deleteToken,
  modifyToken,
  getTokenPrice,
  setTokenPrice,
  tradeToken,
  fractionalizeToken,
  wrapToken,
  indexToken,
  useAsCollateral,
  generateYield,
  voteWithToken,
  validateStructuralIsolation,
  issueAuthorshipToken,
  issueParticipationToken,
  issueWitnessToken,
  issueResponsibilityToken,
  issueLegendToken,
  issueIPOMandateTokens,
  issueIPOFailureTokens,
  issueCharterAuthorshipToken,
  issueSyndicateDefectionToken,
  issueConsortiumParticipationToken,
  calculateLegendTier,
  getTokenStats,
  setObservationCallback,
  ProvenanceToken,
  TokenIssuanceRequest
} from '../services/provenanceTokenService';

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
  
  const request: TokenIssuanceRequest = {
    type: 'PARTICIPATION',
    subjectType: 'IPO',
    subjectId: 'ipo-001',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    role: 'PARTICIPANT',
    context: 'Lead underwriter on mandate',
    sourceEventId: 'event-001'
  };
  
  const systemResult = issueToken(request, 'SYSTEM');
  assert(systemResult.success === true, 'System can issue tokens');
  assert(systemResult.token !== undefined, 'Token returned');
  assert(systemResult.token!.permanent === true, 'Token is permanent');
  
  const seniorPartnerResult = issueTokenAsNonSystem(request, 'senior_partner');
  assert(seniorPartnerResult.success === false, 'Senior Partner cannot mint');
  assert(seniorPartnerResult.error.includes('cannot issue'), 'Correct error message');
  
  const cpoResult = issueTokenAsNonSystem(request, 'cpo');
  assert(cpoResult.success === false, 'CPO cannot mint');
  
  const agencyOwnerResult = issueTokenAsNonSystem(request, 'agency_owner');
  assert(agencyOwnerResult.success === false, 'Agency Owner cannot mint');
  
  const playerResult = issueTokenAsNonSystem(request, 'player');
  assert(playerResult.success === false, 'Player cannot mint');
}

function testRequiredEventSource(): void {
  group('GROUP 2 — STENOGRAPHER EVENT REQUIRED');
  resetAll();
  
  const noEventResult = issueToken({
    type: 'PARTICIPATION',
    subjectType: 'IPO',
    subjectId: 'ipo-001',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    role: 'PARTICIPANT',
    context: 'Test',
    sourceEventId: ''
  }, 'SYSTEM');
  assert(noEventResult.success === false, 'Reject token without source event');
  assert(noEventResult.error!.includes('Stenographer'), 'Error mentions Stenographer');
  
  const withEventResult = issueToken({
    type: 'PARTICIPATION',
    subjectType: 'IPO',
    subjectId: 'ipo-001',
    holderType: 'AGENCY',
    holderId: 'agency-001',
    role: 'PARTICIPANT',
    context: 'Test',
    sourceEventId: 'event-123'
  }, 'SYSTEM');
  assert(withEventResult.success === true, 'Accept token with source event');
  assert(withEventResult.token!.sourceEventId === 'event-123', 'Source event ID stored');
}

function testTokenTypes(): void {
  group('GROUP 3 — TOKEN TYPE CATEGORIES');
  resetAll();
  
  const authorship = issueAuthorshipToken('CHARTER', 'charter-001', 'player-001', 'PLAYER', 'Authored IPO charter', 'event-001');
  assert(authorship.success === true, 'Authorship token issued');
  assert(authorship.token!.type === 'AUTHORSHIP', 'Correct type: AUTHORSHIP');
  assert(authorship.token!.role === 'AUTHOR', 'Correct role: AUTHOR');
  
  const participation = issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead underwriter', 'event-002');
  assert(participation.success === true, 'Participation token issued');
  assert(participation.token!.type === 'PARTICIPATION', 'Correct type: PARTICIPATION');
  assert(participation.token!.role === 'PARTICIPANT', 'Correct role: PARTICIPANT');
  
  const witness = issueWitnessToken('EVENT', 'failure-001', 'agency-002', 'AGENCY', 'Witnessed collapse', 'event-003');
  assert(witness.success === true, 'Witness token issued');
  assert(witness.token!.type === 'WITNESS', 'Correct type: WITNESS');
  assert(witness.token!.role === 'WITNESS', 'Correct role: WITNESS');
  
  const responsibility = issueResponsibilityToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Named in autopsy', 'event-004');
  assert(responsibility.success === true, 'Responsibility token issued');
  assert(responsibility.token!.type === 'RESPONSIBILITY', 'Correct type: RESPONSIBILITY');
  assert(responsibility.token!.role === 'RESPONSIBLE', 'Correct role: RESPONSIBLE');
  
  const legend = issueLegendToken('EVENT', 'first-golden-ipo', 'agency-003', 'AGENCY', 'First Golden Age IPO', 'event-005');
  assert(legend.success === true, 'Legend token issued');
  assert(legend.token!.type === 'LEGEND', 'Correct type: LEGEND');
  assert(legend.token!.role === 'LEGENDARY', 'Correct role: LEGENDARY');
}

function testImmutability(): void {
  group('GROUP 4 — IMMUTABILITY ENFORCEMENT');
  resetAll();
  
  const result = issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead underwriter', 'event-001');
  const tokenId = result.token!.id;
  
  const transferResult = transferToken(tokenId, 'agency-002');
  assert(transferResult.success === false, 'Cannot transfer token');
  assert(transferResult.error.includes('non-transferable'), 'Correct transfer error');
  
  const deleteResult = deleteToken(tokenId);
  assert(deleteResult.success === false, 'Cannot delete token');
  assert(deleteResult.error.includes('permanent'), 'Correct delete error');
  
  const modifyResult = modifyToken(tokenId, { context: 'Modified context' });
  assert(modifyResult.success === false, 'Cannot modify token');
  assert(modifyResult.error.includes('immutable'), 'Correct modify error');
  
  const token = getToken(tokenId);
  assert(token!.context === 'Lead underwriter', 'Context unchanged');
}

function testFinancialProhibitions(): void {
  group('GROUP 5 — FINANCIAL PROHIBITIONS');
  resetAll();
  
  const result = issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead', 'event-001');
  const tokenId = result.token!.id;
  
  const priceResult = getTokenPrice(tokenId);
  assert(priceResult.success === false, 'Tokens have no price');
  assert(priceResult.error.includes('no price'), 'Correct price error');
  
  const setPriceResult = setTokenPrice(tokenId, 100);
  assert(setPriceResult.success === false, 'Cannot set price');
  
  const tradeResult = tradeToken(tokenId, 'buyer-001', 100);
  assert(tradeResult.success === false, 'Cannot trade token');
  assert(tradeResult.error.includes('cannot be traded'), 'Correct trade error');
  
  const fractionalizeResult = fractionalizeToken(tokenId, 10);
  assert(fractionalizeResult.success === false, 'Cannot fractionalize');
  assert(fractionalizeResult.error.includes('cannot be fractionalized'), 'Correct fractionalize error');
  
  const wrapResult = wrapToken(tokenId, 'wrapper-001');
  assert(wrapResult.success === false, 'Cannot wrap token');
  assert(wrapResult.error.includes('cannot be wrapped'), 'Correct wrap error');
  
  const indexResult = indexToken(tokenId, 'index-001');
  assert(indexResult.success === false, 'Cannot index token');
  assert(indexResult.error.includes('cannot be indexed'), 'Correct index error');
  
  const collateralResult = useAsCollateral(tokenId, 'loan-001');
  assert(collateralResult.success === false, 'Cannot use as collateral');
  assert(collateralResult.error.includes('cannot be used as collateral'), 'Correct collateral error');
  
  const yieldResult = generateYield(tokenId);
  assert(yieldResult.success === false, 'Cannot generate yield');
  assert(yieldResult.error.includes('do not yield'), 'Correct yield error');
}

function testGovernanceProhibition(): void {
  group('GROUP 6 — GOVERNANCE PROHIBITION');
  resetAll();
  
  const result = issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead', 'event-001');
  const tokenId = result.token!.id;
  
  const voteResult = voteWithToken(tokenId, 'proposal-001');
  assert(voteResult.success === false, 'Cannot vote with token');
  assert(voteResult.error.includes('no governance power'), 'Correct governance error');
}

function testStructuralIsolation(): void {
  group('GROUP 7 — STRUCTURAL ISOLATION');
  resetAll();
  
  const isolation = validateStructuralIsolation();
  
  assert(isolation.affectsPricing === false, 'Does not affect pricing');
  assert(isolation.affectsWAV === false, 'Does not affect WAV');
  assert(isolation.affectsAVE === false, 'Does not affect AVE');
  assert(isolation.affectsTAW === false, 'Does not affect TAW');
  assert(isolation.affectsGovernance === false, 'Does not affect governance');
  assert(isolation.canBeTraded === false, 'Cannot be traded');
  assert(isolation.canBeFractionalized === false, 'Cannot be fractionalized');
  assert(isolation.canBeWrapped === false, 'Cannot be wrapped');
  assert(isolation.canBeIndexed === false, 'Cannot be indexed');
  assert(isolation.canBeCollateralized === false, 'Cannot be collateralized');
  assert(isolation.canYield === false, 'Cannot yield');
}

function testQueryMechanics(): void {
  group('GROUP 8 — QUERY MECHANICS');
  resetAll();
  
  issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead', 'event-001');
  issueParticipationToken('IPO', 'ipo-001', 'agency-002', 'AGENCY', 'Syndicate', 'event-002');
  issueWitnessToken('IPO', 'ipo-001', 'agency-003', 'AGENCY', 'Witness', 'event-003');
  issueResponsibilityToken('IPO', 'ipo-002', 'agency-001', 'AGENCY', 'Named in failure', 'event-004');
  
  const holderTokens = getHolderTokens('agency-001');
  assert(holderTokens.length === 2, 'Agency 001 has 2 tokens');
  
  const subjectTokens = getSubjectTokens('ipo-001');
  assert(subjectTokens.length === 3, 'IPO 001 has 3 tokens');
  
  const participationTokens = queryTokens({ type: 'PARTICIPATION' });
  assert(participationTokens.length === 2, 'Found 2 participation tokens');
  
  const witnessTokens = queryTokens({ type: 'WITNESS' });
  assert(witnessTokens.length === 1, 'Found 1 witness token');
  
  const agencyTypeTokens = queryTokens({ holderType: 'AGENCY' });
  assert(agencyTypeTokens.length === 4, 'Found 4 agency tokens');
}

function testIPOMandateIntegration(): void {
  group('GROUP 9 — IPO MANDATE INTEGRATION');
  resetAll();
  
  const result = issueIPOMandateTokens(
    'ipo-001',
    'lead-agency',
    ['syndicate-1', 'syndicate-2'],
    'mandate-event-001'
  );
  
  assert(result.success === true, 'Mandate tokens issued');
  assert(result.tokens.length === 3, '3 tokens issued (1 lead + 2 syndicate)');
  
  const leadToken = result.tokens.find(t => t.holderId === 'lead-agency');
  assert(leadToken !== undefined, 'Lead agency received token');
  assert(leadToken!.context.includes('Lead underwriter'), 'Lead context correct');
  
  const syndicateToken = result.tokens.find(t => t.holderId === 'syndicate-1');
  assert(syndicateToken !== undefined, 'Syndicate member received token');
  assert(syndicateToken!.context.includes('Syndicate member'), 'Syndicate context correct');
}

function testIPOFailureIntegration(): void {
  group('GROUP 10 — IPO FAILURE / AUTOPSY INTEGRATION');
  resetAll();
  
  const result = issueIPOFailureTokens(
    'ipo-001',
    'autopsy-001',
    'lead-agency',
    ['syndicate-1'],
    ['witness-1', 'witness-2'],
    'failure-event-001'
  );
  
  assert(result.success === true, 'Failure tokens issued');
  assert(result.tokens.length === 4, '4 tokens (1 lead + 1 syndicate + 2 witnesses)');
  
  const responsibilityTokens = result.tokens.filter(t => t.type === 'RESPONSIBILITY');
  assert(responsibilityTokens.length === 2, '2 responsibility tokens');
  
  const witnessTokens = result.tokens.filter(t => t.type === 'WITNESS');
  assert(witnessTokens.length === 2, '2 witness tokens');
  
  const leadToken = result.tokens.find(t => t.holderId === 'lead-agency');
  assert(leadToken!.context.includes('autopsy'), 'Autopsy referenced in context');
}

function testCharterAuthorship(): void {
  group('GROUP 11 — CHARTER AUTHORSHIP');
  resetAll();
  
  const productCharter = issueCharterAuthorshipToken(
    'charter-001',
    'PRODUCT',
    'cpo-001',
    'PLAYER',
    'charter-event-001'
  );
  
  assert(productCharter.success === true, 'Product charter authorship issued');
  assert(productCharter.token!.type === 'AUTHORSHIP', 'Type is AUTHORSHIP');
  assert(productCharter.token!.context.includes('PRODUCT'), 'Context mentions PRODUCT');
  
  const ipoCharter = issueCharterAuthorshipToken(
    'charter-002',
    'IPO',
    'ceo-001',
    'PLAYER',
    'charter-event-002'
  );
  
  assert(ipoCharter.success === true, 'IPO charter authorship issued');
  assert(ipoCharter.token!.context.includes('IPO'), 'Context mentions IPO');
}

function testSyndicateDefection(): void {
  group('GROUP 12 — SYNDICATE DEFECTION');
  resetAll();
  
  const result = issueSyndicateDefectionToken(
    'syndicate-001',
    'defector-agency',
    'AGENCY',
    'defection-event-001'
  );
  
  assert(result.success === true, 'Defection token issued');
  assert(result.token!.type === 'RESPONSIBILITY', 'Type is RESPONSIBILITY');
  assert(result.token!.context.includes('Defected'), 'Context mentions defection');
}

function testConsortiumParticipation(): void {
  group('GROUP 13 — CONSORTIUM PARTICIPATION');
  resetAll();
  
  const result = issueConsortiumParticipationToken(
    'consortium-001',
    'agency-001',
    'AGENCY',
    'consortium-event-001'
  );
  
  assert(result.success === true, 'Consortium participation token issued');
  assert(result.token!.type === 'PARTICIPATION', 'Type is PARTICIPATION');
  assert(result.token!.subjectType === 'CONSORTIUM', 'Subject type is CONSORTIUM');
}

function testLegendTierCalculation(): void {
  group('GROUP 14 — LEGEND TIER CALCULATION');
  resetAll();
  
  const emptyTier = calculateLegendTier('new-agency');
  assert(emptyTier.tier === 0, 'New agency starts at tier 0');
  assert(emptyTier.tierName === 'Unknown', 'Tier name is Unknown');
  
  issueParticipationToken('IPO', 'ipo-001', 'rising-agency', 'AGENCY', 'Mandate 1', 'event-001');
  issueParticipationToken('IPO', 'ipo-002', 'rising-agency', 'AGENCY', 'Mandate 2', 'event-002');
  issueParticipationToken('IPO', 'ipo-003', 'rising-agency', 'AGENCY', 'Mandate 3', 'event-003');
  
  const risingTier = calculateLegendTier('rising-agency');
  assert(risingTier.tier === 2, '3 participations = tier 2 (Rising)');
  assert(risingTier.participationScore === 30, 'Score = 3 × 10 = 30');
  
  for (let i = 0; i < 10; i++) {
    issueParticipationToken('IPO', `ipo-${i+10}`, 'veteran-agency', 'AGENCY', `Mandate ${i+1}`, `event-${i+10}`);
  }
  
  const veteranTier = calculateLegendTier('veteran-agency');
  assert(veteranTier.tier === 4, '10 participations = tier 4 (Veteran)');
  assert(veteranTier.tierName === 'Veteran', 'Tier name is Veteran');
  
  issueLegendToken('EVENT', 'legendary-event', 'legend-agency', 'AGENCY', 'Legendary achievement', 'event-legend');
  issueLegendToken('EVENT', 'legendary-event-2', 'legend-agency', 'AGENCY', 'Another legend', 'event-legend-2');
  for (let i = 0; i < 10; i++) {
    issueParticipationToken('IPO', `ipo-l-${i}`, 'legend-agency', 'AGENCY', `Mandate`, `event-l-${i}`);
  }
  
  const legendaryTier = calculateLegendTier('legend-agency');
  assert(legendaryTier.tier === 5, 'Legendary tier achieved');
  assert(legendaryTier.tierName === 'Legendary', 'Tier name is Legendary');
}

function testResponsibilityPenalty(): void {
  group('GROUP 15 — RESPONSIBILITY PENALTY');
  resetAll();
  
  for (let i = 0; i < 5; i++) {
    issueParticipationToken('IPO', `ipo-${i}`, 'mixed-agency', 'AGENCY', `Mandate ${i}`, `event-${i}`);
  }
  issueResponsibilityToken('IPO', 'failure-001', 'mixed-agency', 'AGENCY', 'Named in failure', 'event-fail-1');
  issueResponsibilityToken('IPO', 'failure-002', 'mixed-agency', 'AGENCY', 'Named in failure 2', 'event-fail-2');
  
  const tier = calculateLegendTier('mixed-agency');
  assert(tier.participationScore === 50, 'Participation score = 5 × 10 = 50');
  assert(tier.responsibilityPenalty === 30, 'Responsibility penalty = 2 × 15 = 30');
  assert(tier.tier === 2, 'Net score 20 = tier 2 (Rising)');
}

function testRecoveryBonus(): void {
  group('GROUP 16 — RECOVERY BONUS');
  resetAll();
  
  for (let i = 0; i < 6; i++) {
    issueParticipationToken('IPO', `ipo-${i}`, 'recovered-agency', 'AGENCY', `Mandate ${i}`, `event-${i}`);
  }
  issueResponsibilityToken('IPO', 'failure-001', 'recovered-agency', 'AGENCY', 'Named in failure', 'event-fail-1');
  issueResponsibilityToken('IPO', 'failure-002', 'recovered-agency', 'AGENCY', 'Named in failure 2', 'event-fail-2');
  
  const tier = calculateLegendTier('recovered-agency');
  assert(tier.participationScore === 60, 'Participation score = 6 × 10 = 60');
  assert(tier.responsibilityPenalty === 30, 'Penalty = 2 × 15 = 30');
  assert(tier.recoveryBonus === 20, 'Recovery bonus applied (6 > 2*2)');
}

function testObservationLogging(): void {
  group('GROUP 17 — OBSERVATION LOGGING');
  resetAll();
  resetObservations();
  setObservationCallback(captureObservation);
  
  issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead', 'event-001');
  
  assert(observationLog.length === 1, 'One observation logged');
  assert(observationLog[0].event === 'PROVENANCE_TOKEN_ISSUED', 'Correct event type');
  assert(observationLog[0].data.type === 'PARTICIPATION', 'Token type in data');
  assert(observationLog[0].data.holderId === 'agency-001', 'Holder ID in data');
  
  issueResponsibilityToken('IPO', 'ipo-002', 'agency-002', 'AGENCY', 'Failure', 'event-002');
  
  assert(observationLog.length === 2, 'Two observations logged');
}

function testTokenStats(): void {
  group('GROUP 18 — TOKEN STATISTICS');
  resetAll();
  
  issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Lead', 'event-001');
  issueParticipationToken('IPO', 'ipo-002', 'agency-002', 'AGENCY', 'Lead', 'event-002');
  issueResponsibilityToken('IPO', 'ipo-003', 'agency-001', 'AGENCY', 'Failure', 'event-003');
  issueWitnessToken('EVENT', 'event-001', 'agency-003', 'AGENCY', 'Witness', 'event-004');
  issueLegendToken('EVENT', 'legend-001', 'agency-004', 'AGENCY', 'Legend', 'event-005');
  
  const stats = getTokenStats();
  
  assert(stats.totalTokens === 5, 'Total tokens = 5');
  assert(stats.byType['PARTICIPATION'] === 2, 'Participation = 2');
  assert(stats.byType['RESPONSIBILITY'] === 1, 'Responsibility = 1');
  assert(stats.byType['WITNESS'] === 1, 'Witness = 1');
  assert(stats.byType['LEGEND'] === 1, 'Legend = 1');
  assert(stats.uniqueHolders === 4, 'Unique holders = 4');
}

function testHolderTypes(): void {
  group('GROUP 19 — HOLDER TYPE VARIETY');
  resetAll();
  
  const playerToken = issueParticipationToken('CHARTER', 'charter-001', 'player-001', 'PLAYER', 'Player authored', 'event-001');
  assert(playerToken.success === true, 'Player can hold tokens');
  assert(playerToken.token!.holderType === 'PLAYER', 'Holder type is PLAYER');
  
  const agencyToken = issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'Agency mandate', 'event-002');
  assert(agencyToken.success === true, 'Agency can hold tokens');
  assert(agencyToken.token!.holderType === 'AGENCY', 'Holder type is AGENCY');
  
  const npcToken = issueParticipationToken('IPO', 'ipo-002', 'npc-firm-001', 'NPC_FIRM', 'NPC mandate', 'event-003');
  assert(npcToken.success === true, 'NPC Firm can hold tokens');
  assert(npcToken.token!.holderType === 'NPC_FIRM', 'Holder type is NPC_FIRM');
  
  const houseToken = issueWitnessToken('EVENT', 'event-001', 'house-veidt', 'HOUSE', 'House witnessed', 'event-004');
  assert(houseToken.success === true, 'House can hold tokens');
  assert(houseToken.token!.holderType === 'HOUSE', 'Holder type is HOUSE');
}

function testSubjectTypes(): void {
  group('GROUP 20 — SUBJECT TYPE VARIETY');
  resetAll();
  
  issueParticipationToken('IPO', 'ipo-001', 'agency-001', 'AGENCY', 'IPO', 'event-001');
  issueAuthorshipToken('CHARTER', 'charter-001', 'player-001', 'PLAYER', 'Charter', 'event-002');
  issueParticipationToken('SYNDICATE', 'syndicate-001', 'agency-002', 'AGENCY', 'Syndicate', 'event-003');
  issueParticipationToken('CONSORTIUM', 'consortium-001', 'agency-003', 'AGENCY', 'Consortium', 'event-004');
  issueWitnessToken('EVENT', 'event-001', 'agency-004', 'AGENCY', 'Event', 'event-005');
  issueResponsibilityToken('AGENCY', 'agency-005', 'agency-001', 'AGENCY', 'Agency', 'event-006');
  
  const ipoTokens = queryTokens({ subjectType: 'IPO' });
  assert(ipoTokens.length === 1, 'Found 1 IPO token');
  
  const charterTokens = queryTokens({ subjectType: 'CHARTER' });
  assert(charterTokens.length === 1, 'Found 1 CHARTER token');
  
  const syndicateTokens = queryTokens({ subjectType: 'SYNDICATE' });
  assert(syndicateTokens.length === 1, 'Found 1 SYNDICATE token');
  
  const consortiumTokens = queryTokens({ subjectType: 'CONSORTIUM' });
  assert(consortiumTokens.length === 1, 'Found 1 CONSORTIUM token');
}

function runInvariantTests(): void {
  group('INVARIANT TESTS');
  resetAll();
  
  for (let i = 0; i < 100; i++) {
    issueParticipationToken('IPO', `ipo-${i}`, `agency-${i % 10}`, 'AGENCY', `Mandate ${i}`, `event-${i}`);
  }
  
  const stats = getTokenStats();
  assert(stats.totalTokens === 100, 'Total tokens = 100');
  assert(stats.uniqueHolders === 10, 'Unique holders = 10');
  
  const isolation = validateStructuralIsolation();
  const allIsolated = !isolation.affectsPricing && !isolation.affectsWAV && 
                      !isolation.affectsAVE && !isolation.affectsTAW && 
                      !isolation.affectsGovernance && !isolation.canBeTraded &&
                      !isolation.canBeFractionalized && !isolation.canBeWrapped &&
                      !isolation.canBeIndexed && !isolation.canBeCollateralized &&
                      !isolation.canYield;
  assert(allIsolated, 'All structural isolation checks pass');
  
  const allTokens = queryTokens({});
  const allPermanent = allTokens.every(t => t.permanent === true);
  assert(allPermanent, 'All tokens are permanent');
  
  const allHaveEventSource = allTokens.every(t => t.sourceEventId && t.sourceEventId.length > 0);
  assert(allHaveEventSource, 'All tokens have source event ID');
}

console.log('========================================');
console.log('PROVENANCE TOKEN LAYER ACCEPTANCE TESTS');
console.log('========================================');

testSystemOnlyMinting();
testRequiredEventSource();
testTokenTypes();
testImmutability();
testFinancialProhibitions();
testGovernanceProhibition();
testStructuralIsolation();
testQueryMechanics();
testIPOMandateIntegration();
testIPOFailureIntegration();
testCharterAuthorship();
testSyndicateDefection();
testConsortiumParticipation();
testLegendTierCalculation();
testResponsibilityPenalty();
testRecoveryBonus();
testObservationLogging();
testTokenStats();
testHolderTypes();
testSubjectTypes();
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
  console.log('\n✅ ALL TESTS PASSED — PROVENANCE TOKEN LAYER READY');
  process.exit(0);
}
