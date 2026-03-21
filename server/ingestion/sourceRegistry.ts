import { CoverSource, CoverCandidate, SourceDefinition } from './types.js';
import { SourceConfig, configToDefinition } from './adapters/types.js';
import { getAdapter } from './adapters/index.js';
import { SOURCE_DEFINITIONS, getSourceCount, getEnabledSources } from './sourceDefinitions.js';
import { initSourceHealth, getHealthySources } from './sourceHealth.js';

class AdapterSource implements CoverSource {
  definition: SourceDefinition;
  private config: SourceConfig;

  constructor(config: SourceConfig) {
    this.config = config;
    this.definition = configToDefinition(config);
  }

  getName(): string {
    return this.config.name;
  }

  async discover(batchSize: number, offset: number): Promise<CoverCandidate[]> {
    const adapter = getAdapter(this.config.adapter);
    if (!adapter) {
      console.warn(`[REGISTRY] No adapter for type: ${this.config.adapter}`);
      return [];
    }
    return adapter.discover(this.config, batchSize);
  }
}

let ALL_SOURCES: CoverSource[] = [];

export async function initializeAllSources(): Promise<void> {
  const enabled = getEnabledSources();
  ALL_SOURCES = enabled.map(cfg => new AdapterSource(cfg));

  let initialized = 0;
  const batchSize = 20;
  for (let i = 0; i < ALL_SOURCES.length; i += batchSize) {
    const batch = ALL_SOURCES.slice(i, i + batchSize);
    await Promise.all(batch.map(s => initSourceHealth(s.definition).catch(() => {})));
    initialized += batch.length;
  }

  console.log(`[REGISTRY] ${ALL_SOURCES.length} sources initialized (${getSourceCount()} total defined)`);

  const categories = new Map<string, number>();
  for (const cfg of enabled) {
    categories.set(cfg.category, (categories.get(cfg.category) || 0) + 1);
  }
  for (const [cat, count] of categories) {
    console.log(`[REGISTRY]   ${cat}: ${count} sources`);
  }
}

export function getAllSources(): CoverSource[] {
  return ALL_SOURCES;
}

export async function getActiveSources(): Promise<CoverSource[]> {
  const healthyIds = await getHealthySources();
  if (healthyIds.length === 0) {
    return ALL_SOURCES.filter((s) => s.definition.enabled);
  }
  return ALL_SOURCES.filter(
    (s) => s.definition.enabled && healthyIds.includes(s.definition.id)
  );
}

export function selectSourcesForCycle(sources: CoverSource[], count: number): CoverSource[] {
  const weighted = sources.map(s => ({
    source: s,
    weight: s.definition.priority + Math.random() * 30,
  }));
  weighted.sort((a, b) => b.weight - a.weight);
  return weighted.slice(0, count).map(w => w.source);
}

export function getSourceById(id: string): CoverSource | undefined {
  return ALL_SOURCES.find((s) => s.definition.id === id);
}
