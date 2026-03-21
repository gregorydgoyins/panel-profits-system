/**
 * PANEL PROFITS — THE CORE SAMPLE
 * Module: observation/coreSample
 * 
 * Archaeology of state over time.
 * Vertical geological strata of past states.
 * 
 * ELEMENTS:
 * - Layers: Rebalances
 * - Fossils: Stress tests, near-threshold events
 * - Compression: Older layers denser, newer detailed
 * 
 * RULES:
 * - Only past states that actually occurred
 * - No interpolation
 * - No counterfactuals
 * - No forward ghosting
 */

import * as Stenographer from './stenographer';

export interface Stratum {
  id: string;
  depth: number;
  era: StratumEra;
  timestamp: Date;
  eventType: StratumEventType;
  system: Stenographer.SystemSource;
  summary: string;
  fossils: Fossil[];
  compressed: boolean;
  stenographerRefs: string[];
  readonly: true;
}

export type StratumEra = 
  | 'recent'     // Last 7 days
  | 'near'       // 7-30 days
  | 'distant'    // 30-90 days
  | 'ancient';   // 90+ days

export type StratumEventType = 
  | 'rebalance'
  | 'reconstitution'
  | 'genesis'; // System creation

export interface Fossil {
  id: string;
  type: FossilType;
  timestamp: Date;
  description: string;
  significance: 'notable' | 'remarkable' | 'mundane';
  readonly: true;
}

export type FossilType = 
  | 'stress_test'
  | 'near_threshold'
  | 'weight_cap'
  | 'tracking_error'
  | 'shrug';

export interface CoreSample {
  system: Stenographer.SystemSource;
  strata: Stratum[];
  totalDepth: number;
  oldestLayer: Date | null;
  newestLayer: Date | null;
  fossilCount: number;
  readonly: true;
}

export interface StratumDetail {
  stratum: Stratum;
  precedingFossils: Fossil[];
  followingFossils: Fossil[];
  adjacentStrata: {
    above: Stratum | null;
    below: Stratum | null;
  };
  readonly: true;
}

function getEra(timestamp: Date): StratumEra {
  const now = Date.now();
  const age = now - timestamp.getTime();
  const days = age / (1000 * 60 * 60 * 24);
  
  if (days < 7) return 'recent';
  if (days < 30) return 'near';
  if (days < 90) return 'distant';
  return 'ancient';
}

function shouldCompress(era: StratumEra): boolean {
  return era === 'distant' || era === 'ancient';
}

function extractFossils(
  entries: Stenographer.StenographerEntry[],
  startTime: Date,
  endTime: Date
): Fossil[] {
  const fossils: Fossil[] = [];
  
  const relevantEntries = entries.filter(e => 
    e.timestamp.getTime() > startTime.getTime() && 
    e.timestamp.getTime() <= endTime.getTime()
  );
  
  for (const entry of relevantEntries) {
    let fossil: Fossil | null = null;
    
    switch (entry.event) {
      case 'STRESS_TEST_PASSED':
      case 'STRESS_TEST_FAILED':
        fossil = {
          id: `FOSSIL-${entry.id}`,
          type: 'stress_test',
          timestamp: entry.timestamp,
          description: entry.details,
          significance: entry.event === 'STRESS_TEST_FAILED' ? 'remarkable' : 'notable',
          readonly: true,
        };
        break;
        
      case 'DRIFT_THRESHOLD_APPROACHED':
        fossil = {
          id: `FOSSIL-${entry.id}`,
          type: 'near_threshold',
          timestamp: entry.timestamp,
          description: entry.details,
          significance: 'notable',
          readonly: true,
        };
        break;
        
      case 'DRIFT_THRESHOLD_EXCEEDED':
        fossil = {
          id: `FOSSIL-${entry.id}`,
          type: 'near_threshold',
          timestamp: entry.timestamp,
          description: entry.details,
          significance: 'remarkable',
          readonly: true,
        };
        break;
        
      case 'WEIGHT_CAP_ENFORCED':
        fossil = {
          id: `FOSSIL-${entry.id}`,
          type: 'weight_cap',
          timestamp: entry.timestamp,
          description: entry.details,
          significance: 'notable',
          readonly: true,
        };
        break;
        
      case 'TRACKING_ERROR_BREACHED':
        fossil = {
          id: `FOSSIL-${entry.id}`,
          type: 'tracking_error',
          timestamp: entry.timestamp,
          description: entry.details,
          significance: 'remarkable',
          readonly: true,
        };
        break;
        
      case 'SYSTEM_SHRUG':
        fossil = {
          id: `FOSSIL-${entry.id}`,
          type: 'shrug',
          timestamp: entry.timestamp,
          description: entry.details,
          significance: 'mundane',
          readonly: true,
        };
        break;
    }
    
    if (fossil) {
      fossils.push(fossil);
    }
  }
  
  return fossils;
}

function buildStratum(
  system: Stenographer.SystemSource,
  entry: Stenographer.StenographerEntry,
  depth: number,
  allEntries: Stenographer.StenographerEntry[],
  nextLayerTime: Date
): Stratum {
  const era = getEra(entry.timestamp);
  const compressed = shouldCompress(era);
  
  let eventType: StratumEventType = 'rebalance';
  if (entry.event === 'RECONSTITUTION_COMPLETE') {
    eventType = 'reconstitution';
  }
  
  const fossils = extractFossils(allEntries, entry.timestamp, nextLayerTime);
  
  return {
    id: `STRATUM-${entry.id}`,
    depth,
    era,
    timestamp: entry.timestamp,
    eventType,
    system,
    summary: compressed ? `${eventType} (compressed)` : entry.details,
    fossils,
    compressed,
    stenographerRefs: [entry.id],
    readonly: true,
  };
}

export function extractCoreSample(
  system: Stenographer.SystemSource,
  maxDepth: number = 100
): CoreSample {
  const allEntries = Stenographer.getEntriesForSystem(system, 10000);
  
  const layerEvents = allEntries.filter(e => 
    e.event === 'REBALANCE_EXECUTED' || 
    e.event === 'RECONSTITUTION_COMPLETE'
  );
  
  if (layerEvents.length === 0) {
    return {
      system,
      strata: [],
      totalDepth: 0,
      oldestLayer: null,
      newestLayer: null,
      fossilCount: 0,
      readonly: true,
    };
  }
  
  const strata: Stratum[] = [];
  let depth = 0;
  
  for (let i = layerEvents.length - 1; i >= 0 && depth < maxDepth; i--) {
    const entry = layerEvents[i];
    const nextLayerTime = i < layerEvents.length - 1 
      ? layerEvents[i + 1].timestamp 
      : new Date();
    
    const stratum = buildStratum(system, entry, depth, allEntries, nextLayerTime);
    strata.unshift(stratum); // Add to beginning (oldest first)
    depth++;
  }
  
  strata.forEach((s, i) => {
    s.depth = strata.length - 1 - i; // Recompute depth
  });
  
  const totalFossils = strata.reduce((sum, s) => sum + s.fossils.length, 0);
  
  return {
    system,
    strata,
    totalDepth: strata.length,
    oldestLayer: strata.length > 0 ? strata[0].timestamp : null,
    newestLayer: strata.length > 0 ? strata[strata.length - 1].timestamp : null,
    fossilCount: totalFossils,
    readonly: true,
  };
}

export function getStratumDetail(
  coreSample: CoreSample,
  stratumId: string
): StratumDetail | null {
  const index = coreSample.strata.findIndex(s => s.id === stratumId);
  if (index === -1) return null;
  
  const stratum = coreSample.strata[index];
  
  const precedingFossils = index > 0 
    ? coreSample.strata[index - 1].fossils 
    : [];
  
  const followingFossils = index < coreSample.strata.length - 1
    ? coreSample.strata[index + 1].fossils
    : [];
  
  return {
    stratum: { ...stratum },
    precedingFossils,
    followingFossils,
    adjacentStrata: {
      above: index < coreSample.strata.length - 1 
        ? { ...coreSample.strata[index + 1] } 
        : null,
      below: index > 0 
        ? { ...coreSample.strata[index - 1] } 
        : null,
    },
    readonly: true,
  };
}

export function getRecentStrata(
  coreSample: CoreSample,
  count: number = 10
): Stratum[] {
  return coreSample.strata.slice(-count).map(s => ({ ...s }));
}

export function getAncientStrata(
  coreSample: CoreSample,
  count: number = 10
): Stratum[] {
  return coreSample.strata.slice(0, count).map(s => ({ ...s }));
}

export function countFossilsByType(coreSample: CoreSample): Record<FossilType, number> {
  const counts: Record<FossilType, number> = {
    stress_test: 0,
    near_threshold: 0,
    weight_cap: 0,
    tracking_error: 0,
    shrug: 0,
  };
  
  for (const stratum of coreSample.strata) {
    for (const fossil of stratum.fossils) {
      counts[fossil.type]++;
    }
  }
  
  return counts;
}

export function getRemarkableFossils(coreSample: CoreSample): Fossil[] {
  const fossils: Fossil[] = [];
  
  for (const stratum of coreSample.strata) {
    for (const fossil of stratum.fossils) {
      if (fossil.significance === 'remarkable') {
        fossils.push({ ...fossil });
      }
    }
  }
  
  return fossils.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

export function formatCoreSample(coreSample: CoreSample): string[] {
  const lines = [
    `CORE SAMPLE — ${coreSample.system}`,
    `═══════════════════════════════════════════════════════`,
    `Total Depth: ${coreSample.totalDepth} layers`,
    `Fossils Found: ${coreSample.fossilCount}`,
    ``,
  ];
  
  if (coreSample.strata.length === 0) {
    lines.push(`No strata recorded. The system has no history.`);
    return lines;
  }
  
  lines.push(`SURFACE (most recent)`);
  lines.push(`───────────────────────────────────────────────────────`);
  
  const displayStrata = coreSample.strata.slice(-10);
  
  for (const stratum of displayStrata.reverse()) {
    const dateStr = stratum.timestamp.toISOString().split('T')[0];
    const eraMarker = stratum.compressed ? '░' : '█';
    const fossilMarker = stratum.fossils.length > 0 
      ? ` [${stratum.fossils.length} fossils]` 
      : '';
    
    lines.push(`${eraMarker} ${dateStr} | ${stratum.eventType}${fossilMarker}`);
    
    if (!stratum.compressed && stratum.fossils.length > 0) {
      for (const fossil of stratum.fossils.slice(0, 3)) {
        lines.push(`  └─ ${fossil.type}: ${fossil.description.slice(0, 50)}...`);
      }
    }
  }
  
  if (coreSample.strata.length > 10) {
    const hidden = coreSample.strata.length - 10;
    lines.push(`...`);
    lines.push(`[${hidden} more layers compressed]`);
  }
  
  lines.push(`───────────────────────────────────────────────────────`);
  lines.push(`BEDROCK (oldest)`);
  
  return lines;
}

export function formatStratumDetail(detail: StratumDetail): string[] {
  const stratum = detail.stratum;
  const lines = [
    `STRATUM DETAIL — Depth ${stratum.depth}`,
    `═══════════════════════════════════════════════════════`,
    `Date: ${stratum.timestamp.toISOString()}`,
    `Era: ${stratum.era}`,
    `Event: ${stratum.eventType}`,
    `Compressed: ${stratum.compressed ? 'Yes' : 'No'}`,
    ``,
    `Summary: ${stratum.summary}`,
    ``,
    `FOSSILS IN THIS LAYER (${stratum.fossils.length})`,
    `───────────────────────────────────────────────────────`,
  ];
  
  if (stratum.fossils.length === 0) {
    lines.push(`No fossils preserved.`);
  } else {
    for (const fossil of stratum.fossils) {
      lines.push(`[${fossil.significance.toUpperCase()}] ${fossil.type}`);
      lines.push(`  ${fossil.description}`);
      lines.push(``);
    }
  }
  
  lines.push(`ADJACENT STRATA`);
  lines.push(`───────────────────────────────────────────────────────`);
  
  if (detail.adjacentStrata.above) {
    lines.push(`Above: ${detail.adjacentStrata.above.eventType} (${detail.adjacentStrata.above.era})`);
  } else {
    lines.push(`Above: [Surface]`);
  }
  
  if (detail.adjacentStrata.below) {
    lines.push(`Below: ${detail.adjacentStrata.below.eventType} (${detail.adjacentStrata.below.era})`);
  } else {
    lines.push(`Below: [Bedrock]`);
  }
  
  return lines;
}
