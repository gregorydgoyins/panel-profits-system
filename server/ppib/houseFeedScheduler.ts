/**
 * P.P.I.B. PHASE 4 — HOUSE INTELLIGENCE ASYMMETRY
 * 
 * Feed Scheduler and Visibility Manager
 * Controls which Houses see which stories and when.
 * 
 * LOCKED RULES:
 * - Tier I: Immediate access (0 delay)
 * - Tier II: +15 minute delay
 * - Tier III: +60 minute delay
 * - Archetype determines relevance weighting
 */

export type HouseTier = 'I' | 'II' | 'III';
export type HouseArchetype = 'conservative_core' | 'balanced_institutional' | 'speculative_disruptor' | 'endgame_capital';

export interface EmbargoSchedule {
  tier: HouseTier;
  delayMinutes: number;
}

export const TIER_EMBARGO_DELAYS: Record<HouseTier, number> = {
  'I': 0,
  'II': 15,
  'III': 60,
};

export interface ArchetypeRelevanceWeights {
  institutionalBias: number;
  controversySignal: number;
  ownershipRelevance: number;
  speculativeValue: number;
}

export const ARCHETYPE_WEIGHTS: Record<HouseArchetype, ArchetypeRelevanceWeights> = {
  conservative_core: {
    institutionalBias: 1.5,
    controversySignal: 0.3,
    ownershipRelevance: 1.2,
    speculativeValue: 0.4,
  },
  balanced_institutional: {
    institutionalBias: 1.0,
    controversySignal: 0.8,
    ownershipRelevance: 1.0,
    speculativeValue: 0.8,
  },
  speculative_disruptor: {
    institutionalBias: 0.5,
    controversySignal: 1.5,
    ownershipRelevance: 0.6,
    speculativeValue: 1.6,
  },
  endgame_capital: {
    institutionalBias: 1.3,
    controversySignal: 0.4,
    ownershipRelevance: 1.8,
    speculativeValue: 0.3,
  },
};

export interface StorySignals {
  institutionalBias: number;
  controversySignal: number;
  ownershipRelevance: number;
  speculativeValue: number;
}

export interface HouseVisibilityRecord {
  houseId: string;
  houseTier: HouseTier;
  houseArchetype: HouseArchetype;
  storyId: string;
  visibilityStart: Date;
  embargoHours: number;
  visibilityWeight: number;
  archetypeRelevance: number;
  institutionalBias: number;
  controversySignal: number;
  ownershipRelevance: number;
  speculativeValue: number;
}

const INSTITUTIONAL_KEYWORDS = [
  'acquisition', 'merger', 'ipo', 'investment', 'partnership',
  'corporate', 'company', 'business', 'earnings', 'revenue',
  'market cap', 'valuation', 'industry', 'professional',
];

const CONTROVERSY_KEYWORDS = [
  'controversy', 'scandal', 'fired', 'lawsuit', 'backlash',
  'criticism', 'outrage', 'dispute', 'conflict', 'drama',
  'allegations', 'accused', 'controversy', 'controversial',
];

const OWNERSHIP_KEYWORDS = [
  'estate', 'inheritance', 'rights', 'ownership', 'acquisition',
  'sale', 'auction', 'collection', 'legacy', 'archive',
  'museum', 'donation', 'preserved', 'rare', 'unique',
];

const SPECULATIVE_KEYWORDS = [
  'variant', 'limited', 'exclusive', 'rare', 'first print',
  'hot', 'trending', 'speculation', 'flip', 'investment',
  'graded', 'cgc', 'cbcs', 'raw', 'signed', 'sketch',
  'convention', 'exclusive', 'foil', '1:100', 'ratio',
];

function matchWithWordBoundary(text: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
  return regex.test(text);
}

export function analyzeStorySignals(headline: string, summary: string | null): StorySignals {
  const fullText = `${headline} ${summary || ''}`.toLowerCase();
  
  let institutionalBias = 0;
  let controversySignal = 0;
  let ownershipRelevance = 0;
  let speculativeValue = 0;
  
  for (const keyword of INSTITUTIONAL_KEYWORDS) {
    if (matchWithWordBoundary(fullText, keyword)) {
      institutionalBias += 15;
    }
  }
  
  for (const keyword of CONTROVERSY_KEYWORDS) {
    if (matchWithWordBoundary(fullText, keyword)) {
      controversySignal += 20;
    }
  }
  
  for (const keyword of OWNERSHIP_KEYWORDS) {
    if (matchWithWordBoundary(fullText, keyword)) {
      ownershipRelevance += 15;
    }
  }
  
  for (const keyword of SPECULATIVE_KEYWORDS) {
    if (matchWithWordBoundary(fullText, keyword)) {
      speculativeValue += 15;
    }
  }
  
  return {
    institutionalBias: Math.min(100, institutionalBias),
    controversySignal: Math.min(100, controversySignal),
    ownershipRelevance: Math.min(100, ownershipRelevance),
    speculativeValue: Math.min(100, speculativeValue),
  };
}

export function calculateArchetypeRelevance(
  signals: StorySignals,
  archetype: HouseArchetype
): number {
  const weights = ARCHETYPE_WEIGHTS[archetype];
  
  const weightedScore = 
    signals.institutionalBias * weights.institutionalBias +
    signals.controversySignal * weights.controversySignal +
    signals.ownershipRelevance * weights.ownershipRelevance +
    signals.speculativeValue * weights.speculativeValue;
  
  const maxPossible = 100 * (
    weights.institutionalBias + 
    weights.controversySignal + 
    weights.ownershipRelevance + 
    weights.speculativeValue
  );
  
  return Math.round((weightedScore / maxPossible) * 100);
}

export function calculateVisibilityStart(
  storyPublishedAt: Date,
  tier: HouseTier
): Date {
  const delayMinutes = TIER_EMBARGO_DELAYS[tier];
  const visibilityStart = new Date(storyPublishedAt);
  visibilityStart.setMinutes(visibilityStart.getMinutes() + delayMinutes);
  return visibilityStart;
}

export function generateHouseVisibility(
  storyId: string,
  storyPublishedAt: Date,
  headline: string,
  summary: string | null,
  houses: Array<{
    id: string;
    tier: HouseTier;
    archetype: HouseArchetype;
  }>
): HouseVisibilityRecord[] {
  const signals = analyzeStorySignals(headline, summary);
  
  return houses.map(house => {
    const visibilityStart = calculateVisibilityStart(storyPublishedAt, house.tier);
    const archetypeRelevance = calculateArchetypeRelevance(signals, house.archetype);
    const embargoHours = TIER_EMBARGO_DELAYS[house.tier] / 60;
    
    const baseWeight = 50;
    const relevanceBonus = archetypeRelevance * 0.5;
    const visibilityWeight = Math.min(100, Math.round(baseWeight + relevanceBonus));
    
    return {
      houseId: house.id,
      houseTier: house.tier,
      houseArchetype: house.archetype,
      storyId,
      visibilityStart,
      embargoHours,
      visibilityWeight,
      archetypeRelevance,
      institutionalBias: signals.institutionalBias,
      controversySignal: signals.controversySignal,
      ownershipRelevance: signals.ownershipRelevance,
      speculativeValue: signals.speculativeValue,
    };
  });
}

export function filterVisibleStories(
  stories: Array<{
    id: string;
    visibilityStart: Date;
    visibilityWeight: number;
    archetypeRelevance: number;
  }>,
  currentTime: Date = new Date(),
  minRelevance: number = 0
): Array<{
  id: string;
  visibilityStart: Date;
  visibilityWeight: number;
  archetypeRelevance: number;
}> {
  return stories
    .filter(story => {
      const isVisible = story.visibilityStart <= currentTime;
      const meetsRelevance = story.archetypeRelevance >= minRelevance;
      return isVisible && meetsRelevance;
    })
    .sort((a, b) => {
      if (b.visibilityWeight !== a.visibilityWeight) {
        return b.visibilityWeight - a.visibilityWeight;
      }
      return b.visibilityStart.getTime() - a.visibilityStart.getTime();
    });
}

export default {
  analyzeStorySignals,
  calculateArchetypeRelevance,
  calculateVisibilityStart,
  generateHouseVisibility,
  filterVisibleStories,
  TIER_EMBARGO_DELAYS,
  ARCHETYPE_WEIGHTS,
};
