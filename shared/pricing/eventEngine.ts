/**
 * EVENT ENGINE MODULE (CANONICAL - LOCKED)
 * 
 * Events affect PARTICIPATION (liquidity, volatility inputs) NOT VALUE.
 * Events do NOT cause trades.
 * Events do NOT move prices directly.
 * Events do NOT override caps or anchors.
 * 
 * NPCs still decide whether to trade based on house competency, bias, and market state.
 * Events only change the IMPACT POTENTIAL, not agency.
 */

export type EventType = 
  | 'film_announcement'
  | 'tv_series_announcement'
  | 'casting_reveal'
  | 'trailer_drop'
  | 'premiere'
  | 'award_acclaim'
  | 'major_story_arc'
  | 'character_death'
  | 'character_revival'
  | 'relaunch'
  | 'crossover_event'
  | 'creator_departure'
  | 'creator_return'
  | 'publisher_news'
  | 'auction_record';

export interface EventBoostConfig {
  liquidityBoost: number;
  durationDaysMin: number;
  durationDaysMax: number;
  description: string;
}

export const EVENT_BOOST_CONFIG: Record<EventType, EventBoostConfig> = {
  film_announcement: {
    liquidityBoost: 0.30,
    durationDaysMin: 7,
    durationDaysMax: 21,
    description: 'Major film adaptation announced',
  },
  tv_series_announcement: {
    liquidityBoost: 0.25,
    durationDaysMin: 7,
    durationDaysMax: 14,
    description: 'TV series announced',
  },
  casting_reveal: {
    liquidityBoost: 0.20,
    durationDaysMin: 5,
    durationDaysMax: 14,
    description: 'Major casting announcement',
  },
  trailer_drop: {
    liquidityBoost: 0.25,
    durationDaysMin: 3,
    durationDaysMax: 10,
    description: 'Trailer release',
  },
  premiere: {
    liquidityBoost: 0.30,
    durationDaysMin: 7,
    durationDaysMax: 30,
    description: 'Film or show premiere',
  },
  award_acclaim: {
    liquidityBoost: 0.15,
    durationDaysMin: 10,
    durationDaysMax: 30,
    description: 'Award win or critical acclaim',
  },
  major_story_arc: {
    liquidityBoost: 0.20,
    durationDaysMin: 14,
    durationDaysMax: 45,
    description: 'Major storyline event in comics',
  },
  character_death: {
    liquidityBoost: 0.25,
    durationDaysMin: 7,
    durationDaysMax: 21,
    description: 'Significant character death',
  },
  character_revival: {
    liquidityBoost: 0.20,
    durationDaysMin: 7,
    durationDaysMax: 14,
    description: 'Character resurrection or return',
  },
  relaunch: {
    liquidityBoost: 0.15,
    durationDaysMin: 14,
    durationDaysMax: 30,
    description: 'Series relaunch with new #1',
  },
  crossover_event: {
    liquidityBoost: 0.20,
    durationDaysMin: 21,
    durationDaysMax: 60,
    description: 'Multi-title crossover event',
  },
  creator_departure: {
    liquidityBoost: 0.10,
    durationDaysMin: 3,
    durationDaysMax: 7,
    description: 'Major creator leaves title',
  },
  creator_return: {
    liquidityBoost: 0.15,
    durationDaysMin: 7,
    durationDaysMax: 21,
    description: 'Major creator returns to title',
  },
  publisher_news: {
    liquidityBoost: 0.10,
    durationDaysMin: 3,
    durationDaysMax: 14,
    description: 'Publisher-wide announcement',
  },
  auction_record: {
    liquidityBoost: 0.20,
    durationDaysMin: 7,
    durationDaysMax: 30,
    description: 'Record auction sale',
  },
};

export const MAX_BOOSTED_LIQUIDITY = 1.50;

export interface MarketEvent {
  id: string;
  eventType: EventType;
  title: string;
  description: string;
  affectedAssets: string[];
  affectedCharacters?: string[];
  affectedFranchises?: string[];
  affectedPublishers?: string[];
  startTime: Date;
  endTime: Date;
  liquidityBoost: number;
  isActive: boolean;
}

export function createMarketEvent(
  id: string,
  eventType: EventType,
  title: string,
  description: string,
  affectedAssets: string[],
  startTime: Date = new Date()
): MarketEvent {
  const config = EVENT_BOOST_CONFIG[eventType];
  const durationDays = config.durationDaysMin + 
    Math.random() * (config.durationDaysMax - config.durationDaysMin);
  
  const endTime = new Date(startTime.getTime() + durationDays * 24 * 60 * 60 * 1000);
  
  return {
    id,
    eventType,
    title,
    description,
    affectedAssets,
    startTime,
    endTime,
    liquidityBoost: config.liquidityBoost,
    isActive: true,
  };
}

export function isEventActive(event: MarketEvent, currentTime: Date = new Date()): boolean {
  return event.isActive && currentTime >= event.startTime && currentTime <= event.endTime;
}

export function calculateEventBoostDecay(
  event: MarketEvent,
  currentTime: Date = new Date()
): number {
  if (!isEventActive(event, currentTime)) return 0;
  
  const totalDuration = event.endTime.getTime() - event.startTime.getTime();
  const elapsed = currentTime.getTime() - event.startTime.getTime();
  const remainingRatio = 1 - (elapsed / totalDuration);
  
  return event.liquidityBoost * remainingRatio;
}

export function calculateCombinedEventBoost(
  events: MarketEvent[],
  assetId: string,
  currentTime: Date = new Date()
): number {
  let totalBoost = 0;
  
  for (const event of events) {
    if (!event.affectedAssets.includes(assetId)) continue;
    
    const boost = calculateEventBoostDecay(event, currentTime);
    totalBoost += boost;
  }
  
  return Math.min(totalBoost, MAX_BOOSTED_LIQUIDITY - 1.0);
}

export function applyEventBoost(
  baseLiquidity: number,
  eventBoost: number
): number {
  const boosted = baseLiquidity * (1 + eventBoost);
  return Math.min(boosted, MAX_BOOSTED_LIQUIDITY);
}

export type CharacterRole = 'villain' | 'anti_hero' | 'hero' | 'team_member' | 'supporting';

export interface RoleWeight {
  role: CharacterRole;
  weight: number;
}

export interface CharacterRoleState {
  characterId: string;
  roleWeights: RoleWeight[];
  lastUpdated: Date;
}

export const ROLE_MIGRATION_RATE = 0.125;

export function migrateRoleWeights(
  currentWeights: RoleWeight[],
  fromRole: CharacterRole,
  toRole: CharacterRole,
  migrationPercent: number = ROLE_MIGRATION_RATE
): RoleWeight[] {
  const newWeights = currentWeights.map(rw => ({ ...rw }));
  
  const fromWeight = newWeights.find(rw => rw.role === fromRole);
  const toWeight = newWeights.find(rw => rw.role === toRole);
  
  if (!fromWeight || !toWeight) return newWeights;
  
  const transferAmount = fromWeight.weight * migrationPercent;
  fromWeight.weight -= transferAmount;
  toWeight.weight += transferAmount;
  
  const total = newWeights.reduce((sum, rw) => sum + rw.weight, 0);
  newWeights.forEach(rw => rw.weight = rw.weight / total);
  
  return newWeights;
}

export function createInitialRoleState(characterId: string): CharacterRoleState {
  return {
    characterId,
    roleWeights: [
      { role: 'villain', weight: 0 },
      { role: 'anti_hero', weight: 0 },
      { role: 'hero', weight: 1.0 },
      { role: 'team_member', weight: 0 },
      { role: 'supporting', weight: 0 },
    ],
    lastUpdated: new Date(),
  };
}

export interface EventModifiers {
  effectiveLiquidity: number;
  activeEvents: MarketEvent[];
  totalEventBoost: number;
  roleState?: CharacterRoleState;
}

export function getEventModifiers(
  baseLiquidity: number,
  assetId: string,
  events: MarketEvent[],
  roleState?: CharacterRoleState,
  currentTime: Date = new Date()
): EventModifiers {
  const activeEvents = events.filter(e => 
    isEventActive(e, currentTime) && e.affectedAssets.includes(assetId)
  );
  
  const totalEventBoost = calculateCombinedEventBoost(events, assetId, currentTime);
  const effectiveLiquidity = applyEventBoost(baseLiquidity, totalEventBoost);
  
  return {
    effectiveLiquidity,
    activeEvents,
    totalEventBoost,
    roleState,
  };
}

export interface EventTimelineEntry {
  eventId: string;
  eventType: EventType;
  title: string;
  startTime: Date;
  endTime: Date;
  affectedAssets: string[];
  boostAmount: number;
  status: 'scheduled' | 'active' | 'completed';
}

export function getEventStatus(
  event: MarketEvent,
  currentTime: Date = new Date()
): 'scheduled' | 'active' | 'completed' {
  if (currentTime < event.startTime) return 'scheduled';
  if (currentTime > event.endTime) return 'completed';
  return 'active';
}
