// ═══════════════════════════════════════════════════════════════════════════
// CONSTRAINT TELEMETRY SYSTEM
// The system never says "no." It simply stops behaving the way it did before.
// ═══════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════
// FIRM PERSONALITY PROFILES
// Each firm feels different without lore - only through behavioral signatures
// ═══════════════════════════════════════════════════════════════════════════

export type FirmPersonality = 'HEAVY' | 'VIOLENT' | 'PRECISE' | 'OPAQUE' | 'ETERNAL';

export interface FirmPersonalityProfile {
  personality: FirmPersonality;
  approvalChainLength: number;       // 1-5, how many steps before approval
  pendingFrequency: number;          // 0-1, chance of entering eternal pending
  metricVolatility: number;          // 0-1, how much metrics swing
  feedbackDelay: number;             // 0-10, ticks before feedback appears
  reversalProbability: number;       // 0-1, chance of sudden reversal after approval
  executionWindowWidth: number;      // 0-1, how narrow the timing window is
  silenceAfterConstraint: number;    // 0-1, how much dashboard help disappears
}

export const FIRM_PERSONALITIES: Record<string, FirmPersonalityProfile> = {
  'helios': {
    personality: 'HEAVY',
    approvalChainLength: 5,
    pendingFrequency: 0.35,
    metricVolatility: 0.15,
    feedbackDelay: 3,
    reversalProbability: 0.05,
    executionWindowWidth: 0.6,
    silenceAfterConstraint: 0.4
  },
  'gm-financial': {
    personality: 'ETERNAL',
    approvalChainLength: 4,
    pendingFrequency: 0.25,
    metricVolatility: 0.05,
    feedbackDelay: 8,
    reversalProbability: 0.02,
    executionWindowWidth: 0.8,
    silenceAfterConstraint: 0.3
  },
  'huaxia-capital': {
    personality: 'OPAQUE',
    approvalChainLength: 3,
    pendingFrequency: 0.20,
    metricVolatility: 0.25,
    feedbackDelay: 10,
    reversalProbability: 0.10,
    executionWindowWidth: 0.5,
    silenceAfterConstraint: 0.6
  },
  'kintsugi-capital': {
    personality: 'PRECISE',
    approvalChainLength: 2,
    pendingFrequency: 0.10,
    metricVolatility: 0.10,
    feedbackDelay: 1,
    reversalProbability: 0.03,
    executionWindowWidth: 0.2,
    silenceAfterConstraint: 0.2
  },
  'skaldic': {
    personality: 'VIOLENT',
    approvalChainLength: 1,
    pendingFrequency: 0.05,
    metricVolatility: 0.45,
    feedbackDelay: 0,
    reversalProbability: 0.30,
    executionWindowWidth: 0.7,
    silenceAfterConstraint: 0.5
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// CONSTRAINT MEMORY - Tracks cumulative Titan encounters per player/firm
// ═══════════════════════════════════════════════════════════════════════════

export interface ConstraintMemory {
  playerId: string;
  firmId: string;
  titanEncounters: number;
  consecutiveBlocks: number;
  lastBlockTimestamp: number;
  godDriftAccumulated: number;
  silenceLevel: number;
  pendingProposals: string[];
}

const constraintMemoryStore: Map<string, ConstraintMemory> = new Map();

export function getConstraintMemory(playerId: string, firmId: string): ConstraintMemory {
  const key = `${playerId}:${firmId}`;
  if (!constraintMemoryStore.has(key)) {
    constraintMemoryStore.set(key, {
      playerId,
      firmId,
      titanEncounters: 0,
      consecutiveBlocks: 0,
      lastBlockTimestamp: 0,
      godDriftAccumulated: 0,
      silenceLevel: 0,
      pendingProposals: []
    });
  }
  return constraintMemoryStore.get(key)!;
}

export function recordTitanEncounter(playerId: string, firmId: string): ConstraintMemory {
  const memory = getConstraintMemory(playerId, firmId);
  memory.titanEncounters++;
  memory.consecutiveBlocks++;
  memory.lastBlockTimestamp = Date.now();
  memory.godDriftAccumulated = Math.min(1.0, memory.godDriftAccumulated + 0.05);
  memory.silenceLevel = Math.min(1.0, memory.silenceLevel + 0.08);
  return memory;
}

export function recordSuccessfulProposal(playerId: string, firmId: string): ConstraintMemory {
  const memory = getConstraintMemory(playerId, firmId);
  memory.consecutiveBlocks = 0;
  memory.silenceLevel = Math.max(0, memory.silenceLevel - 0.02);
  return memory;
}

// ═══════════════════════════════════════════════════════════════════════════
// LOG TRUNCATION SYSTEM
// When a Titan intervenes, logs do not continue. They just stop.
// ═══════════════════════════════════════════════════════════════════════════

export interface ProposalLogEntry {
  timestamp: string;
  message: string;
  type: 'ROUTING' | 'CONCURRENCE' | 'CALCULATION' | 'WINDOW' | 'REVIEW' | 'TITAN_PHRASE';
}

export interface TruncatedLog {
  proposalId: string;
  entries: ProposalLogEntry[];
  truncated: boolean;
  titanPhrase: string | null;
}

function formatTimestamp(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
}

export function generateProposalLog(
  proposalId: string,
  proposalName: string,
  blocked: boolean,
  titanPhrase: string | null,
  firmId: string
): TruncatedLog {
  const personality = FIRM_PERSONALITIES[firmId] || FIRM_PERSONALITIES['helios'];
  const entries: ProposalLogEntry[] = [];
  
  const baseTime = formatTimestamp();
  
  entries.push({
    timestamp: baseTime,
    message: `Proposal routed: ${proposalName}`,
    type: 'ROUTING'
  });
  
  if (personality.approvalChainLength >= 2) {
    entries.push({
      timestamp: incrementTime(baseTime, 1),
      message: 'CIO concurrence logged',
      type: 'CONCURRENCE'
    });
  }
  
  if (personality.approvalChainLength >= 3) {
    entries.push({
      timestamp: incrementTime(baseTime, 3),
      message: 'Risk parameters recalculated',
      type: 'CALCULATION'
    });
  }
  
  if (personality.approvalChainLength >= 4) {
    entries.push({
      timestamp: incrementTime(baseTime, 4),
      message: 'Execution window identified',
      type: 'WINDOW'
    });
  }
  
  if (blocked) {
    entries.push({
      timestamp: incrementTime(baseTime, 5),
      message: 'Board review initiated',
      type: 'REVIEW'
    });
    
    entries.push({
      timestamp: incrementTime(baseTime, 6),
      message: titanPhrase || 'The firm will not proceed.',
      type: 'TITAN_PHRASE'
    });
  }
  
  return {
    proposalId,
    entries,
    truncated: blocked,
    titanPhrase: blocked ? (titanPhrase || 'The firm will not proceed.') : null
  };
}

function incrementTime(baseTime: string, seconds: number): string {
  const parts = baseTime.split(':').map(Number);
  let totalSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2] + seconds;
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ═══════════════════════════════════════════════════════════════════════════
// METRIC PLATEAU SYSTEM
// Blocked actions do not produce losses. They produce flatness.
// ═══════════════════════════════════════════════════════════════════════════

export interface MetricState {
  capitalEfficiency: number;
  deploymentVelocity: number;
  influenceScore: number;
  clientConfidence: number;
  trend: 'RISING' | 'FALLING' | 'FLAT';
}

export function applyMetricPlateau(
  currentMetrics: MetricState,
  blocked: boolean,
  firmId: string
): MetricState {
  const personality = FIRM_PERSONALITIES[firmId] || FIRM_PERSONALITIES['helios'];
  
  if (blocked) {
    return {
      ...currentMetrics,
      trend: 'FLAT'
    };
  }
  
  const volatility = personality.metricVolatility;
  const change = (Math.random() - 0.5) * volatility * 10;
  
  return {
    capitalEfficiency: Math.max(0, Math.min(100, currentMetrics.capitalEfficiency + change)),
    deploymentVelocity: Math.max(0, Math.min(100, currentMetrics.deploymentVelocity + change * 0.8)),
    influenceScore: Math.max(0, Math.min(100, currentMetrics.influenceScore + change * 0.5)),
    clientConfidence: Math.max(0, Math.min(100, currentMetrics.clientConfidence + change * 0.3)),
    trend: change > 0.5 ? 'RISING' : change < -0.5 ? 'FALLING' : 'FLAT'
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// ETERNAL PENDING SYSTEM
// Some proposals enter a state that never resolves.
// ═══════════════════════════════════════════════════════════════════════════

export type ProposalState = 'PENDING' | 'APPROVED' | 'EXECUTED' | 'ETERNAL_PENDING';

export interface Proposal {
  id: string;
  name: string;
  submittedAt: number;
  state: ProposalState;
  firmId: string;
  playerId: string;
  resubmissionOf: string | null;
}

const proposalStore: Map<string, Proposal> = new Map();

export function submitProposal(
  name: string,
  firmId: string,
  playerId: string
): Proposal {
  const personality = FIRM_PERSONALITIES[firmId] || FIRM_PERSONALITIES['helios'];
  const memory = getConstraintMemory(playerId, firmId);
  
  const id = `prop_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const becomesEternal = Math.random() < (personality.pendingFrequency + memory.consecutiveBlocks * 0.05);
  
  const proposal: Proposal = {
    id,
    name,
    submittedAt: Date.now(),
    state: becomesEternal ? 'ETERNAL_PENDING' : 'PENDING',
    firmId,
    playerId,
    resubmissionOf: null
  };
  
  if (becomesEternal) {
    memory.pendingProposals.push(id);
  }
  
  proposalStore.set(id, proposal);
  return proposal;
}

export function resubmitProposal(
  originalId: string,
  playerId: string
): Proposal | null {
  const original = proposalStore.get(originalId);
  if (!original) return null;
  
  if (original.state === 'ETERNAL_PENDING') {
    const clone: Proposal = {
      id: `prop_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: original.name,
      submittedAt: Date.now(),
      state: 'ETERNAL_PENDING',
      firmId: original.firmId,
      playerId,
      resubmissionOf: originalId
    };
    proposalStore.set(clone.id, clone);
    return clone;
  }
  
  return submitProposal(original.name, original.firmId, playerId);
}

export function getProposalState(proposalId: string): Proposal | null {
  return proposalStore.get(proposalId) || null;
}

export function getPendingProposals(playerId: string, firmId: string): Proposal[] {
  return Array.from(proposalStore.values()).filter(
    p => p.playerId === playerId && p.firmId === firmId && 
        (p.state === 'PENDING' || p.state === 'ETERNAL_PENDING')
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// GOD BEHAVIORAL DRIFT ENGINE
// After repeated Titan contact, gods subtly shift.
// ═══════════════════════════════════════════════════════════════

export interface GodBehavior {
  responseDelay: number;
  proactivityLevel: number;
  hesitancyLevel: number;
  internalDisagreement: number;
  language: 'CONFIDENT' | 'CAUTIOUS' | 'HESITANT' | 'RELUCTANT';
}

export function calculateGodBehavior(playerId: string, firmId: string): GodBehavior {
  const memory = getConstraintMemory(playerId, firmId);
  const drift = memory.godDriftAccumulated;
  
  let language: GodBehavior['language'] = 'CONFIDENT';
  if (drift > 0.7) language = 'RELUCTANT';
  else if (drift > 0.4) language = 'HESITANT';
  else if (drift > 0.2) language = 'CAUTIOUS';
  
  return {
    responseDelay: Math.floor(drift * 5),
    proactivityLevel: Math.max(0, 1 - drift * 1.2),
    hesitancyLevel: drift,
    internalDisagreement: Math.min(1, drift * 1.5),
    language
  };
}

export const GOD_LANGUAGE_TEMPLATES = {
  CONFIDENT: [
    'Proceed with execution.',
    'The analysis supports this action.',
    'Recommend immediate approval.'
  ],
  CAUTIOUS: [
    'The data suggests this may be viable.',
    'Consider proceeding with monitoring.',
    'Initial review is favorable.'
  ],
  HESITANT: [
    "Let's revisit this next quarter.",
    'Further analysis may be warranted.',
    'The timing requires consideration.'
  ],
  RELUCTANT: [
    'This requires additional review.',
    'The committee has concerns.',
    'Perhaps we should wait.'
  ]
};

// ═══════════════════════════════════════════════════════════════════════════
// SELECTIVE SILENCE SYSTEM
// The interface becomes less helpful. Not broken. Just less generous.
// ═══════════════════════════════════════════════════════════════════════════

export interface DashboardGenerosity {
  explanatoryTextVisible: boolean;
  comparisonPanelsShowWhy: boolean;
  recommendationWidgetsActive: boolean;
  tooltipsVerbose: boolean;
  helpfulnessLevel: number;
}

export function calculateDashboardGenerosity(playerId: string, firmId: string): DashboardGenerosity {
  const memory = getConstraintMemory(playerId, firmId);
  const personality = FIRM_PERSONALITIES[firmId] || FIRM_PERSONALITIES['helios'];
  
  const silenceMultiplier = personality.silenceAfterConstraint;
  const effectiveSilence = memory.silenceLevel * silenceMultiplier;
  
  return {
    explanatoryTextVisible: effectiveSilence < 0.3,
    comparisonPanelsShowWhy: effectiveSilence < 0.5,
    recommendationWidgetsActive: effectiveSilence < 0.7,
    tooltipsVerbose: effectiveSilence < 0.4,
    helpfulnessLevel: Math.max(0, 1 - effectiveSilence)
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// FIRM EXPERIENCE SUMMARY
// What the player learns without being told
// ═══════════════════════════════════════════════════════════════════════════

export interface FirmExperience {
  firmId: string;
  personality: FirmPersonality;
  playerTakeaway: string;
  currentMetrics: MetricState;
  godBehavior: GodBehavior;
  dashboardState: DashboardGenerosity;
  pendingCount: number;
  titanEncounters: number;
}

export function getFirmExperience(playerId: string, firmId: string): FirmExperience {
  const personality = FIRM_PERSONALITIES[firmId];
  const memory = getConstraintMemory(playerId, firmId);
  
  const takeaways: Record<FirmPersonality, string> = {
    HEAVY: 'Nothing here moves quickly, but nothing snaps.',
    VIOLENT: 'Things happen fast, and when they fail, they fail loudly.',
    PRECISE: 'You have to be exact, but if you are, it works.',
    OPAQUE: 'Outcomes happen, but never when you expect them.',
    ETERNAL: "This firm doesn't win fast. It just never leaves."
  };
  
  return {
    firmId,
    personality: personality?.personality || 'HEAVY',
    playerTakeaway: takeaways[personality?.personality || 'HEAVY'],
    currentMetrics: {
      capitalEfficiency: 50,
      deploymentVelocity: 50,
      influenceScore: 50,
      clientConfidence: 50,
      trend: 'FLAT'
    },
    godBehavior: calculateGodBehavior(playerId, firmId),
    dashboardState: calculateDashboardGenerosity(playerId, firmId),
    pendingCount: memory.pendingProposals.length,
    titanEncounters: memory.titanEncounters
  };
}
