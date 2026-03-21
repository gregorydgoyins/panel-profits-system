/**
 * ELITE / THEMATIC INSTRUMENTS SERVICE
 * Phase 4: Hybrids & Wrappers
 * 
 * Elite-gated expressions of the full engine.
 * Narrative discipline priced as creditworthiness.
 * 
 * Instruments:
 * - Continuity Seniority Notes (narrative discipline = credit)
 * - Canon Lineage CDS (insurance on narrative lines)
 * - Narrative Shock Insurance (CAT-bond analog)
 * - Multiverse Basis Trades (relative value between continuities)
 * - Legacy Arc Collateralized Notes (story arcs securitized)
 */

import { v4 as uuidv4 } from 'uuid';

export type EliteInstrumentType = 
  | 'CONTINUITY_NOTE'      // Narrative discipline as creditworthiness
  | 'CANON_CDS'            // Insurance on narrative lines
  | 'NARRATIVE_SHOCK'      // CAT-bond analog for story events
  | 'MULTIVERSE_BASIS'     // Relative value between continuities
  | 'LEGACY_ARC_NOTE';     // Story arcs securitized

export type EliteInstrumentState = 
  | 'ACTIVE'
  | 'TRIGGERED'           // Credit event occurred
  | 'MATURED'
  | 'IMPAIRED'
  | 'CANCELLED';

export type ContinuityRating = 'PRIME' | 'STABLE' | 'VOLATILE' | 'REBOOTED' | 'RETCONNED';

export type NarrativeEventType = 
  | 'CHARACTER_DEATH'
  | 'UNIVERSE_RESET'
  | 'IP_RIGHTS_COLLAPSE'
  | 'LINE_CANCELLATION'
  | 'REBOOT_EVENT'
  | 'RETCON_EVENT'
  | 'MERGER_EVENT';

export interface ContinuitySeniorityNote {
  id: string;
  type: 'CONTINUITY_NOTE';
  
  publisherId: string;
  publisherName: string;
  franchiseId: string;
  franchiseName: string;
  
  notional: number;
  couponRate: number;
  maturityDate: Date;
  
  continuityRating: ContinuityRating;
  continuityScore: number;           // 0-100
  yearsOfContinuity: number;
  rebootCount: number;
  retconCount: number;
  
  seniorityTier: 'SENIOR' | 'MEZZANINE' | 'SUBORDINATED';
  
  creditSpread: number;
  impliedDefaultProbability: number;
  
  backingAssets: string[];           // IP, comics, licensing
  
  state: EliteInstrumentState;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface CanonLineageCDS {
  id: string;
  type: 'CANON_CDS';
  
  protectionBuyerId: string;
  protectionSellerId: string;
  
  referenceLineId: string;
  referenceLineName: string;
  
  notional: number;
  premiumBps: number;               // Annual premium in basis points
  maturityDate: Date;
  
  creditEvents: NarrativeEventType[];
  
  lineCancelledTrigger: boolean;
  rebootTrigger: boolean;
  mergerTrigger: boolean;
  
  recoveryRate: number;
  
  state: EliteInstrumentState;
  triggeredEvent?: NarrativeEventType;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface NarrativeShockInsurance {
  id: string;
  type: 'NARRATIVE_SHOCK';
  
  sponsorId: string;
  
  notional: number;
  couponRate: number;               // High yield
  maturityDate: Date;
  
  triggerEvents: NarrativeEventType[];
  triggerThreshold: number;         // e.g., 5 character deaths
  
  eventCount: number;
  isTriggered: boolean;
  
  principalAtRisk: number;          // Full principal if triggered
  
  payoutMultiple: number;           // e.g., 3x payout if triggered
  
  state: EliteInstrumentState;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface MultiverseBasisTrade {
  id: string;
  type: 'MULTIVERSE_BASIS';
  
  longContinuityId: string;
  longContinuityName: string;       // e.g., "Earth-616"
  
  shortContinuityId: string;
  shortContinuityName: string;      // e.g., "Ultimate"
  
  notional: number;
  
  longValue: number;
  shortValue: number;
  basisSpread: number;              // longValue - shortValue
  
  correlationCoefficient: number;   // Explodes during crises
  
  targetSpread: number;
  currentPnL: number;
  
  state: EliteInstrumentState;
  
  createdAt: Date;
  updatedAt: Date;
}

export interface LegacyArcNote {
  id: string;
  type: 'LEGACY_ARC_NOTE';
  
  arcId: string;
  arcName: string;
  publisherId: string;
  
  notional: number;
  couponRate: number;
  maturityDate: Date;
  
  arcStatus: 'COMPLETED' | 'ONGOING' | 'SPECULATIVE';
  canonStatus: 'STABLE' | 'CONTESTED' | 'RETCONNED';
  
  tranche: 'SENIOR' | 'MEZZANINE' | 'EQUITY';
  
  backingIssues: number;            // Number of issues in arc
  backingValue: number;             // Total value of backing comics
  
  editorialRisk: number;            // 0-1, poor discipline kills tranches
  
  state: EliteInstrumentState;
  
  createdAt: Date;
  updatedAt: Date;
}

export type EliteInstrument = 
  | ContinuitySeniorityNote 
  | CanonLineageCDS 
  | NarrativeShockInsurance 
  | MultiverseBasisTrade 
  | LegacyArcNote;

interface EventLogEntry {
  timestamp: Date;
  event: string;
  details: Record<string, any>;
}

const instruments = new Map<string, EliteInstrument>();
const eventLog: EventLogEntry[] = [];

function logEvent(instrumentId: string, event: string, details: Record<string, any> = {}): void {
  eventLog.push({
    timestamp: new Date(),
    event,
    details: { instrumentId, ...details }
  });
}

function ratingToSpread(rating: ContinuityRating): number {
  const spreads: Record<ContinuityRating, number> = {
    'PRIME': 0.01,
    'STABLE': 0.02,
    'VOLATILE': 0.05,
    'REBOOTED': 0.10,
    'RETCONNED': 0.20
  };
  return spreads[rating];
}

function calculateContinuityScore(yearsOfContinuity: number, rebootCount: number, retconCount: number): number {
  const baseScore = Math.min(100, yearsOfContinuity * 2);
  const rebootPenalty = rebootCount * 15;
  const retconPenalty = retconCount * 5;
  return Math.max(0, baseScore - rebootPenalty - retconPenalty);
}

function scoreToRating(score: number): ContinuityRating {
  if (score >= 80) return 'PRIME';
  if (score >= 60) return 'STABLE';
  if (score >= 40) return 'VOLATILE';
  if (score >= 20) return 'REBOOTED';
  return 'RETCONNED';
}

export function createContinuitySeniorityNote(params: {
  publisherId: string;
  publisherName: string;
  franchiseId: string;
  franchiseName: string;
  notional: number;
  couponRate: number;
  maturityYears: number;
  yearsOfContinuity: number;
  rebootCount: number;
  retconCount: number;
  seniorityTier: 'SENIOR' | 'MEZZANINE' | 'SUBORDINATED';
  backingAssets?: string[];
}): ContinuitySeniorityNote {
  const id = `CSN-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const continuityScore = calculateContinuityScore(
    params.yearsOfContinuity,
    params.rebootCount,
    params.retconCount
  );
  const continuityRating = scoreToRating(continuityScore);
  const creditSpread = ratingToSpread(continuityRating);
  
  const tierMultiplier = { 'SENIOR': 0.5, 'MEZZANINE': 1.0, 'SUBORDINATED': 2.0 };
  const impliedDefaultProbability = creditSpread * tierMultiplier[params.seniorityTier];
  
  const note: ContinuitySeniorityNote = {
    id,
    type: 'CONTINUITY_NOTE',
    
    publisherId: params.publisherId,
    publisherName: params.publisherName,
    franchiseId: params.franchiseId,
    franchiseName: params.franchiseName,
    
    notional: params.notional,
    couponRate: params.couponRate,
    maturityDate,
    
    continuityRating,
    continuityScore,
    yearsOfContinuity: params.yearsOfContinuity,
    rebootCount: params.rebootCount,
    retconCount: params.retconCount,
    
    seniorityTier: params.seniorityTier,
    
    creditSpread,
    impliedDefaultProbability,
    
    backingAssets: params.backingAssets || [],
    
    state: 'ACTIVE',
    
    createdAt: now,
    updatedAt: now
  };
  
  instruments.set(id, note);
  logEvent(id, 'CONTINUITY_NOTE_CREATED', { 
    franchise: params.franchiseName, 
    rating: continuityRating,
    tier: params.seniorityTier
  });
  
  return note;
}

export function createCanonLineageCDS(params: {
  protectionBuyerId: string;
  protectionSellerId: string;
  referenceLineId: string;
  referenceLineName: string;
  notional: number;
  premiumBps: number;
  maturityYears: number;
  creditEvents: NarrativeEventType[];
  recoveryRate?: number;
}): CanonLineageCDS {
  const id = `CCDS-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const cds: CanonLineageCDS = {
    id,
    type: 'CANON_CDS',
    
    protectionBuyerId: params.protectionBuyerId,
    protectionSellerId: params.protectionSellerId,
    
    referenceLineId: params.referenceLineId,
    referenceLineName: params.referenceLineName,
    
    notional: params.notional,
    premiumBps: params.premiumBps,
    maturityDate,
    
    creditEvents: params.creditEvents,
    
    lineCancelledTrigger: params.creditEvents.includes('LINE_CANCELLATION'),
    rebootTrigger: params.creditEvents.includes('REBOOT_EVENT'),
    mergerTrigger: params.creditEvents.includes('MERGER_EVENT'),
    
    recoveryRate: params.recoveryRate ?? 0.40,
    
    state: 'ACTIVE',
    
    createdAt: now,
    updatedAt: now
  };
  
  instruments.set(id, cds);
  logEvent(id, 'CANON_CDS_CREATED', { 
    referenceLine: params.referenceLineName,
    notional: params.notional
  });
  
  return cds;
}

export function createNarrativeShockInsurance(params: {
  sponsorId: string;
  notional: number;
  couponRate: number;
  maturityYears: number;
  triggerEvents: NarrativeEventType[];
  triggerThreshold: number;
  payoutMultiple?: number;
}): NarrativeShockInsurance {
  const id = `NSI-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const insurance: NarrativeShockInsurance = {
    id,
    type: 'NARRATIVE_SHOCK',
    
    sponsorId: params.sponsorId,
    
    notional: params.notional,
    couponRate: params.couponRate,
    maturityDate,
    
    triggerEvents: params.triggerEvents,
    triggerThreshold: params.triggerThreshold,
    
    eventCount: 0,
    isTriggered: false,
    
    principalAtRisk: params.notional,
    
    payoutMultiple: params.payoutMultiple ?? 3.0,
    
    state: 'ACTIVE',
    
    createdAt: now,
    updatedAt: now
  };
  
  instruments.set(id, insurance);
  logEvent(id, 'NARRATIVE_SHOCK_CREATED', { 
    triggerThreshold: params.triggerThreshold,
    payoutMultiple: insurance.payoutMultiple
  });
  
  return insurance;
}

export function createMultiverseBasisTrade(params: {
  longContinuityId: string;
  longContinuityName: string;
  shortContinuityId: string;
  shortContinuityName: string;
  notional: number;
  longValue: number;
  shortValue: number;
  targetSpread?: number;
}): MultiverseBasisTrade {
  const id = `MBT-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const basisSpread = params.longValue - params.shortValue;
  
  const trade: MultiverseBasisTrade = {
    id,
    type: 'MULTIVERSE_BASIS',
    
    longContinuityId: params.longContinuityId,
    longContinuityName: params.longContinuityName,
    
    shortContinuityId: params.shortContinuityId,
    shortContinuityName: params.shortContinuityName,
    
    notional: params.notional,
    
    longValue: params.longValue,
    shortValue: params.shortValue,
    basisSpread,
    
    correlationCoefficient: 0.60,
    
    targetSpread: params.targetSpread ?? basisSpread,
    currentPnL: 0,
    
    state: 'ACTIVE',
    
    createdAt: now,
    updatedAt: now
  };
  
  instruments.set(id, trade);
  logEvent(id, 'MULTIVERSE_BASIS_CREATED', { 
    long: params.longContinuityName,
    short: params.shortContinuityName,
    spread: basisSpread
  });
  
  return trade;
}

export function createLegacyArcNote(params: {
  arcId: string;
  arcName: string;
  publisherId: string;
  notional: number;
  couponRate: number;
  maturityYears: number;
  arcStatus: 'COMPLETED' | 'ONGOING' | 'SPECULATIVE';
  canonStatus: 'STABLE' | 'CONTESTED' | 'RETCONNED';
  tranche: 'SENIOR' | 'MEZZANINE' | 'EQUITY';
  backingIssues: number;
  backingValue: number;
}): LegacyArcNote {
  const id = `LAN-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  const maturityDate = new Date(now);
  maturityDate.setFullYear(maturityDate.getFullYear() + params.maturityYears);
  
  const statusRisk = { 'COMPLETED': 0.1, 'ONGOING': 0.3, 'SPECULATIVE': 0.6 };
  const canonRisk = { 'STABLE': 0.1, 'CONTESTED': 0.3, 'RETCONNED': 0.8 };
  const editorialRisk = (statusRisk[params.arcStatus] + canonRisk[params.canonStatus]) / 2;
  
  const note: LegacyArcNote = {
    id,
    type: 'LEGACY_ARC_NOTE',
    
    arcId: params.arcId,
    arcName: params.arcName,
    publisherId: params.publisherId,
    
    notional: params.notional,
    couponRate: params.couponRate,
    maturityDate,
    
    arcStatus: params.arcStatus,
    canonStatus: params.canonStatus,
    
    tranche: params.tranche,
    
    backingIssues: params.backingIssues,
    backingValue: params.backingValue,
    
    editorialRisk,
    
    state: 'ACTIVE',
    
    createdAt: now,
    updatedAt: now
  };
  
  instruments.set(id, note);
  logEvent(id, 'LEGACY_ARC_NOTE_CREATED', { 
    arc: params.arcName,
    tranche: params.tranche,
    editorialRisk
  });
  
  return note;
}

export function getInstrumentById(id: string): EliteInstrument | null {
  return instruments.get(id) || null;
}

export function getAllInstruments(): EliteInstrument[] {
  return Array.from(instruments.values());
}

export function getActiveInstruments(): EliteInstrument[] {
  return getAllInstruments().filter(i => i.state === 'ACTIVE');
}

export function getByType<T extends EliteInstrument>(type: EliteInstrumentType): T[] {
  return getAllInstruments().filter(i => i.type === type) as T[];
}

export function triggerCreditEvent(cdsId: string, eventType: NarrativeEventType): {
  triggered: boolean;
  payout: number;
} | null {
  const instrument = instruments.get(cdsId);
  if (!instrument || instrument.type !== 'CANON_CDS' || instrument.state !== 'ACTIVE') return null;
  
  const cds = instrument as CanonLineageCDS;
  
  if (!cds.creditEvents.includes(eventType)) {
    return { triggered: false, payout: 0 };
  }
  
  cds.state = 'TRIGGERED';
  cds.triggeredEvent = eventType;
  cds.updatedAt = new Date();
  
  const payout = cds.notional * (1 - cds.recoveryRate);
  
  logEvent(cdsId, 'CDS_TRIGGERED', { eventType, payout });
  
  return { triggered: true, payout };
}

export function recordNarrativeEvent(insuranceId: string, eventType: NarrativeEventType): {
  eventRecorded: boolean;
  triggered: boolean;
  payout: number;
} | null {
  const instrument = instruments.get(insuranceId);
  if (!instrument || instrument.type !== 'NARRATIVE_SHOCK' || instrument.state !== 'ACTIVE') return null;
  
  const insurance = instrument as NarrativeShockInsurance;
  
  if (!insurance.triggerEvents.includes(eventType)) {
    return { eventRecorded: false, triggered: false, payout: 0 };
  }
  
  insurance.eventCount++;
  insurance.updatedAt = new Date();
  
  if (insurance.eventCount >= insurance.triggerThreshold) {
    insurance.isTriggered = true;
    insurance.state = 'TRIGGERED';
    
    const payout = insurance.notional * insurance.payoutMultiple;
    
    logEvent(insuranceId, 'NARRATIVE_SHOCK_TRIGGERED', { 
      eventCount: insurance.eventCount, 
      payout 
    });
    
    return { eventRecorded: true, triggered: true, payout };
  }
  
  logEvent(insuranceId, 'NARRATIVE_EVENT_RECORDED', { eventType, count: insurance.eventCount });
  
  return { eventRecorded: true, triggered: false, payout: 0 };
}

export function updateBasisSpread(tradeId: string, longValue: number, shortValue: number): {
  newSpread: number;
  pnl: number;
} | null {
  const instrument = instruments.get(tradeId);
  if (!instrument || instrument.type !== 'MULTIVERSE_BASIS' || instrument.state !== 'ACTIVE') return null;
  
  const trade = instrument as MultiverseBasisTrade;
  
  trade.longValue = longValue;
  trade.shortValue = shortValue;
  trade.basisSpread = longValue - shortValue;
  
  trade.currentPnL = (trade.basisSpread - trade.targetSpread) * trade.notional / trade.targetSpread;
  trade.updatedAt = new Date();
  
  logEvent(tradeId, 'BASIS_UPDATED', { 
    spread: trade.basisSpread, 
    pnl: trade.currentPnL 
  });
  
  return { newSpread: trade.basisSpread, pnl: trade.currentPnL };
}

export function applyCrisisCorrelation(tradeId: string): number | null {
  const instrument = instruments.get(tradeId);
  if (!instrument || instrument.type !== 'MULTIVERSE_BASIS' || instrument.state !== 'ACTIVE') return null;
  
  const trade = instrument as MultiverseBasisTrade;
  
  trade.correlationCoefficient = Math.min(0.95, trade.correlationCoefficient + 0.20);
  trade.updatedAt = new Date();
  
  logEvent(tradeId, 'CRISIS_CORRELATION_SPIKE', { correlation: trade.correlationCoefficient });
  
  return trade.correlationCoefficient;
}

export function impairLegacyArcNote(noteId: string, reason: 'EDITORIAL' | 'RETCON'): boolean {
  const instrument = instruments.get(noteId);
  if (!instrument || instrument.type !== 'LEGACY_ARC_NOTE' || instrument.state !== 'ACTIVE') return false;
  
  const note = instrument as LegacyArcNote;
  
  note.state = 'IMPAIRED';
  if (reason === 'RETCON') {
    note.canonStatus = 'RETCONNED';
  }
  note.editorialRisk = 1.0;
  note.updatedAt = new Date();
  
  logEvent(noteId, 'ARC_NOTE_IMPAIRED', { reason, arc: note.arcName });
  
  return true;
}

export function updateContinuityScore(noteId: string, rebootEvent: boolean, retconEvent: boolean): ContinuitySeniorityNote | null {
  const instrument = instruments.get(noteId);
  if (!instrument || instrument.type !== 'CONTINUITY_NOTE' || instrument.state !== 'ACTIVE') return null;
  
  const note = instrument as ContinuitySeniorityNote;
  
  if (rebootEvent) note.rebootCount++;
  if (retconEvent) note.retconCount++;
  
  note.continuityScore = calculateContinuityScore(
    note.yearsOfContinuity,
    note.rebootCount,
    note.retconCount
  );
  note.continuityRating = scoreToRating(note.continuityScore);
  note.creditSpread = ratingToSpread(note.continuityRating);
  
  const tierMultiplier = { 'SENIOR': 0.5, 'MEZZANINE': 1.0, 'SUBORDINATED': 2.0 };
  note.impliedDefaultProbability = note.creditSpread * tierMultiplier[note.seniorityTier];
  
  note.updatedAt = new Date();
  
  logEvent(noteId, 'CONTINUITY_UPDATED', { 
    score: note.continuityScore, 
    rating: note.continuityRating 
  });
  
  return note;
}

export function getEventLog(): EventLogEntry[] {
  return [...eventLog];
}

export function getInstrumentEvents(instrumentId: string): EventLogEntry[] {
  return eventLog.filter(e => e.details.instrumentId === instrumentId);
}

export function getStatistics(): {
  totalInstruments: number;
  active: number;
  triggered: number;
  impaired: number;
  continuityNoteCount: number;
  canonCdsCount: number;
  narrativeShockCount: number;
  multiverseBasisCount: number;
  legacyArcCount: number;
  totalNotional: number;
} {
  const all = getAllInstruments();
  
  return {
    totalInstruments: all.length,
    active: all.filter(i => i.state === 'ACTIVE').length,
    triggered: all.filter(i => i.state === 'TRIGGERED').length,
    impaired: all.filter(i => i.state === 'IMPAIRED').length,
    continuityNoteCount: getByType('CONTINUITY_NOTE').length,
    canonCdsCount: getByType('CANON_CDS').length,
    narrativeShockCount: getByType('NARRATIVE_SHOCK').length,
    multiverseBasisCount: getByType('MULTIVERSE_BASIS').length,
    legacyArcCount: getByType('LEGACY_ARC_NOTE').length,
    totalNotional: all.reduce((sum, i) => sum + i.notional, 0)
  };
}

export function resetEngine(): void {
  instruments.clear();
  eventLog.length = 0;
}
