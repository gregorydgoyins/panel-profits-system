/**
 * GLOBAL STRESS ENGINE SERVICE
 * Phase 4: Full-System Stress & Replay
 * 
 * Cross-layer stress propagation through all engines.
 * Crisis escalation: NORMAL → VOLATILITY_SHOCK → LIQUIDITY_STRESS → SYSTEMIC_EVENT → RESOLUTION/SCARRED
 * 
 * Stress sources: Funding freezes, CDS spread explosions, Repo roll failures,
 * Tranche impairments, Narrative shocks
 * 
 * Features: Replay mode, Point-of-no-return detection, Governance accountability
 */

import { v4 as uuidv4 } from 'uuid';

export type CrisisState = 
  | 'NORMAL'
  | 'VOLATILITY_SHOCK'
  | 'LIQUIDITY_STRESS'
  | 'SYSTEMIC_EVENT'
  | 'RESOLUTION'
  | 'SCARRED';

export type StressSource = 
  | 'FUNDING_FREEZE'
  | 'CDS_SPREAD_EXPLOSION'
  | 'REPO_ROLL_FAILURE'
  | 'TRANCHE_IMPAIRMENT'
  | 'NARRATIVE_SHOCK'
  | 'RFORE_SPIKE'
  | 'CORRELATION_BREAKDOWN'
  | 'MARGIN_CASCADE'
  | 'EXTERNAL_SHOCK';

export interface StressEvent {
  id: string;
  source: StressSource;
  severity: number;           // 0-100
  timestamp: Date;
  affectedLayers: string[];
  propagatedTo: string[];
  resolved: boolean;
  resolvedAt?: Date;
}

export interface CrisisSnapshot {
  id: string;
  state: CrisisState;
  timestamp: Date;
  activeStressors: StressEvent[];
  systemWideMetrics: {
    fundingStress: number;
    creditStress: number;
    liquidityStress: number;
    correlationStress: number;
    narrativeStress: number;
    overallRisk: number;
  };
  affectedEntities: string[];
  scarringApplied: boolean;
}

export interface PropagationPath {
  fromLayer: string;
  toLayer: string;
  mechanism: string;
  amplificationFactor: number;
}

export interface PointOfNoReturn {
  entityId: string;
  entityType: string;
  detectedAt: Date;
  reason: string;
  liquidityDeathGuaranteed: boolean;
  noRecoveryPossible: boolean;
}

export interface AutopsyReport {
  crisisId: string;
  startTime: Date;
  endTime?: Date;
  peakState: CrisisState;
  stressEvents: StressEvent[];
  propagationPaths: PropagationPath[];
  pointsOfNoReturn: PointOfNoReturn[];
  decisionLedger: DecisionEntry[];
  accountabilityAssignments: AccountabilityEntry[];
  lessonsLearned: string[];
}

export interface DecisionEntry {
  timestamp: Date;
  actor: string;
  action: string;
  impact: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  outcome: string;
}

export interface AccountabilityEntry {
  entityId: string;
  role: string;
  actions: string[];
  responsibilityScore: number;  // 0-100
}

export interface ScarringEffect {
  entityId: string;
  type: 'FUNDING_PENALTY' | 'LEVERAGE_CAP' | 'REPUTATION_LOSS' | 'ELIGIBILITY_REDUCTION';
  severity: number;
  duration: number;             // Days
  appliedAt: Date;
  expiresAt: Date;
}

export interface ReplayStep {
  stepNumber: number;
  timestamp: Date;
  event: string;
  systemState: CrisisState;
  metrics: Record<string, number>;
  decisions: DecisionEntry[];
  counterfactualAvailable: boolean;
}

interface StateStore {
  currentState: CrisisState;
  crisisId: string | null;
  stressEvents: Map<string, StressEvent>;
  snapshots: CrisisSnapshot[];
  propagationPaths: PropagationPath[];
  pointsOfNoReturn: PointOfNoReturn[];
  decisionLedger: DecisionEntry[];
  scarringEffects: ScarringEffect[];
  replayBuffer: ReplayStep[];
  autopsyReports: AutopsyReport[];
}

const state: StateStore = {
  currentState: 'NORMAL',
  crisisId: null,
  stressEvents: new Map(),
  snapshots: [],
  propagationPaths: [],
  pointsOfNoReturn: [],
  decisionLedger: [],
  scarringEffects: [],
  replayBuffer: [],
  autopsyReports: []
};

const PROPAGATION_MATRIX: Record<string, PropagationPath[]> = {
  'RFORE': [
    { fromLayer: 'RFORE', toLayer: 'REPO', mechanism: 'Rate transmission', amplificationFactor: 1.2 },
    { fromLayer: 'RFORE', toLayer: 'IRS', mechanism: 'Floating leg revaluation', amplificationFactor: 1.5 }
  ],
  'REPO': [
    { fromLayer: 'REPO', toLayer: 'SECURITIZATION', mechanism: 'Haircut increase', amplificationFactor: 1.3 },
    { fromLayer: 'REPO', toLayer: 'MARGIN', mechanism: 'Collateral devaluation', amplificationFactor: 1.4 }
  ],
  'CDS': [
    { fromLayer: 'CDS', toLayer: 'CORPORATE_DEBT', mechanism: 'Spread widening', amplificationFactor: 1.6 },
    { fromLayer: 'CDS', toLayer: 'SECURITIZATION', mechanism: 'Tranche repricing', amplificationFactor: 2.0 }
  ],
  'SECURITIZATION': [
    { fromLayer: 'SECURITIZATION', toLayer: 'REPO', mechanism: 'Collateral impairment', amplificationFactor: 1.5 },
    { fromLayer: 'SECURITIZATION', toLayer: 'ETN', mechanism: 'Underlying stress', amplificationFactor: 1.3 }
  ],
  'NARRATIVE': [
    { fromLayer: 'NARRATIVE', toLayer: 'CONTINUITY_NOTES', mechanism: 'Rating downgrade', amplificationFactor: 1.8 },
    { fromLayer: 'NARRATIVE', toLayer: 'CANON_CDS', mechanism: 'Spread explosion', amplificationFactor: 2.5 }
  ]
};

const STATE_THRESHOLDS = {
  VOLATILITY_SHOCK: 20,
  LIQUIDITY_STRESS: 40,
  SYSTEMIC_EVENT: 60,
  RESOLUTION: 80
};

function calculateOverallRisk(metrics: CrisisSnapshot['systemWideMetrics']): number {
  return (
    metrics.fundingStress * 0.25 +
    metrics.creditStress * 0.25 +
    metrics.liquidityStress * 0.25 +
    metrics.correlationStress * 0.15 +
    metrics.narrativeStress * 0.10
  );
}

function determineState(overallRisk: number): CrisisState {
  if (overallRisk >= STATE_THRESHOLDS.RESOLUTION) return 'RESOLUTION';
  if (overallRisk >= STATE_THRESHOLDS.SYSTEMIC_EVENT) return 'SYSTEMIC_EVENT';
  if (overallRisk >= STATE_THRESHOLDS.LIQUIDITY_STRESS) return 'LIQUIDITY_STRESS';
  if (overallRisk >= STATE_THRESHOLDS.VOLATILITY_SHOCK) return 'VOLATILITY_SHOCK';
  return 'NORMAL';
}

function getAffectedLayers(source: StressSource): string[] {
  const mapping: Record<StressSource, string[]> = {
    'FUNDING_FREEZE': ['RFORE', 'REPO', 'CPBA'],
    'CDS_SPREAD_EXPLOSION': ['CDS', 'CORPORATE_DEBT', 'SECURITIZATION'],
    'REPO_ROLL_FAILURE': ['REPO', 'MARGIN', 'SECURITIZATION'],
    'TRANCHE_IMPAIRMENT': ['SECURITIZATION', 'SPV', 'ETN'],
    'NARRATIVE_SHOCK': ['NARRATIVE', 'CONTINUITY_NOTES', 'CANON_CDS'],
    'RFORE_SPIKE': ['RFORE', 'IRS', 'TRS', 'REPO'],
    'CORRELATION_BREAKDOWN': ['MULTIVERSE_BASIS', 'SECURITIZATION', 'CDS'],
    'MARGIN_CASCADE': ['MARGIN', 'REPO', 'DERIVATIVES'],
    'EXTERNAL_SHOCK': ['ALL']
  };
  return mapping[source] || [];
}

export function getCurrentState(): CrisisState {
  return state.currentState;
}

export function getCrisisId(): string | null {
  return state.crisisId;
}

export function injectStress(source: StressSource, severity: number, details?: string): StressEvent {
  const id = `STRESS-${uuidv4().slice(0, 8).toUpperCase()}`;
  const now = new Date();
  
  if (!state.crisisId && severity >= STATE_THRESHOLDS.VOLATILITY_SHOCK) {
    state.crisisId = `CRISIS-${uuidv4().slice(0, 8).toUpperCase()}`;
  }
  
  const affectedLayers = getAffectedLayers(source);
  const propagatedTo: string[] = [];
  
  for (const layer of affectedLayers) {
    const paths = PROPAGATION_MATRIX[layer] || [];
    for (const path of paths) {
      propagatedTo.push(path.toLayer);
      state.propagationPaths.push(path);
    }
  }
  
  const event: StressEvent = {
    id,
    source,
    severity,
    timestamp: now,
    affectedLayers,
    propagatedTo: [...new Set(propagatedTo)],
    resolved: false
  };
  
  state.stressEvents.set(id, event);
  
  updateSystemState();
  
  recordReplayStep({
    event: `Stress injected: ${source}`,
    decisions: [{
      timestamp: now,
      actor: 'SYSTEM',
      action: `Injected ${source} stress at severity ${severity}`,
      impact: 'NEGATIVE',
      outcome: details || 'Stress propagating'
    }]
  });
  
  return event;
}

export function resolveStress(stressId: string): boolean {
  const event = state.stressEvents.get(stressId);
  if (!event || event.resolved) return false;
  
  event.resolved = true;
  event.resolvedAt = new Date();
  
  updateSystemState();
  
  recordReplayStep({
    event: `Stress resolved: ${event.source}`,
    decisions: [{
      timestamp: new Date(),
      actor: 'SYSTEM',
      action: `Resolved ${event.source} stress`,
      impact: 'POSITIVE',
      outcome: 'Stress removed from system'
    }]
  });
  
  return true;
}

function updateSystemState(): void {
  const activeEvents = Array.from(state.stressEvents.values()).filter(e => !e.resolved);
  
  const metrics = {
    fundingStress: 0,
    creditStress: 0,
    liquidityStress: 0,
    correlationStress: 0,
    narrativeStress: 0,
    overallRisk: 0
  };
  
  for (const event of activeEvents) {
    const contribution = event.severity / 100;
    
    switch (event.source) {
      case 'FUNDING_FREEZE':
      case 'RFORE_SPIKE':
        metrics.fundingStress = Math.min(100, metrics.fundingStress + event.severity);
        break;
      case 'CDS_SPREAD_EXPLOSION':
      case 'TRANCHE_IMPAIRMENT':
        metrics.creditStress = Math.min(100, metrics.creditStress + event.severity);
        break;
      case 'REPO_ROLL_FAILURE':
      case 'MARGIN_CASCADE':
        metrics.liquidityStress = Math.min(100, metrics.liquidityStress + event.severity);
        break;
      case 'CORRELATION_BREAKDOWN':
        metrics.correlationStress = Math.min(100, metrics.correlationStress + event.severity);
        break;
      case 'NARRATIVE_SHOCK':
        metrics.narrativeStress = Math.min(100, metrics.narrativeStress + event.severity);
        break;
      case 'EXTERNAL_SHOCK':
        metrics.fundingStress = Math.min(100, metrics.fundingStress + event.severity * 0.5);
        metrics.creditStress = Math.min(100, metrics.creditStress + event.severity * 0.5);
        metrics.liquidityStress = Math.min(100, metrics.liquidityStress + event.severity * 0.5);
        break;
    }
  }
  
  metrics.overallRisk = calculateOverallRisk(metrics);
  
  const newState = determineState(metrics.overallRisk);
  const previousState = state.currentState;
  state.currentState = newState;
  
  const affectedEntities = [...new Set(activeEvents.flatMap(e => e.affectedLayers))];
  
  const snapshot: CrisisSnapshot = {
    id: `SNAP-${uuidv4().slice(0, 8).toUpperCase()}`,
    state: newState,
    timestamp: new Date(),
    activeStressors: activeEvents,
    systemWideMetrics: metrics,
    affectedEntities,
    scarringApplied: newState === 'RESOLUTION' || newState === 'SCARRED'
  };
  
  state.snapshots.push(snapshot);
  
  if (previousState !== 'SCARRED' && newState === 'RESOLUTION') {
    applyScarring(affectedEntities);
  }
}

function applyScarring(affectedEntities: string[]): void {
  const now = new Date();
  const duration = 90;
  
  for (const entityId of affectedEntities) {
    const effects: ScarringEffect[] = [
      {
        entityId,
        type: 'FUNDING_PENALTY',
        severity: 0.15,
        duration,
        appliedAt: now,
        expiresAt: new Date(now.getTime() + duration * 24 * 60 * 60 * 1000)
      },
      {
        entityId,
        type: 'LEVERAGE_CAP',
        severity: 0.20,
        duration,
        appliedAt: now,
        expiresAt: new Date(now.getTime() + duration * 24 * 60 * 60 * 1000)
      }
    ];
    
    state.scarringEffects.push(...effects);
  }
  
  state.currentState = 'SCARRED';
}

export function detectPointOfNoReturn(entityId: string, entityType: string): PointOfNoReturn | null {
  const activeEvents = Array.from(state.stressEvents.values()).filter(e => !e.resolved);
  const entityStress = activeEvents.filter(e => e.affectedLayers.includes(entityType));
  
  const totalSeverity = entityStress.reduce((sum, e) => sum + e.severity, 0);
  
  if (totalSeverity >= 80 && state.currentState === 'SYSTEMIC_EVENT') {
    const ponr: PointOfNoReturn = {
      entityId,
      entityType,
      detectedAt: new Date(),
      reason: `Combined stress severity ${totalSeverity} in ${state.currentState} state`,
      liquidityDeathGuaranteed: totalSeverity >= 90,
      noRecoveryPossible: totalSeverity >= 95
    };
    
    state.pointsOfNoReturn.push(ponr);
    
    recordReplayStep({
      event: `Point of no return detected for ${entityId}`,
      decisions: [{
        timestamp: new Date(),
        actor: 'SYSTEM',
        action: 'PONR_DETECTED',
        impact: 'NEGATIVE',
        outcome: ponr.reason
      }]
    });
    
    return ponr;
  }
  
  return null;
}

export function recordDecision(actor: string, action: string, impact: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE', outcome: string): void {
  const entry: DecisionEntry = {
    timestamp: new Date(),
    actor,
    action,
    impact,
    outcome
  };
  
  state.decisionLedger.push(entry);
}

function recordReplayStep(data: { event: string; decisions: DecisionEntry[] }): void {
  const metrics: Record<string, number> = {};
  const lastSnapshot = state.snapshots[state.snapshots.length - 1];
  
  if (lastSnapshot) {
    Object.assign(metrics, lastSnapshot.systemWideMetrics);
  }
  
  const step: ReplayStep = {
    stepNumber: state.replayBuffer.length + 1,
    timestamp: new Date(),
    event: data.event,
    systemState: state.currentState,
    metrics,
    decisions: data.decisions,
    counterfactualAvailable: true
  };
  
  state.replayBuffer.push(step);
}

export function generateAutopsyReport(): AutopsyReport | null {
  if (!state.crisisId) return null;
  
  const stressEvents = Array.from(state.stressEvents.values());
  const firstEvent = stressEvents.reduce((earliest, e) => 
    e.timestamp < earliest.timestamp ? e : earliest, stressEvents[0]);
  const lastEvent = stressEvents.reduce((latest, e) => 
    e.timestamp > latest.timestamp ? e : latest, stressEvents[0]);
  
  const peakSnapshot = state.snapshots.reduce((peak, s) => 
    s.systemWideMetrics.overallRisk > (peak?.systemWideMetrics.overallRisk || 0) ? s : peak, 
    state.snapshots[0]);
  
  const accountabilityEntries: AccountabilityEntry[] = [];
  const actorActions = new Map<string, string[]>();
  
  for (const decision of state.decisionLedger) {
    const actions = actorActions.get(decision.actor) || [];
    actions.push(decision.action);
    actorActions.set(decision.actor, actions);
  }
  
  for (const [actor, actions] of actorActions) {
    const negativeActions = state.decisionLedger.filter(
      d => d.actor === actor && d.impact === 'NEGATIVE'
    ).length;
    const totalActions = actions.length;
    const score = Math.round(100 * (1 - negativeActions / Math.max(1, totalActions)));
    
    accountabilityEntries.push({
      entityId: actor,
      role: 'PARTICIPANT',
      actions,
      responsibilityScore: score
    });
  }
  
  const report: AutopsyReport = {
    crisisId: state.crisisId,
    startTime: firstEvent?.timestamp || new Date(),
    endTime: state.currentState === 'SCARRED' ? new Date() : undefined,
    peakState: peakSnapshot?.state || state.currentState,
    stressEvents,
    propagationPaths: [...state.propagationPaths],
    pointsOfNoReturn: [...state.pointsOfNoReturn],
    decisionLedger: [...state.decisionLedger],
    accountabilityAssignments: accountabilityEntries,
    lessonsLearned: generateLessonsLearned(stressEvents)
  };
  
  state.autopsyReports.push(report);
  
  return report;
}

function generateLessonsLearned(events: StressEvent[]): string[] {
  const lessons: string[] = [];
  
  const sources = new Set(events.map(e => e.source));
  
  if (sources.has('FUNDING_FREEZE')) {
    lessons.push('Maintain adequate liquidity buffers during normal periods');
  }
  if (sources.has('CDS_SPREAD_EXPLOSION')) {
    lessons.push('Monitor credit exposure concentrations');
  }
  if (sources.has('CORRELATION_BREAKDOWN')) {
    lessons.push('Diversification assumptions fail during systemic stress');
  }
  if (sources.has('NARRATIVE_SHOCK')) {
    lessons.push('Narrative risk requires dedicated hedging strategies');
  }
  
  if (state.pointsOfNoReturn.length > 0) {
    lessons.push('Early intervention is critical - delayed action leads to point of no return');
  }
  
  return lessons;
}

export function getReplayBuffer(): ReplayStep[] {
  return [...state.replayBuffer];
}

export function replayStep(stepNumber: number): ReplayStep | null {
  return state.replayBuffer.find(s => s.stepNumber === stepNumber) || null;
}

export function getSnapshots(): CrisisSnapshot[] {
  return [...state.snapshots];
}

export function getLatestSnapshot(): CrisisSnapshot | null {
  return state.snapshots[state.snapshots.length - 1] || null;
}

export function getScarringEffects(): ScarringEffect[] {
  return [...state.scarringEffects];
}

export function getActiveScarring(entityId: string): ScarringEffect[] {
  const now = new Date();
  return state.scarringEffects.filter(
    e => e.entityId === entityId && e.expiresAt > now
  );
}

export function getPropagationPaths(): PropagationPath[] {
  return [...state.propagationPaths];
}

export function getStatistics(): {
  currentState: CrisisState;
  activeStressors: number;
  resolvedStressors: number;
  totalSnapshots: number;
  pointsOfNoReturn: number;
  decisionsRecorded: number;
  scarringEffects: number;
  autopsyReports: number;
} {
  const events = Array.from(state.stressEvents.values());
  
  return {
    currentState: state.currentState,
    activeStressors: events.filter(e => !e.resolved).length,
    resolvedStressors: events.filter(e => e.resolved).length,
    totalSnapshots: state.snapshots.length,
    pointsOfNoReturn: state.pointsOfNoReturn.length,
    decisionsRecorded: state.decisionLedger.length,
    scarringEffects: state.scarringEffects.length,
    autopsyReports: state.autopsyReports.length
  };
}

export function resetEngine(): void {
  state.currentState = 'NORMAL';
  state.crisisId = null;
  state.stressEvents.clear();
  state.snapshots.length = 0;
  state.propagationPaths.length = 0;
  state.pointsOfNoReturn.length = 0;
  state.decisionLedger.length = 0;
  state.scarringEffects.length = 0;
  state.replayBuffer.length = 0;
  state.autopsyReports.length = 0;
}
