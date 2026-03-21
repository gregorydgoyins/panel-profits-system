/**
 * AUTOPSY PIPELINE SERVICE
 * 
 * Stores hidden causes for post-event revelation.
 * No live autopsies. No pre-emptive warnings.
 * 
 * Autopsy activates ONLY AFTER:
 * - A loss
 * - A desk failure
 * - A regulatory intervention
 * - A Titan invocation
 * 
 * Visibility is earned, never granted.
 * Truth is revealed only after consequence.
 */

import {
  CareerTier,
  VisibilityTier,
  getVisibilityLevel,
  getVisibilityTier
} from './visibilityTierService.js';

import {
  generateAutopsyExplanation,
  AutopsyExplanation
} from './institutionalLanguageService.js';

export type AutopsyTriggerType = 
  | 'LOSS'
  | 'DESK_FAILURE'
  | 'REGULATORY_INTERVENTION'
  | 'TITAN_INVOCATION'
  | 'MARGIN_CALL'
  | 'FORCED_LIQUIDATION'
  | 'EPOCH_SCAR';

export interface AutopsyRecord {
  id: string;
  brokerId: string;
  timestamp: Date;
  triggerType: AutopsyTriggerType;
  eventType: string;
  assetId: string;
  lossAmount?: number;
  internalCauses: string[];
  deskId?: string;
  firmId?: string;
  counterpartyDeskId?: string;
  counterpartyFirmId?: string;
  regulatoryBody?: string;
  titanId?: string;
  epochId?: string;
  scarType?: string;
  isRevealed: boolean;
  revealedAt?: Date;
  explanation?: AutopsyExplanation;
}

const autopsyQueue: Map<string, AutopsyRecord[]> = new Map();
const revealedAutopsies: Map<string, AutopsyRecord[]> = new Map();

let autopsyIdCounter = 1;

export function queueAutopsy(
  brokerId: string,
  triggerType: AutopsyTriggerType,
  eventType: string,
  assetId: string,
  internalCauses: string[],
  details: Partial<Omit<AutopsyRecord, 'id' | 'brokerId' | 'timestamp' | 'triggerType' | 'eventType' | 'assetId' | 'internalCauses' | 'isRevealed'>> = {}
): string {
  const id = `AUTOPSY-${autopsyIdCounter++}`;
  
  const record: AutopsyRecord = {
    id,
    brokerId,
    timestamp: new Date(),
    triggerType,
    eventType,
    assetId,
    internalCauses,
    isRevealed: false,
    ...details
  };
  
  if (!autopsyQueue.has(brokerId)) {
    autopsyQueue.set(brokerId, []);
  }
  autopsyQueue.get(brokerId)!.push(record);
  
  return id;
}

export function getPendingAutopsies(brokerId: string): number {
  return autopsyQueue.get(brokerId)?.length ?? 0;
}

export function revealAutopsies(
  brokerId: string,
  careerTier: CareerTier,
  maxToReveal: number = 5
): AutopsyRecord[] {
  const pending = autopsyQueue.get(brokerId) ?? [];
  if (pending.length === 0) return [];
  
  const visibilityLevel = getVisibilityLevel(getVisibilityTier(careerTier));
  const toReveal = pending.splice(0, maxToReveal);
  
  for (const record of toReveal) {
    record.isRevealed = true;
    record.revealedAt = new Date();
    record.explanation = generateAutopsyExplanation(
      record.eventType as any,
      record.internalCauses,
      visibilityLevel
    );
    
    filterAutopsyByTier(record, careerTier);
  }
  
  if (!revealedAutopsies.has(brokerId)) {
    revealedAutopsies.set(brokerId, []);
  }
  revealedAutopsies.get(brokerId)!.push(...toReveal);
  
  return toReveal;
}

function filterAutopsyByTier(record: AutopsyRecord, careerTier: CareerTier): void {
  const tier = getVisibilityTier(careerTier);
  const level = getVisibilityLevel(tier);
  
  if (level < getVisibilityLevel(VisibilityTier.DESK_LEVEL)) {
    record.deskId = undefined;
    record.counterpartyDeskId = undefined;
  }
  
  if (level < getVisibilityLevel(VisibilityTier.FIRM_LEVEL)) {
    record.firmId = undefined;
    record.counterpartyFirmId = undefined;
  }
  
  if (level < getVisibilityLevel(VisibilityTier.EPOCH_TRUTH)) {
    record.titanId = undefined;
    record.epochId = undefined;
    record.regulatoryBody = record.regulatoryBody ? 'Regulatory Authority' : undefined;
  }
}

export function getRevealedAutopsies(
  brokerId: string,
  limit: number = 20,
  offset: number = 0
): AutopsyRecord[] {
  const revealed = revealedAutopsies.get(brokerId) ?? [];
  return revealed
    .sort((a, b) => b.revealedAt!.getTime() - a.revealedAt!.getTime())
    .slice(offset, offset + limit);
}

export function getAutopsyById(
  brokerId: string,
  autopsyId: string
): AutopsyRecord | null {
  const revealed = revealedAutopsies.get(brokerId) ?? [];
  return revealed.find(r => r.id === autopsyId) ?? null;
}

export interface AutoopsySummary {
  totalLosses: number;
  totalDeskFailures: number;
  totalRegulatoryEvents: number;
  totalTitanEvents: number;
  dominantPressure: 'LIQUIDITY' | 'LEVERAGE' | 'NARRATIVE' | 'REGULATION' | null;
  mostFrequentCause: string | null;
  averageLossAmount: number;
}

export function getAutopsySummary(brokerId: string): AutoopsySummary {
  const revealed = revealedAutopsies.get(brokerId) ?? [];
  
  if (revealed.length === 0) {
    return {
      totalLosses: 0,
      totalDeskFailures: 0,
      totalRegulatoryEvents: 0,
      totalTitanEvents: 0,
      dominantPressure: null,
      mostFrequentCause: null,
      averageLossAmount: 0
    };
  }
  
  const totalLosses = revealed.filter(r => r.triggerType === 'LOSS').length;
  const totalDeskFailures = revealed.filter(r => r.triggerType === 'DESK_FAILURE').length;
  const totalRegulatoryEvents = revealed.filter(r => r.triggerType === 'REGULATORY_INTERVENTION').length;
  const totalTitanEvents = revealed.filter(r => r.triggerType === 'TITAN_INVOCATION').length;
  
  const pressureCounts: Record<string, number> = {};
  const causeCounts: Record<string, number> = {};
  let totalLossAmount = 0;
  let lossCount = 0;
  
  for (const record of revealed) {
    if (record.explanation?.dominantPressure) {
      pressureCounts[record.explanation.dominantPressure] = 
        (pressureCounts[record.explanation.dominantPressure] ?? 0) + 1;
    }
    
    for (const cause of record.internalCauses) {
      causeCounts[cause] = (causeCounts[cause] ?? 0) + 1;
    }
    
    if (record.lossAmount != null) {
      totalLossAmount += record.lossAmount;
      lossCount++;
    }
  }
  
  let dominantPressure: 'LIQUIDITY' | 'LEVERAGE' | 'NARRATIVE' | 'REGULATION' | null = null;
  let maxPressureCount = 0;
  for (const [pressure, count] of Object.entries(pressureCounts)) {
    if (count > maxPressureCount) {
      maxPressureCount = count;
      dominantPressure = pressure as any;
    }
  }
  
  let mostFrequentCause: string | null = null;
  let maxCauseCount = 0;
  for (const [cause, count] of Object.entries(causeCounts)) {
    if (count > maxCauseCount) {
      maxCauseCount = count;
      mostFrequentCause = cause;
    }
  }
  
  return {
    totalLosses,
    totalDeskFailures,
    totalRegulatoryEvents,
    totalTitanEvents,
    dominantPressure,
    mostFrequentCause,
    averageLossAmount: lossCount > 0 ? totalLossAmount / lossCount : 0
  };
}

export interface EpochSummary {
  epochId: string;
  startDate: Date;
  endDate: Date;
  titanId: string;
  scarTypes: string[];
  affectedAssets: string[];
  totalMarketImpact: number;
  causesSummary: string;
}

const epochSummaries: Map<string, EpochSummary> = new Map();

export function recordEpochSummary(summary: EpochSummary): void {
  epochSummaries.set(summary.epochId, summary);
}

export function getEpochSummary(
  epochId: string,
  careerTier: CareerTier
): EpochSummary | null {
  const tier = getVisibilityTier(careerTier);
  if (tier !== VisibilityTier.EPOCH_TRUTH) {
    return null;
  }
  return epochSummaries.get(epochId) ?? null;
}

export function getAllEpochSummaries(careerTier: CareerTier): EpochSummary[] {
  const tier = getVisibilityTier(careerTier);
  if (tier !== VisibilityTier.EPOCH_TRUTH) {
    return [];
  }
  return Array.from(epochSummaries.values())
    .sort((a, b) => b.endDate.getTime() - a.endDate.getTime());
}

export function clearBrokerAutopsies(brokerId: string): void {
  autopsyQueue.delete(brokerId);
  revealedAutopsies.delete(brokerId);
}

export function resetAutopsySystem(): void {
  autopsyQueue.clear();
  revealedAutopsies.clear();
  epochSummaries.clear();
  autopsyIdCounter = 1;
}

export function getAutopsyStats(): {
  totalQueued: number;
  totalRevealed: number;
  totalEpochs: number;
  brokerCount: number;
} {
  let totalQueued = 0;
  let totalRevealed = 0;
  
  for (const [, records] of autopsyQueue) {
    totalQueued += records.length;
  }
  
  for (const [, records] of revealedAutopsies) {
    totalRevealed += records.length;
  }
  
  return {
    totalQueued,
    totalRevealed,
    totalEpochs: epochSummaries.size,
    brokerCount: new Set([...autopsyQueue.keys(), ...revealedAutopsies.keys()]).size
  };
}
