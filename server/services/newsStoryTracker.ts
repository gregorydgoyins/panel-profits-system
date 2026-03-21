interface TrackedStory {
  id: string;
  canonicalHeadline: string;
  normalizedHeadline: string;
  sources: Set<string>;
  firstSeenAt: Date;
  lastSeenAt: Date;
  url: string;
  impactLevel?: 'critical' | 'high' | 'medium' | 'low';
  priceImpact?: any;
}

const storyMap = new Map<string, TrackedStory>();
const STORY_TTL_MS = 48 * 60 * 60 * 1000;

function normalizeHeadline(headline: string): string {
  return headline
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function calculateSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  
  const words1 = new Set(a.split(' '));
  const words2 = new Set(b.split(' '));
  const intersection = [...words1].filter(w => words2.has(w)).length;
  const union = new Set([...words1, ...words2]).size;
  
  return intersection / union;
}

function findSimilarStory(normalizedHeadline: string): TrackedStory | null {
  for (const [, story] of storyMap) {
    if (calculateSimilarity(normalizedHeadline, story.normalizedHeadline) >= 0.6) {
      return story;
    }
  }
  return null;
}

function cleanupOldStories(): void {
  const now = Date.now();
  for (const [id, story] of storyMap) {
    if (now - story.lastSeenAt.getTime() > STORY_TTL_MS) {
      storyMap.delete(id);
    }
  }
}

export function trackStory(headline: string, source: string, url: string, impactLevel?: string, priceImpact?: any): TrackedStory {
  cleanupOldStories();
  
  const normalizedHeadline = normalizeHeadline(headline);
  const existingStory = findSimilarStory(normalizedHeadline);
  
  if (existingStory) {
    existingStory.sources.add(source);
    existingStory.lastSeenAt = new Date();
    if (impactLevel && !existingStory.impactLevel) {
      existingStory.impactLevel = impactLevel as any;
    }
    if (priceImpact && !existingStory.priceImpact) {
      existingStory.priceImpact = priceImpact;
    }
    return existingStory;
  }
  
  const newStory: TrackedStory = {
    id: `story-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    canonicalHeadline: headline,
    normalizedHeadline,
    sources: new Set([source]),
    firstSeenAt: new Date(),
    lastSeenAt: new Date(),
    url,
    impactLevel: impactLevel as any,
    priceImpact,
  };
  
  storyMap.set(newStory.id, newStory);
  return newStory;
}

export function getExposureCount(storyId: string): number {
  const story = storyMap.get(storyId);
  return story ? story.sources.size : 1;
}

export function getSourcesList(storyId: string): string[] {
  const story = storyMap.get(storyId);
  return story ? Array.from(story.sources) : [];
}

export function getExposureTier(sourceCount: number): 'white' | 'yellow' | 'red' | 'green' {
  if (sourceCount >= 5) return 'green';
  if (sourceCount >= 3) return 'red';
  if (sourceCount >= 2) return 'yellow';
  return 'white';
}

export function getTierLabel(tier: 'white' | 'yellow' | 'red' | 'green'): string {
  switch (tier) {
    case 'green': return 'MAJOR STORY';
    case 'red': return 'TRENDING';
    case 'yellow': return 'GAINING TRACTION';
    default: return '';
  }
}

export function getTrackedStoryStats(): { total: number; byTier: Record<string, number> } {
  const stats = { total: storyMap.size, byTier: { white: 0, yellow: 0, red: 0, green: 0 } };
  for (const [, story] of storyMap) {
    const tier = getExposureTier(story.sources.size);
    stats.byTier[tier]++;
  }
  return stats;
}

export const newsStoryTracker = {
  trackStory,
  getExposureCount,
  getSourcesList,
  getExposureTier,
  getTierLabel,
  getTrackedStoryStats,
};
