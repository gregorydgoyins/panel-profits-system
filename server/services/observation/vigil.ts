/**
 * PANEL PROFITS — THE VIGIL
 * Module: observation/vigil
 * 
 * Emotional heart of the app. A place to witness.
 * 
 * WHAT THE VIGIL IS:
 * - A mode, not a task
 * - No controls
 * - No objectives
 * - No progression
 * 
 * WHAT HAPPENS IN THE VIGIL:
 * - ETFs drift slowly across a cityscape
 * - Clock hand moves imperceptibly
 * - Stenographer lines fade in/out
 * - Occasional single Rorschach line appears, then dissolves
 * - Rebalances occur silently
 * 
 * EXPLICITLY FORBIDDEN:
 * - Alerts
 * - Prompts
 * - Calls to action
 * - Explanation overlays
 * 
 * If a user wants explanation, they leave the Vigil.
 * 
 * Most financial systems reward speed, reaction, control.
 * The Vigil rewards patience, attention, humility.
 * It teaches, without teaching, that most of the time
 * the correct action is to do nothing.
 */

import * as Stenographer from './stenographer';
import { calculateClockState, type ClockFace, getClockNarrative } from './bloodstainClock';
import { getLatestEntry, type JournalEntry } from './rorschachJournal';
import { ETF_CATALOG } from '../etfService';
import { MUTUAL_FUND_CATALOG } from '../mutualFundService';
import { INDEX_FUND_CATALOG } from '../indexFundService';

export type WeatherState = 
  | 'clear'       // Stable, no notable activity
  | 'fog'         // Approaching rebalance window
  | 'overcast'    // Moderate drift
  | 'rain'        // High drift, stress test recently
  | 'storm';      // Multiple systems under tension

export type TideState = 
  | 'low'         // Early in rebalance cycle
  | 'rising'      // Mid-cycle
  | 'high'        // Near rebalance window
  | 'falling';    // Just after rebalance

export type BuildingType = 'etf' | 'index_fund' | 'mutual_fund';

export interface VigilBuilding {
  etfId: string;
  name: string;
  height: number;      // NAV-derived
  glow: number;        // Tracking error intensity 0-1
  weatherLocal: WeatherState;
  clock: ClockFace;
  buildingType: BuildingType;
  readonly: true;
}

export interface VigilStenographerLine {
  content: string;
  opacity: number;     // 0-1, for fade effect
  age: number;         // Seconds since entry
  readonly: true;
}

export interface VigilJournalWhisper {
  content: string;
  system: Stenographer.SystemSource;
  dissolving: boolean;
  readonly: true;
}

export interface VigilState {
  buildings: VigilBuilding[];
  weather: WeatherState;
  tide: TideState;
  stenographerLines: VigilStenographerLine[];
  journalWhisper: VigilJournalWhisper | null;
  ambientNarrative: string;
  timestamp: Date;
  readonly: true;
}

export interface VigilSnapshot {
  state: VigilState;
  observedAt: Date;
  sessionDuration: number; // Seconds user has been in Vigil
  readonly: true;
}

function calculateWeather(clocks: ClockFace[]): WeatherState {
  if (clocks.length === 0) return 'clear';
  
  const phases = clocks.map(c => c.phase);
  const tensionCount = phases.filter(p => p === 'tension' || p === 'threshold').length;
  const waitingCount = phases.filter(p => p === 'waiting').length;
  
  if (tensionCount >= 3) return 'storm';
  if (tensionCount >= 1) return 'rain';
  if (waitingCount >= 2) return 'overcast';
  
  const avgDrift = clocks.reduce((sum, c) => sum + c.driftRatio, 0) / clocks.length;
  if (avgDrift > 0.5) return 'overcast';
  if (avgDrift > 0.3) return 'fog';
  
  return 'clear';
}

function calculateTide(clocks: ClockFace[]): TideState {
  if (clocks.length === 0) return 'low';
  
  const avgTemporal = clocks.reduce((sum, c) => sum + c.temporalRatio, 0) / clocks.length;
  
  const recentRebalances = Stenographer.countEvents('REBALANCE_EXECUTED', new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (recentRebalances > 0) return 'falling';
  
  if (avgTemporal > 0.8) return 'high';
  if (avgTemporal > 0.4) return 'rising';
  return 'low';
}

function getBuildingHeight(nav: number): number {
  const minHeight = 0.2;
  const maxHeight = 1.0;
  
  const normalized = Math.log(nav + 1) / Math.log(100000);
  
  return Math.min(maxHeight, Math.max(minHeight, normalized));
}

function getMutualFundBuildingHeight(nav: number): number {
  const minHeight = 0.15;
  const maxHeight = 0.5;
  
  const normalized = Math.log(nav + 1) / Math.log(100000);
  
  return Math.min(maxHeight, Math.max(minHeight, normalized * 0.5));
}

function getMutualFundGlow(trackingError: number, limit: number): number {
  if (limit === 0) return 0.1;
  const glow = trackingError / limit;
  return Math.min(0.4, glow * 0.4);
}

function getBuildingGlow(trackingError: number, limit: number): number {
  if (limit === 0) return 0;
  return Math.min(1.0, trackingError / limit);
}

function getLocalWeather(clock: ClockFace): WeatherState {
  if (clock.phase === 'threshold') return 'storm';
  if (clock.phase === 'tension') return 'rain';
  if (clock.phase === 'waiting') return 'overcast';
  if (clock.driftRatio > 0.3) return 'fog';
  return 'clear';
}

function getStenographerLines(limit: number = 5): VigilStenographerLine[] {
  const entries = Stenographer.getLatestEntries(limit);
  const now = Date.now();
  
  return entries.map(entry => {
    const age = (now - entry.timestamp.getTime()) / 1000;
    const opacity = Math.max(0.1, 1 - (age / 3600)); // Fade over 1 hour
    
    return {
      content: Stenographer.formatEntry(entry),
      opacity,
      age,
      readonly: true,
    };
  });
}

function getJournalWhisper(userId: string): VigilJournalWhisper | null {
  const entry = getLatestEntry(userId);
  if (!entry) return null;
  
  const age = Date.now() - entry.timestamp.getTime();
  const dissolving = age > 5 * 60 * 1000; // Dissolve after 5 minutes
  
  return {
    content: entry.content,
    system: entry.system,
    dissolving,
    readonly: true,
  };
}

function getAmbientNarrative(weather: WeatherState, tide: TideState): string {
  const weatherNarratives: Record<WeatherState, string[]> = {
    clear: [
      'The city is quiet.',
      'Nothing stirs.',
      'Stillness.',
    ],
    fog: [
      'A haze settles.',
      'The edges blur.',
      'Visibility low.',
    ],
    overcast: [
      'Clouds gather.',
      'The light dims.',
      'Something approaches.',
    ],
    rain: [
      'Rain falls.',
      'The city weeps.',
      'Water runs down glass.',
    ],
    storm: [
      'Thunder.',
      'The city trembles.',
      'Lightning reveals.',
    ],
  };
  
  const tideNarratives: Record<TideState, string> = {
    low: 'The tide is out.',
    rising: 'The water rises.',
    high: 'High tide.',
    falling: 'The tide recedes.',
  };
  
  const weatherLines = weatherNarratives[weather];
  const weatherLine = weatherLines[Math.floor(Math.random() * weatherLines.length)];
  const tideLine = tideNarratives[tide];
  
  return `${weatherLine} ${tideLine}`;
}

export interface MutualFundVigilState {
  fundId: string;
  nav: number;
  driftPercent: number;
  lastRebalance: Date;
  trackingError: number;
  trackingErrorLimit: number;
}

export interface IndexFundVigilState {
  fundId: string;
  nav: number;
  trackingError: number;
  trackingErrorLimit: number;
  lastIndexRebalance: Date;
  isHalted: boolean;
}

function getIndexFundBuildingHeight(nav: number): number {
  return Math.min(0.75, Math.max(0.25, nav / 15));
}

function getIndexFundGlow(trackingError: number, limit: number): number {
  const ratio = trackingError / limit;
  return Math.min(0.6, ratio * 0.6);
}

export function enterVigil(
  userId: string,
  etfStates: Array<{
    etfId: string;
    nav: number;
    driftPercent: number;
    lastRebalance: Date;
    trackingError: number;
    trackingErrorLimit: number;
  }>,
  mutualFundStates: MutualFundVigilState[] = [],
  indexFundStates: IndexFundVigilState[] = []
): VigilState {
  const buildings: VigilBuilding[] = [];
  const clocks: ClockFace[] = [];
  
  for (const state of etfStates) {
    const etf = ETF_CATALOG[state.etfId];
    if (!etf) continue;
    
    const clock = calculateClockState(
      state.etfId as Stenographer.SystemSource,
      state.driftPercent,
      state.lastRebalance
    );
    clocks.push(clock);
    
    buildings.push({
      etfId: state.etfId,
      name: etf.name,
      height: getBuildingHeight(state.nav),
      glow: getBuildingGlow(state.trackingError, state.trackingErrorLimit),
      weatherLocal: getLocalWeather(clock),
      clock,
      buildingType: 'etf',
      readonly: true,
    });
  }
  
  for (const state of indexFundStates) {
    const fund = INDEX_FUND_CATALOG[state.fundId];
    if (!fund) continue;
    
    const clock = calculateClockState(
      state.fundId as Stenographer.SystemSource,
      0,
      state.lastIndexRebalance
    );
    
    const dampedClock: ClockFace = {
      ...clock,
      driftRatio: clock.driftRatio * 0.4,
      phase: 'stillness',
    };
    clocks.push(dampedClock);
    
    const localWeather = state.isHalted ? 'fog' : 'clear';
    
    buildings.push({
      etfId: state.fundId,
      name: fund.name,
      height: getIndexFundBuildingHeight(state.nav),
      glow: getIndexFundGlow(state.trackingError, state.trackingErrorLimit),
      weatherLocal: localWeather,
      clock,
      buildingType: 'index_fund',
      readonly: true,
    });
  }
  
  for (const state of mutualFundStates) {
    const fund = MUTUAL_FUND_CATALOG[state.fundId];
    if (!fund) continue;
    
    const clock = calculateClockState(
      state.fundId as Stenographer.SystemSource,
      state.driftPercent,
      state.lastRebalance
    );
    
    const dampedClock: ClockFace = {
      ...clock,
      driftRatio: clock.driftRatio * 0.2,
      phase: 'stillness',
    };
    clocks.push(dampedClock);
    
    const localWeather = clock.driftRatio > 0.7 ? 'fog' : 'clear';
    
    buildings.push({
      etfId: state.fundId,
      name: fund.name,
      height: getMutualFundBuildingHeight(state.nav),
      glow: getMutualFundGlow(state.trackingError, state.trackingErrorLimit),
      weatherLocal: localWeather,
      clock,
      buildingType: 'mutual_fund',
      readonly: true,
    });
  }
  
  const weather = calculateWeather(clocks);
  const tide = calculateTide(clocks);
  
  return {
    buildings,
    weather,
    tide,
    stenographerLines: getStenographerLines(5),
    journalWhisper: getJournalWhisper(userId),
    ambientNarrative: getAmbientNarrative(weather, tide),
    timestamp: new Date(),
    readonly: true,
  };
}

export function updateVigil(
  currentState: VigilState,
  userId: string,
  etfStates: Array<{
    etfId: string;
    nav: number;
    driftPercent: number;
    lastRebalance: Date;
    trackingError: number;
    trackingErrorLimit: number;
  }>,
  mutualFundStates: MutualFundVigilState[] = [],
  indexFundStates: IndexFundVigilState[] = []
): VigilState {
  return enterVigil(userId, etfStates, mutualFundStates, indexFundStates);
}

export function getVigilSnapshot(
  state: VigilState,
  sessionStartTime: Date
): VigilSnapshot {
  const sessionDuration = (Date.now() - sessionStartTime.getTime()) / 1000;
  
  return {
    state: { ...state },
    observedAt: new Date(),
    sessionDuration,
    readonly: true,
  };
}

export function formatVigilAmbience(state: VigilState): string[] {
  const lines: string[] = [];
  
  lines.push(state.ambientNarrative);
  lines.push('');
  
  for (const building of state.buildings) {
    const heightBar = '█'.repeat(Math.floor(building.height * 10));
    const glowIndicator = building.glow > 0.5 ? '◉' : building.glow > 0.2 ? '○' : '·';
    lines.push(`${building.etfId} ${heightBar} ${glowIndicator}`);
  }
  
  lines.push('');
  
  if (state.stenographerLines.length > 0) {
    const latestLine = state.stenographerLines[state.stenographerLines.length - 1];
    if (latestLine.opacity > 0.3) {
      lines.push(`[${latestLine.content}]`);
    }
  }
  
  if (state.journalWhisper && !state.journalWhisper.dissolving) {
    lines.push('');
    lines.push(`"${state.journalWhisper.content}"`);
  }
  
  return lines;
}

export function getWeatherDescription(weather: WeatherState): string {
  switch (weather) {
    case 'clear': return 'Clear skies. The city breathes.';
    case 'fog': return 'Fog rolls in. Shapes blur at the edges.';
    case 'overcast': return 'Clouds overhead. The light changes.';
    case 'rain': return 'Rain. The streets shine.';
    case 'storm': return 'Storm. The city waits.';
  }
}

export function getTideDescription(tide: TideState): string {
  switch (tide) {
    case 'low': return 'Low tide. The foundations are exposed.';
    case 'rising': return 'The tide rises. Water creeps higher.';
    case 'high': return 'High tide. The water has come.';
    case 'falling': return 'The tide falls. What was covered is revealed.';
  }
}

export function shouldShowJournalWhisper(whisper: VigilJournalWhisper | null): boolean {
  if (!whisper) return false;
  return !whisper.dissolving;
}

export function getVigilDuration(snapshot: VigilSnapshot): string {
  const seconds = snapshot.sessionDuration;
  
  if (seconds < 60) return `${Math.floor(seconds)} seconds`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes`;
  return `${Math.floor(seconds / 3600)} hours`;
}
