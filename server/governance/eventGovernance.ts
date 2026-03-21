/**
 * PHASE 6 — EVENT GOVERNANCE (CONSTITUTIONAL LAYER)
 * 
 * This phase does not add power. It adds permission.
 * Nothing meaningful happens unless it passes governance.
 * 
 * LOCKED RULES:
 * - Observation is free. Action is expensive.
 * - No item may exist in two states.
 * - No state may downgrade upward automatically.
 * - One headline never moves the system.
 * - Five aligned signals might.
 */

import { createClient } from '@supabase/supabase-js';
import { RorschachResult, StakeholderAnalysis } from '../ppib/rorschachLayer.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export type EventQualificationState = 'NOISE' | 'SIGNAL' | 'EVENT' | 'SHOCK_REQUEST';

export type OracleVerdict = 'APPROVE' | 'DEFER' | 'REJECT';

export type ShieldDecision = 'ALLOW' | 'BLOCK';

export interface QualifiedEvent {
  id: string;
  storyId: string;
  headline: string;
  qualificationState: EventQualificationState;
  convergenceScore: number;
  sourceCount: number;
  sentimentAlignment: number;
  exposureRelevance: number;
  persistenceHours: number;
  affectedExposures: string[];
  createdAt: Date;
  expiresAt: Date | null;
  oracleVerdict: OracleVerdict | null;
  oracleVerdictAt: Date | null;
  oracleReasoning: string | null;
  shieldDecision: ShieldDecision | null;
  shieldDecisionAt: Date | null;
  shieldReasoning: string | null;
  isExecuted: boolean;
  executedAt: Date | null;
}

export interface SignalCluster {
  exposureId: string;
  exposureName: string;
  signals: Array<{
    storyId: string;
    headline: string;
    sentiment: number;
    magnitude: string;
    sourceId: string;
    publishedAt: Date;
  }>;
  netSentiment: number;
  alignmentScore: number;
  persistenceHours: number;
}

const CONVERGENCE_THRESHOLDS = {
  NOISE: 0,
  SIGNAL: 25,
  EVENT: 60,
  SHOCK_REQUEST: 85,
};

const MIN_SOURCES_FOR_EVENT = 3;
const MIN_ALIGNMENT_FOR_EVENT = 0.6;
const MIN_PERSISTENCE_HOURS = 4;
const SHOCK_KEYWORDS = [
  'death', 'dies', 'passed away', 'deceased',
  'bankruptcy', 'collapse', 'shutdown',
  'scandal', 'arrested', 'indicted',
  'cancelled', 'terminated', 'axed',
  'acquisition', 'merger', 'bought',
];

function detectShockPattern(headlines: string[]): boolean {
  const lowerHeadlines = headlines.map(h => h.toLowerCase());
  return SHOCK_KEYWORDS.some(keyword => 
    lowerHeadlines.filter(h => h.includes(keyword)).length >= 2
  );
}

function calculateSentimentAlignment(sentiments: number[]): number {
  if (sentiments.length < 2) return 0;
  
  const positiveCount = sentiments.filter(s => s > 10).length;
  const negativeCount = sentiments.filter(s => s < -10).length;
  const total = sentiments.length;
  
  const dominantDirection = Math.max(positiveCount, negativeCount);
  return dominantDirection / total;
}

function calculateConvergenceScore(cluster: SignalCluster): number {
  const sourceWeight = Math.min(cluster.signals.length / 5, 1) * 40;
  const alignmentWeight = cluster.alignmentScore * 40;
  const persistenceWeight = Math.min(cluster.persistenceHours / 24, 1) * 20;
  
  return Math.round(sourceWeight + alignmentWeight + persistenceWeight);
}

function determineQualificationState(
  convergenceScore: number,
  sourceCount: number,
  alignmentScore: number,
  persistenceHours: number,
  hasShockPattern: boolean
): EventQualificationState {
  if (hasShockPattern && convergenceScore >= CONVERGENCE_THRESHOLDS.SHOCK_REQUEST) {
    return 'SHOCK_REQUEST';
  }
  
  if (
    convergenceScore >= CONVERGENCE_THRESHOLDS.EVENT &&
    sourceCount >= MIN_SOURCES_FOR_EVENT &&
    alignmentScore >= MIN_ALIGNMENT_FOR_EVENT &&
    persistenceHours >= MIN_PERSISTENCE_HOURS
  ) {
    return 'EVENT';
  }
  
  if (convergenceScore >= CONVERGENCE_THRESHOLDS.SIGNAL) {
    return 'SIGNAL';
  }
  
  return 'NOISE';
}

export async function qualifyObservation(
  rorschachResults: RorschachResult[]
): Promise<Map<string, QualifiedEvent>> {
  const qualifiedEvents = new Map<string, QualifiedEvent>();
  
  const exposureClusters = new Map<string, SignalCluster>();
  
  for (const result of rorschachResults) {
    for (const impact of result.impacts) {
      if (!exposureClusters.has(impact.entityId)) {
        exposureClusters.set(impact.entityId, {
          exposureId: impact.entityId,
          exposureName: impact.entityTicker,
          signals: [],
          netSentiment: 0,
          alignmentScore: 0,
          persistenceHours: 0,
        });
      }
      
      const cluster = exposureClusters.get(impact.entityId)!;
      cluster.signals.push({
        storyId: result.storyId,
        headline: result.headline,
        sentiment: impact.polarityScore,
        magnitude: impact.impactMagnitude,
        sourceId: result.storyId,
        publishedAt: result.analyzedAt,
      });
    }
  }
  
  for (const [exposureId, cluster] of exposureClusters) {
    if (cluster.signals.length === 0) continue;
    
    const sentiments = cluster.signals.map(s => s.sentiment);
    cluster.netSentiment = sentiments.reduce((a, b) => a + b, 0) / sentiments.length;
    cluster.alignmentScore = calculateSentimentAlignment(sentiments);
    
    const timestamps = cluster.signals.map(s => s.publishedAt.getTime());
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    cluster.persistenceHours = (maxTime - minTime) / (1000 * 60 * 60);
    
    const convergenceScore = calculateConvergenceScore(cluster);
    const headlines = cluster.signals.map(s => s.headline);
    const hasShockPattern = detectShockPattern(headlines);
    
    const qualificationState = determineQualificationState(
      convergenceScore,
      cluster.signals.length,
      cluster.alignmentScore,
      cluster.persistenceHours,
      hasShockPattern
    );
    
    const eventId = `evt_${exposureId}_${Date.now()}`;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    
    qualifiedEvents.set(eventId, {
      id: eventId,
      storyId: cluster.signals[0].storyId,
      headline: cluster.signals[0].headline,
      qualificationState,
      convergenceScore,
      sourceCount: cluster.signals.length,
      sentimentAlignment: cluster.alignmentScore,
      exposureRelevance: 1.0,
      persistenceHours: cluster.persistenceHours,
      affectedExposures: [exposureId],
      createdAt: new Date(),
      expiresAt,
      oracleVerdict: null,
      oracleVerdictAt: null,
      oracleReasoning: null,
      shieldDecision: null,
      shieldDecisionAt: null,
      shieldReasoning: null,
      isExecuted: false,
      executedAt: null,
    });
  }
  
  return qualifiedEvents;
}

const STATE_ORDERING: Record<EventQualificationState, number> = {
  'NOISE': 0,
  'SIGNAL': 1,
  'EVENT': 2,
  'SHOCK_REQUEST': 3,
};

export async function persistQualifiedEvent(event: QualifiedEvent): Promise<void> {
  const exposureKey = event.affectedExposures.sort().join('|');
  const windowStart = new Date();
  windowStart.setHours(windowStart.getHours() - 24);
  
  const { data: existing } = await supabase
    .from('governance_events')
    .select('id, qualification_state')
    .contains('affected_exposures', event.affectedExposures)
    .gte('created_at', windowStart.toISOString())
    .order('created_at', { ascending: false })
    .limit(1);
  
  if (existing && existing.length > 0) {
    const existingState = existing[0].qualification_state as EventQualificationState;
    const newOrder = STATE_ORDERING[event.qualificationState];
    const existingOrder = STATE_ORDERING[existingState];
    
    if (newOrder < existingOrder) {
      console.log(`[GOVERNANCE] State downgrade blocked: ${existingState} → ${event.qualificationState}`);
      return;
    }
    
    if (newOrder > existingOrder) {
      const { error: updateError } = await supabase
        .from('governance_events')
        .update({
          qualification_state: event.qualificationState,
          convergence_score: event.convergenceScore,
          source_count: event.sourceCount,
          sentiment_alignment: event.sentimentAlignment,
          persistence_hours: event.persistenceHours,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing[0].id);
      
      if (updateError) {
        console.error('[GOVERNANCE] Failed to upgrade state:', updateError.message);
      } else {
        console.log(`[GOVERNANCE] State upgraded: ${existingState} → ${event.qualificationState}`);
      }
      return;
    }
    
    return;
  }
  
  const { error } = await supabase
    .from('governance_events')
    .insert({
      id: event.id,
      story_id: event.storyId,
      headline: event.headline,
      qualification_state: event.qualificationState,
      convergence_score: event.convergenceScore,
      source_count: event.sourceCount,
      sentiment_alignment: event.sentimentAlignment,
      exposure_relevance: event.exposureRelevance,
      persistence_hours: event.persistenceHours,
      affected_exposures: event.affectedExposures,
      expires_at: event.expiresAt?.toISOString(),
      oracle_verdict: event.oracleVerdict,
      oracle_verdict_at: event.oracleVerdictAt?.toISOString(),
      oracle_reasoning: event.oracleReasoning,
      shield_decision: event.shieldDecision,
      shield_decision_at: event.shieldDecisionAt?.toISOString(),
      shield_reasoning: event.shieldReasoning,
      is_executed: event.isExecuted,
      executed_at: event.executedAt?.toISOString(),
    });
  
  if (error) {
    console.error('[GOVERNANCE] Failed to persist event:', error.message);
  }
}

export async function getEventsPendingOracle(): Promise<QualifiedEvent[]> {
  const { data, error } = await supabase
    .from('governance_events')
    .select('*')
    .in('qualification_state', ['EVENT', 'SHOCK_REQUEST'])
    .is('oracle_verdict', null)
    .gt('expires_at', new Date().toISOString());
  
  if (error || !data) return [];
  
  return data.map(row => ({
    id: row.id,
    storyId: row.story_id,
    headline: row.headline,
    qualificationState: row.qualification_state,
    convergenceScore: row.convergence_score,
    sourceCount: row.source_count,
    sentimentAlignment: row.sentiment_alignment,
    exposureRelevance: row.exposure_relevance,
    persistenceHours: row.persistence_hours,
    affectedExposures: row.affected_exposures,
    createdAt: new Date(row.created_at),
    expiresAt: row.expires_at ? new Date(row.expires_at) : null,
    oracleVerdict: row.oracle_verdict,
    oracleVerdictAt: row.oracle_verdict_at ? new Date(row.oracle_verdict_at) : null,
    oracleReasoning: row.oracle_reasoning,
    shieldDecision: row.shield_decision,
    shieldDecisionAt: row.shield_decision_at ? new Date(row.shield_decision_at) : null,
    shieldReasoning: row.shield_reasoning,
    isExecuted: row.is_executed,
    executedAt: row.executed_at ? new Date(row.executed_at) : null,
  }));
}

export async function getEventStats(): Promise<{
  noise: number;
  signal: number;
  event: number;
  shockRequest: number;
  pendingOracle: number;
  approved: number;
  rejected: number;
  executed: number;
}> {
  const { data, error } = await supabase
    .from('governance_events')
    .select('qualification_state, oracle_verdict, is_executed');
  
  if (error || !data) {
    return {
      noise: 0,
      signal: 0,
      event: 0,
      shockRequest: 0,
      pendingOracle: 0,
      approved: 0,
      rejected: 0,
      executed: 0,
    };
  }
  
  return {
    noise: data.filter(e => e.qualification_state === 'NOISE').length,
    signal: data.filter(e => e.qualification_state === 'SIGNAL').length,
    event: data.filter(e => e.qualification_state === 'EVENT').length,
    shockRequest: data.filter(e => e.qualification_state === 'SHOCK_REQUEST').length,
    pendingOracle: data.filter(e => 
      ['EVENT', 'SHOCK_REQUEST'].includes(e.qualification_state) && 
      !e.oracle_verdict
    ).length,
    approved: data.filter(e => e.oracle_verdict === 'APPROVE').length,
    rejected: data.filter(e => e.oracle_verdict === 'REJECT').length,
    executed: data.filter(e => e.is_executed).length,
  };
}

console.log('[GOVERNANCE] Event governance module loaded');
console.log('[GOVERNANCE] Observation is free. Action is expensive.');
