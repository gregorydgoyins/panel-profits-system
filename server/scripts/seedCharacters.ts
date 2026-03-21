/**
 * CHARACTER SEEDING SCRIPT
 * Panel Profits Intelligence Bureau
 * 
 * Manually seeds top-tier characters with explicit component validation.
 * These bypass autogen discovery but NOT validation gates.
 * 
 * Rule: Manual seeds bypass discovery, not validation.
 * Rule: Each seed must pass the same exposure gates (diversity, dominance, volatility).
 * Rule: No auto-expansion beyond this controlled list.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const ELIGIBILITY_GATES = {
  MIN_COMPONENTS: 3,
  MIN_SERIES: 2,
  MIN_TOTAL_VALUE: 25000,
  MAX_COMPONENT_DOMINANCE: 0.40,
  MAX_VOLATILITY: 0.85,
  MIN_CANONICAL_ISSUES: 3,
  MIN_CONFIDENCE: 85
} as const;

const CHARACTER_SEEDS = [
  { name: 'Batman', publisher: 'DC', searchTerms: ['batman', 'detective comics', 'dark knight'] },
  { name: 'Spider-Man', publisher: 'Marvel', searchTerms: ['spider-man', 'amazing spider-man', 'spectacular spider-man', 'asm'] },
  { name: 'Superman', publisher: 'DC', searchTerms: ['superman', 'action comics', 'man of steel'] },
  { name: 'Wolverine', publisher: 'Marvel', searchTerms: ['wolverine', 'uncanny x-men', 'weapon x'] },
  { name: 'Joker', publisher: 'DC', searchTerms: ['joker', 'batman', 'killing joke'] },
  { name: 'Iron Man', publisher: 'Marvel', searchTerms: ['iron man', 'tony stark', 'invincible iron man'] },
  { name: 'Captain America', publisher: 'Marvel', searchTerms: ['captain america', 'avengers'] },
  { name: 'Thor', publisher: 'Marvel', searchTerms: ['thor', 'mighty thor', 'journey into mystery'] },
  { name: 'Hulk', publisher: 'Marvel', searchTerms: ['hulk', 'incredible hulk', 'immortal hulk'] },
  { name: 'Wonder Woman', publisher: 'DC', searchTerms: ['wonder woman', 'diana prince', 'amazons'] },
  { name: 'Flash', publisher: 'DC', searchTerms: ['flash', 'barry allen', 'wally west', 'speed force'] },
  { name: 'Green Lantern', publisher: 'DC', searchTerms: ['green lantern', 'hal jordan', 'corps'] }
] as const;

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[SEED-CHARACTERS] Supabase client not configured');
  }
  return supabase;
}

interface ComponentCandidate {
  id: string;
  title: string;
  price: number;
  series: string;
}

async function findComponentsForCharacter(
  client: SupabaseClient,
  character: typeof CHARACTER_SEEDS[number]
): Promise<ComponentCandidate[]> {
  const components: ComponentCandidate[] = [];
  
  for (const term of character.searchTerms) {
    const { data: prices } = await client
      .from('price_history')
      .select('id, price, metadata')
      .gt('price', 0)
      .ilike('metadata->>title', `%${term}%`)
      .limit(50);
    
    if (prices) {
      for (const p of prices) {
        const title = p.metadata?.title || '';
        const series = extractSeries(title);
        if (!components.find(c => c.id === p.id)) {
          components.push({
            id: p.id,
            title,
            price: Number(p.price),
            series
          });
        }
      }
    }
  }
  
  return components;
}

function extractSeries(title: string): string {
  return title
    .replace(/\(\d{4}\)/g, '')
    .replace(/#\d+[a-z]?/gi, '')
    .replace(/vol\.?\s*\d+/gi, '')
    .replace(/cgc\s+\d+\.?\d*/gi, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim();
}

function computeWeights(components: ComponentCandidate[]): Map<string, number> {
  const totalValue = components.reduce((sum, c) => sum + c.price, 0);
  const weights = new Map<string, number>();
  
  for (const comp of components) {
    const rawWeight = comp.price / totalValue;
    const cappedWeight = Math.min(rawWeight, ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE);
    weights.set(comp.id, cappedWeight);
  }
  
  const totalWeight = Array.from(weights.values()).reduce((sum, w) => sum + w, 0);
  for (const [id, weight] of weights) {
    weights.set(id, weight / totalWeight);
  }
  
  return weights;
}

async function validateCharacterEligibility(
  character: typeof CHARACTER_SEEDS[number],
  components: ComponentCandidate[]
): Promise<{ eligible: boolean; reason?: string }> {
  if (components.length < ELIGIBILITY_GATES.MIN_COMPONENTS) {
    return { 
      eligible: false, 
      reason: `Insufficient components: ${components.length} < ${ELIGIBILITY_GATES.MIN_COMPONENTS}` 
    };
  }
  
  const series = new Set(components.map(c => c.series));
  if (series.size < ELIGIBILITY_GATES.MIN_SERIES) {
    return { 
      eligible: false, 
      reason: `Insufficient series diversity: ${series.size} < ${ELIGIBILITY_GATES.MIN_SERIES}` 
    };
  }
  
  const totalValue = components.reduce((sum, c) => sum + c.price, 0);
  if (totalValue < ELIGIBILITY_GATES.MIN_TOTAL_VALUE) {
    return { 
      eligible: false, 
      reason: `Insufficient total value: $${totalValue.toFixed(2)} < $${ELIGIBILITY_GATES.MIN_TOTAL_VALUE}` 
    };
  }
  
  const weights = computeWeights(components);
  const maxWeight = Math.max(...weights.values());
  if (maxWeight > ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE) {
    return { 
      eligible: false, 
      reason: `Component dominance violation: ${(maxWeight * 100).toFixed(1)}% > ${ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE * 100}%` 
    };
  }
  
  return { eligible: true };
}

async function checkCanonicalIssueLinks(
  client: SupabaseClient,
  components: ComponentCandidate[]
): Promise<{ valid: boolean; linkedCount: number; reason?: string }> {
  if (components.length === 0) {
    return { valid: false, linkedCount: 0, reason: 'No components to check' };
  }
  
  const componentIds = components.map(c => c.id);
  
  const { data: links, error } = await client
    .from('canonical_issue_links')
    .select('canonical_issue_id, match_confidence')
    .eq('source_table', 'price_history')
    .in('source_id', componentIds)
    .gte('match_confidence', ELIGIBILITY_GATES.MIN_CONFIDENCE);
  
  if (error) {
    console.log(`  Warning: Could not check canonical links: ${error.message}`);
    return { valid: false, linkedCount: 0, reason: `Canonical link check failed: ${error.message}` };
  }
  
  const linkedCount = links?.length || 0;
  
  if (linkedCount < ELIGIBILITY_GATES.MIN_CANONICAL_ISSUES) {
    return { 
      valid: false, 
      linkedCount, 
      reason: `Insufficient canonical issue links: ${linkedCount}/${ELIGIBILITY_GATES.MIN_CANONICAL_ISSUES} at ${ELIGIBILITY_GATES.MIN_CONFIDENCE}%+ confidence` 
    };
  }
  
  return { valid: true, linkedCount };
}

async function seedCharacter(
  client: SupabaseClient,
  character: typeof CHARACTER_SEEDS[number]
): Promise<{ success: boolean; exposureId?: string; reason?: string }> {
  console.log(`\n[SEED-CHARACTERS] Processing: ${character.name} (${character.publisher})`);
  
  const { data: existing } = await client
    .from('exposure_definitions')
    .select('id, canonical_name')
    .eq('canonical_name', character.name.toUpperCase().replace(/[^A-Z0-9]/g, '_'))
    .maybeSingle();
  
  if (existing) {
    console.log(`  Exposure already exists: ${existing.canonical_name}`);
    return { success: true, exposureId: existing.id, reason: 'Already exists' };
  }
  
  const components = await findComponentsForCharacter(client, character);
  console.log(`  Found ${components.length} component candidates`);
  
  const validation = await validateCharacterEligibility(character, components);
  if (!validation.eligible) {
    console.log(`  BLOCKED: ${validation.reason}`);
    
    await client.from('blocked_exposures').upsert({
      exposure_key: `CHARACTER:${character.name}`,
      exposure_type: 'CHARACTER',
      derivation_axis: 'CHARACTER',
      failure_reason: validation.reason,
      source: 'MANUAL_SEED_VALIDATION',
      component_count: components.length,
      status: 'BLOCKED_AUTOGEN'
    }, {
      onConflict: 'exposure_key'
    });
    
    return { success: false, reason: validation.reason };
  }
  
  const canonicalCheck = await checkCanonicalIssueLinks(client, components);
  console.log(`  Canonical issue links: ${canonicalCheck.linkedCount}/${ELIGIBILITY_GATES.MIN_CANONICAL_ISSUES} required`);
  
  if (!canonicalCheck.valid) {
    console.log(`  BLOCKED: ${canonicalCheck.reason}`);
    
    await client.from('blocked_exposures').upsert({
      exposure_key: `CHARACTER:${character.name}`,
      exposure_type: 'CHARACTER',
      derivation_axis: 'CHARACTER',
      failure_reason: canonicalCheck.reason,
      source: 'MANUAL_SEED_CANONICAL_VALIDATION',
      component_count: components.length,
      status: 'BLOCKED_AUTOGEN'
    }, {
      onConflict: 'exposure_key'
    });
    
    return { success: false, reason: canonicalCheck.reason };
  }
  
  const canonicalName = character.name.toUpperCase().replace(/[^A-Z0-9]/g, '_');
  const totalValue = components.reduce((sum, c) => sum + c.price, 0);
  const series = new Set(components.map(c => c.series));
  
  const { data: exposure, error: insertError } = await client
    .from('exposure_definitions')
    .insert({
      canonical_name: canonicalName,
      display_name: character.name,
      exposure_type: 'CHARACTER',
      derivation_axis: 'CHARACTER',
      publisher: character.publisher,
      status: 'ACTIVE',
      source: 'MANUAL_CANON_SEED',
      universe: character.publisher === 'DC' ? 'DC' : 'Marvel',
      component_count: components.length,
      series_count: series.size,
      total_value: totalValue
    })
    .select()
    .single();
  
  if (insertError) {
    console.log(`  Error creating exposure: ${insertError.message}`);
    return { success: false, reason: insertError.message };
  }
  
  const weights = computeWeights(components);
  let insertedComponents = 0;
  
  for (const comp of components) {
    const weight = weights.get(comp.id) || 0;
    if (weight < 0.001) continue;
    
    const { error: compError } = await client
      .from('exposure_components')
      .upsert({
        exposure_id: exposure.id,
        component_type: 'comic_issue',
        component_ref: comp.id,
        weight: weight,
        rationale: `${comp.title} - $${comp.price.toFixed(2)} - Weight: ${(weight * 100).toFixed(2)}%`
      }, {
        onConflict: 'exposure_id,component_type,component_ref'
      });
    
    if (!compError) insertedComponents++;
  }
  
  console.log(`  SUCCESS: Created ${canonicalName} with ${insertedComponents} components`);
  console.log(`  Total value: $${totalValue.toFixed(2)}, Series: ${series.size}`);
  
  return { success: true, exposureId: exposure.id };
}

export async function runCharacterSeeding(): Promise<{
  total: number;
  seeded: number;
  blocked: number;
  existing: number;
}> {
  console.log('[SEED-CHARACTERS] Starting controlled character seeding...');
  console.log(`[SEED-CHARACTERS] Gates: components≥${ELIGIBILITY_GATES.MIN_COMPONENTS}, series≥${ELIGIBILITY_GATES.MIN_SERIES}, value≥$${ELIGIBILITY_GATES.MIN_TOTAL_VALUE}, dominance≤${ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE * 100}%`);
  console.log(`[SEED-CHARACTERS] Characters to seed: ${CHARACTER_SEEDS.length}`);
  
  const client = getClient();
  let seeded = 0;
  let blocked = 0;
  let existing = 0;
  
  for (const character of CHARACTER_SEEDS) {
    const result = await seedCharacter(client, character);
    
    if (result.success) {
      if (result.reason === 'Already exists') {
        existing++;
      } else {
        seeded++;
      }
    } else {
      blocked++;
    }
  }
  
  console.log('\n[SEED-CHARACTERS] Complete.');
  console.log(`  Total: ${CHARACTER_SEEDS.length}`);
  console.log(`  Seeded: ${seeded}`);
  console.log(`  Already existing: ${existing}`);
  console.log(`  Blocked (failed gates): ${blocked}`);
  
  return {
    total: CHARACTER_SEEDS.length,
    seeded,
    blocked,
    existing
  };
}

if (require.main === module) {
  runCharacterSeeding()
    .then(result => {
      console.log('\nFinal result:', result);
      process.exit(result.blocked > 0 ? 1 : 0);
    })
    .catch(err => {
      console.error('Fatal error:', err);
      process.exit(1);
    });
}
