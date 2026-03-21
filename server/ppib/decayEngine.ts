/**
 * P.P.I.B. NEWS DECAY ENGINE
 * 
 * Every story has a relevance curve, not a binary lifespan.
 * Decay affects: ticker prominence, cascade eligibility, NPC attention weighting
 * Decay does NOT: delete stories, erase history, remove audit traces
 * 
 * LOCKED RULE: News does NOT move prices - only provides context/asymmetry/memory
 */

import type { StoryType, SignalClass } from '../../shared/schema';

// Half-life constants in hours (LOCKED)
export const STORY_HALF_LIFE_HOURS: Record<StoryType, { min: number; max: number }> = {
  rumor: { min: 12, max: 24 },
  announcement: { min: 72, max: 168 }, // 3-7 days
  confirmed_event: { min: 336, max: 720 }, // 14-30 days
  structural_change: { min: 2160, max: 4320 }, // 90-180 days
  historical_archive: { min: Infinity, max: Infinity }, // never decays
} as const;

// Signal class to story type mapping
export const SIGNAL_TO_STORY_TYPE: Record<SignalClass, StoryType> = {
  RUMOR: 'rumor',
  ANNOUNCED: 'announcement',
  CONFIRMED: 'confirmed_event',
  CONTROVERSY: 'announcement', // controversies decay like announcements
  CASCADE: 'confirmed_event', // cascades are more persistent
  RESOLUTION: 'confirmed_event',
  HISTORICAL: 'historical_archive',
} as const;

export interface DecayCalculation {
  currentRelevance: number;
  hoursSincePublish: number;
  halfLifeHours: number;
  decayFactor: number;
  isActive: boolean; // relevance > 5%
}

/**
 * Calculate current relevance score based on exponential decay
 * Formula: relevance = initialRelevance * (0.5 ^ (t / halfLife))
 */
export function calculateRelevanceDecay(
  initialRelevance: number,
  publishedAt: Date,
  storyType: StoryType,
  reinforcementCount: number = 0
): DecayCalculation {
  const now = new Date();
  const hoursSincePublish = (now.getTime() - publishedAt.getTime()) / (1000 * 60 * 60);
  
  // Historical archives never decay
  if (storyType === 'historical_archive') {
    return {
      currentRelevance: initialRelevance,
      hoursSincePublish,
      halfLifeHours: Infinity,
      decayFactor: 1.0,
      isActive: true,
    };
  }
  
  // Use middle of the half-life range
  const { min, max } = STORY_HALF_LIFE_HOURS[storyType];
  const baseHalfLife = (min + max) / 2;
  
  // Reinforcements extend half-life with diminishing returns
  // Each reinforcement adds 10% to half-life, max 50% extension
  const reinforcementBonus = Math.min(reinforcementCount * 0.10, 0.50);
  const halfLifeHours = baseHalfLife * (1 + reinforcementBonus);
  
  // Exponential decay formula
  const decayFactor = Math.pow(0.5, hoursSincePublish / halfLifeHours);
  const currentRelevance = Math.round(initialRelevance * decayFactor);
  
  return {
    currentRelevance: Math.max(0, currentRelevance),
    hoursSincePublish,
    halfLifeHours,
    decayFactor,
    isActive: currentRelevance > 5, // Below 5% is effectively inactive
  };
}

/**
 * Determine story type from headline keywords and event classification
 */
export function classifyStoryType(
  headline: string,
  eventType?: string | null,
  temporalCertainty?: string | null
): StoryType {
  const lowerHeadline = headline.toLowerCase();
  
  // Structural changes - M&A, estates, major business moves
  const structuralKeywords = ['acquire', 'merger', 'estate', 'bankruptcy', 'lawsuit', 'sold', 'purchases', 'acquisition'];
  if (structuralKeywords.some(kw => lowerHeadline.includes(kw))) {
    return 'structural_change';
  }
  
  // Confirmed events - explicit confirmations
  const confirmedKeywords = ['confirmed', 'official', 'releases', 'released', 'launches', 'premiered', 'debuts'];
  if (confirmedKeywords.some(kw => lowerHeadline.includes(kw)) || temporalCertainty === 'confirmed') {
    return 'confirmed_event';
  }
  
  // Rumors - speculation, reports, sources say
  const rumorKeywords = ['rumor', 'reportedly', 'sources say', 'alleged', 'might', 'could', 'may be', 'possibly'];
  if (rumorKeywords.some(kw => lowerHeadline.includes(kw)) || temporalCertainty === 'rumor') {
    return 'rumor';
  }
  
  // Default to announcement
  return 'announcement';
}

/**
 * Determine signal class for ticker display
 */
export function classifySignalClass(
  headline: string,
  eventType?: string | null,
  temporalCertainty?: string | null,
  controversyType?: string | null,
  cascadePotential?: string | null
): SignalClass {
  // Check for cascade first
  if (cascadePotential === 'market_mover' || cascadePotential === 'phase_trigger') {
    return 'CASCADE';
  }
  
  // Check for controversy
  if (controversyType && controversyType !== 'none') {
    return 'CONTROVERSY';
  }
  
  const lowerHeadline = headline.toLowerCase();
  
  // Resolution keywords
  const resolutionKeywords = ['concluded', 'resolved', 'settled', 'complete', 'finished', 'ended'];
  if (resolutionKeywords.some(kw => lowerHeadline.includes(kw))) {
    return 'RESOLUTION';
  }
  
  // Historical keywords
  const historicalKeywords = ['anniversary', 'retrospective', 'years ago', 'classic', 'legacy', 'history'];
  if (historicalKeywords.some(kw => lowerHeadline.includes(kw))) {
    return 'HISTORICAL';
  }
  
  // Map temporal certainty to signal class
  switch (temporalCertainty) {
    case 'rumor':
      return 'RUMOR';
    case 'confirmed':
    case 'completed':
      return 'CONFIRMED';
    default:
      return 'ANNOUNCED';
  }
}

/**
 * Calculate reinforced relevance when a corroborating story arrives
 * Adds diminishing relevance, cannot exceed original cap
 */
export function calculateReinforcedRelevance(
  currentRelevance: number,
  maxRelevanceCap: number,
  reinforcementCount: number
): { newRelevance: number; newReinforcementCount: number } {
  // Each reinforcement adds diminishing relevance boost
  // First: +20%, Second: +15%, Third: +10%, Fourth+: +5%
  const boostPercentages = [20, 15, 10, 5, 5, 5, 5, 5, 5, 5];
  const boostPercent = boostPercentages[Math.min(reinforcementCount, boostPercentages.length - 1)];
  
  const boost = Math.round(maxRelevanceCap * (boostPercent / 100));
  const newRelevance = Math.min(currentRelevance + boost, maxRelevanceCap);
  
  return {
    newRelevance,
    newReinforcementCount: reinforcementCount + 1,
  };
}

/**
 * Format headline with signal class prefix for ticker display
 * Format: [SIGNAL] SOURCE — HEADLINE (ASSET / SCOPE)
 */
export function formatTickerHeadline(
  signalClass: SignalClass,
  sourceName: string,
  headline: string,
  primaryTicker?: string
): string {
  // Clean headline of any existing brackets or formatting
  const cleanHeadline = headline.replace(/^\[.*?\]\s*/, '').trim();
  
  // Build formatted headline
  let formatted = `[${signalClass}] ${sourceName.toUpperCase()} — ${cleanHeadline}`;
  
  // Add ticker scope if available
  if (primaryTicker) {
    formatted += ` (${primaryTicker})`;
  }
  
  return formatted;
}

/**
 * Get CSS color class for signal type (for frontend use)
 * Color communicates certainty & intensity, not sentiment
 */
export function getSignalColorClass(signalClass: SignalClass): string {
  const colorMap: Record<SignalClass, string> = {
    RUMOR: 'text-amber-400/70', // Muted amber
    ANNOUNCED: 'text-blue-400', // Neutral blue
    CONFIRMED: 'text-white', // Solid white
    CONTROVERSY: 'text-red-400/70', // Warning red (dimmed)
    CASCADE: 'text-purple-400', // High-contrast accent
    RESOLUTION: 'text-green-400/60', // Desaturated green
    HISTORICAL: 'text-gray-500', // Low-contrast gray
  };
  
  return colorMap[signalClass];
}

export default {
  calculateRelevanceDecay,
  classifyStoryType,
  classifySignalClass,
  calculateReinforcedRelevance,
  formatTickerHeadline,
  getSignalColorClass,
  STORY_HALF_LIFE_HOURS,
  SIGNAL_TO_STORY_TYPE,
};
