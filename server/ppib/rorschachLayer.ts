/**
 * P.P.I.B. PHASE 3 — RORSCHACH LAYER
 * 
 * Stakeholder Decomposition Engine
 * Analyzes news stories to identify winners, losers, and uncertainty.
 * 
 * LOCKED RULES:
 * - News does NOT move prices, does NOT execute trades
 * - Only provides context, asymmetry, and memory
 * - Sentiment is informational only
 */

export type StakeholderRole = 'winner' | 'loser' | 'neutral' | 'uncertain';
export type ImpactMagnitude = 'negligible' | 'minor' | 'moderate' | 'major' | 'transformative';
export type ImpactTimeframe = 'immediate' | 'short_term' | 'medium_term' | 'long_term';

export interface SentimentSignal {
  term: string;
  weight: number;
  category: 'positive' | 'negative' | 'uncertainty' | 'magnitude';
}

export interface StakeholderAnalysis {
  entityId: string;
  entityTicker: string;
  entityType: string;
  stakeholderRole: StakeholderRole;
  polarityScore: number;
  convictionScore: number;
  uncertaintyScore: number;
  impactMagnitude: ImpactMagnitude;
  impactTimeframe: ImpactTimeframe;
  sentimentSignals: SentimentSignal[];
  reasoningNotes: string;
}

export interface RorschachResult {
  storyId: string;
  headline: string;
  impacts: StakeholderAnalysis[];
  overallSentiment: 'bullish' | 'bearish' | 'mixed' | 'neutral';
  totalWinners: number;
  totalLosers: number;
  totalNeutral: number;
  totalUncertain: number;
  analyzedAt: Date;
}

const POSITIVE_LEXICON: Record<string, number> = {
  'announced': 15,
  'launching': 20,
  'release': 15,
  'new series': 25,
  'bestseller': 30,
  'record': 25,
  'success': 20,
  'acclaimed': 20,
  'award': 25,
  'milestone': 20,
  'expansion': 20,
  'partnership': 15,
  'acquisition': 10,
  'revival': 25,
  'return': 15,
  'comeback': 20,
  'exclusive': 15,
  'limited edition': 20,
  'variant': 10,
  'first appearance': 35,
  'key issue': 30,
  'sold out': 25,
  'hot': 15,
  'trending': 15,
  'blockbuster': 25,
  'hit': 15,
  'popular': 10,
  'fan favorite': 15,
  'movie': 20,
  'film': 20,
  'tv series': 20,
  'streaming': 15,
  'adaptation': 20,
  'reprint': -5,
  'second print': -5,
};

const NEGATIVE_LEXICON: Record<string, number> = {
  'cancelled': -35,
  'cancellation': -35,
  'delayed': -20,
  'delay': -20,
  'controversy': -25,
  'lawsuit': -30,
  'scandal': -35,
  'death': -15,
  'dies': -15,
  'passed away': -10,
  'retired': -10,
  'leaving': -15,
  'departure': -15,
  'fired': -25,
  'layoffs': -30,
  'bankruptcy': -40,
  'decline': -20,
  'failed': -25,
  'flop': -25,
  'disappointing': -20,
  'poor sales': -30,
  'criticism': -15,
  'backlash': -25,
  'reboot': -5,
  'relaunch': -5,
  'ended': -10,
  'finale': -5,
  'conclusion': -5,
  'hiatus': -15,
  'postponed': -15,
  'recalled': -30,
  'error': -20,
  'misprint': -10,
};

const UNCERTAINTY_LEXICON: Record<string, number> = {
  'rumor': 40,
  'rumored': 40,
  'reportedly': 35,
  'speculation': 45,
  'unconfirmed': 50,
  'sources say': 35,
  'might': 30,
  'could': 25,
  'may': 25,
  'possibly': 35,
  'potential': 20,
  'expected': 15,
  'anticipated': 15,
  'planned': 10,
  'considering': 30,
  'exploring': 25,
  'in talks': 35,
  'negotiations': 30,
  'under development': 20,
  'tba': 40,
  'tbd': 40,
  'unknown': 50,
};

const MAGNITUDE_LEXICON: Record<string, ImpactMagnitude> = {
  'major': 'major',
  'huge': 'major',
  'massive': 'major',
  'significant': 'moderate',
  'big': 'moderate',
  'important': 'moderate',
  'small': 'minor',
  'minor': 'minor',
  'slight': 'negligible',
  'transformative': 'transformative',
  'revolutionary': 'transformative',
  'game-changing': 'transformative',
  'industry-changing': 'transformative',
  'historic': 'transformative',
  'unprecedented': 'transformative',
};

const TIMEFRAME_KEYWORDS: Record<string, ImpactTimeframe> = {
  'today': 'immediate',
  'now': 'immediate',
  'immediately': 'immediate',
  'this week': 'immediate',
  'next week': 'short_term',
  'this month': 'short_term',
  'soon': 'short_term',
  'upcoming': 'short_term',
  'next month': 'short_term',
  'this year': 'medium_term',
  'next year': 'medium_term',
  '2025': 'medium_term',
  '2026': 'long_term',
  'future': 'long_term',
  'eventually': 'long_term',
  'long-term': 'long_term',
};

function matchWithWordBoundary(text: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
  return regex.test(text);
}

function extractSentimentSignals(text: string): {
  signals: SentimentSignal[];
  positiveScore: number;
  negativeScore: number;
  uncertaintyScore: number;
} {
  const lowerText = text.toLowerCase();
  const signals: SentimentSignal[] = [];
  let positiveScore = 0;
  let negativeScore = 0;
  let uncertaintyScore = 0;

  for (const [term, weight] of Object.entries(POSITIVE_LEXICON)) {
    if (matchWithWordBoundary(lowerText, term)) {
      signals.push({ term, weight, category: 'positive' });
      positiveScore += weight;
    }
  }

  for (const [term, weight] of Object.entries(NEGATIVE_LEXICON)) {
    if (matchWithWordBoundary(lowerText, term)) {
      signals.push({ term, weight: Math.abs(weight), category: 'negative' });
      negativeScore += Math.abs(weight);
    }
  }

  for (const [term, weight] of Object.entries(UNCERTAINTY_LEXICON)) {
    if (matchWithWordBoundary(lowerText, term)) {
      signals.push({ term, weight, category: 'uncertainty' });
      uncertaintyScore += weight;
    }
  }

  return { signals, positiveScore, negativeScore, uncertaintyScore };
}

function determineImpactMagnitude(text: string, signals: SentimentSignal[]): ImpactMagnitude {
  const lowerText = text.toLowerCase();
  
  for (const [term, magnitude] of Object.entries(MAGNITUDE_LEXICON)) {
    if (matchWithWordBoundary(lowerText, term)) {
      return magnitude;
    }
  }
  
  const totalWeight = signals.reduce((sum, s) => sum + s.weight, 0);
  
  if (totalWeight >= 80) return 'major';
  if (totalWeight >= 50) return 'moderate';
  if (totalWeight >= 25) return 'minor';
  return 'negligible';
}

function determineTimeframe(text: string): ImpactTimeframe {
  const lowerText = text.toLowerCase();
  
  for (const [term, timeframe] of Object.entries(TIMEFRAME_KEYWORDS)) {
    if (matchWithWordBoundary(lowerText, term)) {
      return timeframe;
    }
  }
  
  return 'medium_term';
}

function calculateStakeholderRole(
  positiveScore: number,
  negativeScore: number,
  uncertaintyScore: number,
  mentionType: string
): { role: StakeholderRole; reasoning: string } {
  const netSentiment = positiveScore - negativeScore;
  const totalSignalStrength = positiveScore + negativeScore;
  
  if (uncertaintyScore > 60) {
    return { 
      role: 'uncertain', 
      reasoning: `High uncertainty (${uncertaintyScore}) - unconfirmed information` 
    };
  }
  
  if (totalSignalStrength < 15) {
    return { 
      role: 'neutral', 
      reasoning: `Weak signal strength (${totalSignalStrength}) - insufficient directional data` 
    };
  }
  
  const primaryBonus = mentionType === 'primary' ? 1.3 : 1.0;
  const adjustedNet = netSentiment * primaryBonus;
  
  if (adjustedNet > 20) {
    return { 
      role: 'winner', 
      reasoning: `Strong positive sentiment (net: ${Math.round(adjustedNet)})` 
    };
  }
  
  if (adjustedNet < -20) {
    return { 
      role: 'loser', 
      reasoning: `Strong negative sentiment (net: ${Math.round(adjustedNet)})` 
    };
  }
  
  if (Math.abs(adjustedNet) <= 20 && totalSignalStrength > 30) {
    return { 
      role: 'uncertain', 
      reasoning: `Mixed signals - positive: ${positiveScore}, negative: ${negativeScore}` 
    };
  }
  
  return { 
    role: 'neutral', 
    reasoning: `Balanced sentiment (net: ${Math.round(adjustedNet)})` 
  };
}

export function analyzeStory(
  storyId: string,
  headline: string,
  summary: string | null,
  entities: Array<{
    id: string;
    entityTicker: string;
    entityType: string;
    entityName: string;
    mentionType: string;
    matchConfidence: number;
  }>
): RorschachResult {
  const fullText = `${headline} ${summary || ''}`;
  const { signals, positiveScore, negativeScore, uncertaintyScore } = extractSentimentSignals(fullText);
  
  const impacts: StakeholderAnalysis[] = [];
  
  for (const entity of entities) {
    const { role, reasoning } = calculateStakeholderRole(
      positiveScore,
      negativeScore,
      uncertaintyScore,
      entity.mentionType
    );
    
    const netSentiment = positiveScore - negativeScore;
    const polarity = Math.max(-100, Math.min(100, netSentiment * 2));
    
    const conviction = Math.min(100, Math.round(
      (positiveScore + negativeScore) * (1 - uncertaintyScore / 200) * entity.matchConfidence / 100
    ));
    
    const uncertainty = Math.min(100, uncertaintyScore);
    
    const magnitude = determineImpactMagnitude(fullText, signals);
    const timeframe = determineTimeframe(fullText);
    
    impacts.push({
      entityId: entity.id,
      entityTicker: entity.entityTicker,
      entityType: entity.entityType,
      stakeholderRole: role,
      polarityScore: polarity,
      convictionScore: conviction,
      uncertaintyScore: uncertainty,
      impactMagnitude: magnitude,
      impactTimeframe: timeframe,
      sentimentSignals: signals,
      reasoningNotes: reasoning,
    });
  }
  
  const totalWinners = impacts.filter(i => i.stakeholderRole === 'winner').length;
  const totalLosers = impacts.filter(i => i.stakeholderRole === 'loser').length;
  const totalNeutral = impacts.filter(i => i.stakeholderRole === 'neutral').length;
  const totalUncertain = impacts.filter(i => i.stakeholderRole === 'uncertain').length;
  
  let overallSentiment: 'bullish' | 'bearish' | 'mixed' | 'neutral';
  if (totalWinners > 0 && totalLosers === 0) {
    overallSentiment = 'bullish';
  } else if (totalLosers > 0 && totalWinners === 0) {
    overallSentiment = 'bearish';
  } else if (totalWinners > 0 && totalLosers > 0) {
    overallSentiment = 'mixed';
  } else {
    overallSentiment = 'neutral';
  }
  
  return {
    storyId,
    headline,
    impacts,
    overallSentiment,
    totalWinners,
    totalLosers,
    totalNeutral,
    totalUncertain,
    analyzedAt: new Date(),
  };
}

export function analyzeStoryBatch(
  stories: Array<{
    id: string;
    headline: string;
    normalizedSummary: string | null;
    entities: Array<{
      id: string;
      entityTicker: string;
      entityType: string;
      entityName: string;
      mentionType: string;
      matchConfidence: number;
    }>;
  }>
): RorschachResult[] {
  return stories
    .filter(story => story.entities.length > 0)
    .map(story => analyzeStory(
      story.id,
      story.headline,
      story.normalizedSummary,
      story.entities
    ));
}

export default {
  analyzeStory,
  analyzeStoryBatch,
  POSITIVE_LEXICON,
  NEGATIVE_LEXICON,
  UNCERTAINTY_LEXICON,
};
