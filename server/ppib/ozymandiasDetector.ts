/**
 * P.P.I.B. PHASE 5 — OZYMANDIAS CASCADE DETECTION
 * 
 * Multi-Axis Signal Convergence Detector
 * Identifies when multiple stories point to the same outcome.
 * 
 * LOCKED RULES:
 * - News does NOT move prices, does NOT execute trades
 * - Cascades are INFORMATIONAL ONLY
 * - No automatic trading based on cascade detection
 * - Provides context for human decision-making
 * 
 * Cascade Scoring Formula:
 * CascadePotential = (Breadth × 0.3) + (Depth × 0.4) + (Recency × 0.3)
 * 
 * Where:
 * - Breadth = normalized story count × source diversity
 * - Depth = average conviction × polarity alignment
 * - Recency = time-weighted freshness score
 */

export type CascadeTier = 'dormant' | 'brewing' | 'active' | 'critical';
export type CascadePhase = 'detection' | 'confirmation' | 'acceleration' | 'peak' | 'dissipation';
export type AlignedPolarity = 'bullish' | 'bearish' | 'mixed';

export interface StorySignal {
  storyId: string;
  sourceId: string;
  publishedAt: Date;
  polarityScore: number;
  convictionScore: number;
  entityTickers: string[];
}

export interface CascadeCluster {
  id?: string;
  clusterName: string;
  primaryTicker: string;
  storyCount: number;
  sourceCount: number;
  entityBreadth: number;
  breadthScore: number;
  depthScore: number;
  recencyScore: number;
  cascadePotential: number;
  alignedPolarity: AlignedPolarity;
  avgConviction: number;
  cascadeTier: CascadeTier;
  cascadePhase: CascadePhase;
  windowStart: Date;
  windowEnd: Date;
  storyIds: string[];
}

export interface DetectionResult {
  clusters: CascadeCluster[];
  totalStoriesAnalyzed: number;
  cascadesDetected: number;
  criticalCascades: number;
  activeCascades: number;
  brewingCascades: number;
  detectedAt: Date;
}

const WINDOW_HOURS = 24;
const MIN_STORIES_FOR_CASCADE = 2;
const MAX_STORIES_FOR_NORMALIZATION = 10;

function calculateBreadthScore(
  storyCount: number,
  sourceCount: number,
  entityBreadth: number
): number {
  const storyScore = Math.min(100, (storyCount / MAX_STORIES_FOR_NORMALIZATION) * 100);
  
  const sourceRatio = storyCount > 0 ? sourceCount / storyCount : 0;
  const sourceDiversity = sourceRatio * 100;
  
  const entityScore = Math.min(100, entityBreadth * 20);
  
  return Math.round((storyScore * 0.4) + (sourceDiversity * 0.35) + (entityScore * 0.25));
}

function calculateDepthScore(
  stories: StorySignal[],
  alignedPolarity: AlignedPolarity
): { score: number; avgConviction: number } {
  if (stories.length === 0) {
    return { score: 0, avgConviction: 0 };
  }
  
  const avgConviction = Math.round(
    stories.reduce((sum, s) => sum + s.convictionScore, 0) / stories.length
  );
  
  const polarities = stories.map(s => s.polarityScore);
  const avgPolarity = polarities.reduce((sum, p) => sum + p, 0) / polarities.length;
  const polarityVariance = polarities.reduce((sum, p) => sum + Math.pow(p - avgPolarity, 2), 0) / polarities.length;
  const polarityStdDev = Math.sqrt(polarityVariance);
  
  const alignmentScore = alignedPolarity === 'mixed' 
    ? 50 
    : Math.max(0, 100 - polarityStdDev);
  
  const score = Math.round((avgConviction * 0.6) + (alignmentScore * 0.4));
  
  return { score, avgConviction };
}

function calculateRecencyScore(stories: StorySignal[], windowEnd: Date): number {
  if (stories.length === 0) return 0;
  
  const windowEndMs = windowEnd.getTime();
  const windowHoursMs = WINDOW_HOURS * 60 * 60 * 1000;
  
  let totalWeight = 0;
  
  for (const story of stories) {
    const ageMs = windowEndMs - story.publishedAt.getTime();
    const ageRatio = Math.max(0, 1 - (ageMs / windowHoursMs));
    totalWeight += ageRatio * 100;
  }
  
  return Math.round(totalWeight / stories.length);
}

function determineCascadeTier(potential: number): CascadeTier {
  if (potential >= 75) return 'critical';
  if (potential >= 50) return 'active';
  if (potential >= 25) return 'brewing';
  return 'dormant';
}

function determineCascadePhase(
  stories: StorySignal[],
  windowStart: Date,
  windowEnd: Date
): CascadePhase {
  if (stories.length < MIN_STORIES_FOR_CASCADE) {
    return 'detection';
  }
  
  const windowMid = new Date((windowStart.getTime() + windowEnd.getTime()) / 2);
  
  const earlyStories = stories.filter(s => s.publishedAt < windowMid);
  const lateStories = stories.filter(s => s.publishedAt >= windowMid);
  
  const earlyRatio = earlyStories.length / stories.length;
  
  if (earlyRatio > 0.7) {
    return 'dissipation';
  }
  
  if (earlyRatio > 0.5) {
    return 'peak';
  }
  
  if (lateStories.length > earlyStories.length) {
    return 'acceleration';
  }
  
  return 'confirmation';
}

function determineAlignedPolarity(stories: StorySignal[]): AlignedPolarity {
  if (stories.length === 0) return 'mixed';
  
  const bullish = stories.filter(s => s.polarityScore > 20).length;
  const bearish = stories.filter(s => s.polarityScore < -20).length;
  
  if (bullish > stories.length * 0.6 && bearish < stories.length * 0.2) {
    return 'bullish';
  }
  
  if (bearish > stories.length * 0.6 && bullish < stories.length * 0.2) {
    return 'bearish';
  }
  
  return 'mixed';
}

export function detectCascades(
  stories: StorySignal[],
  windowEnd: Date = new Date()
): DetectionResult {
  const windowStart = new Date(windowEnd.getTime() - (WINDOW_HOURS * 60 * 60 * 1000));
  
  const storiesInWindow = stories.filter(s => 
    s.publishedAt >= windowStart && s.publishedAt <= windowEnd
  );
  
  const tickerGroups = new Map<string, StorySignal[]>();
  
  for (const story of storiesInWindow) {
    for (const ticker of story.entityTickers) {
      if (!tickerGroups.has(ticker)) {
        tickerGroups.set(ticker, []);
      }
      tickerGroups.get(ticker)!.push(story);
    }
  }
  
  const clusters: CascadeCluster[] = [];
  
  for (const [ticker, tickerStories] of tickerGroups) {
    if (tickerStories.length < MIN_STORIES_FOR_CASCADE) {
      continue;
    }
    
    const uniqueSources = new Set(tickerStories.map(s => s.sourceId));
    const sourceCount = uniqueSources.size;
    
    const relatedTickers = new Set<string>();
    for (const story of tickerStories) {
      for (const t of story.entityTickers) {
        relatedTickers.add(t);
      }
    }
    const entityBreadth = relatedTickers.size;
    
    const alignedPolarity = determineAlignedPolarity(tickerStories);
    const breadthScore = calculateBreadthScore(tickerStories.length, sourceCount, entityBreadth);
    const { score: depthScore, avgConviction } = calculateDepthScore(tickerStories, alignedPolarity);
    const recencyScore = calculateRecencyScore(tickerStories, windowEnd);
    
    const cascadePotential = Math.round(
      (breadthScore * 0.3) + (depthScore * 0.4) + (recencyScore * 0.3)
    );
    
    const cascadeTier = determineCascadeTier(cascadePotential);
    const cascadePhase = determineCascadePhase(tickerStories, windowStart, windowEnd);
    
    const polarityDirection = alignedPolarity === 'bullish' ? 'positive' : 
                             alignedPolarity === 'bearish' ? 'negative' : 'mixed';
    const clusterName = `${ticker} ${polarityDirection} convergence (${tickerStories.length} stories)`;
    
    clusters.push({
      clusterName,
      primaryTicker: ticker,
      storyCount: tickerStories.length,
      sourceCount,
      entityBreadth,
      breadthScore,
      depthScore,
      recencyScore,
      cascadePotential,
      alignedPolarity,
      avgConviction,
      cascadeTier,
      cascadePhase,
      windowStart,
      windowEnd,
      storyIds: tickerStories.map(s => s.storyId),
    });
  }
  
  clusters.sort((a, b) => b.cascadePotential - a.cascadePotential);
  
  return {
    clusters,
    totalStoriesAnalyzed: storiesInWindow.length,
    cascadesDetected: clusters.length,
    criticalCascades: clusters.filter(c => c.cascadeTier === 'critical').length,
    activeCascades: clusters.filter(c => c.cascadeTier === 'active').length,
    brewingCascades: clusters.filter(c => c.cascadeTier === 'brewing').length,
    detectedAt: new Date(),
  };
}

export function getCascadeExpirationTime(cluster: CascadeCluster): Date {
  const baseHours = 24;
  
  const tierMultiplier = {
    'critical': 2.0,
    'active': 1.5,
    'brewing': 1.0,
    'dormant': 0.5,
  };
  
  const expirationHours = baseHours * tierMultiplier[cluster.cascadeTier];
  const expiresAt = new Date(cluster.windowEnd);
  expiresAt.setHours(expiresAt.getHours() + expirationHours);
  
  return expiresAt;
}

export default {
  detectCascades,
  getCascadeExpirationTime,
  calculateBreadthScore,
  calculateDepthScore,
  calculateRecencyScore,
  determineCascadeTier,
  determineAlignedPolarity,
  WINDOW_HOURS,
  MIN_STORIES_FOR_CASCADE,
};
