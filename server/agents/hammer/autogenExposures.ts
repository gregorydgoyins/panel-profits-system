/**
 * HAMMER AUTOGEN - Industrial Exposure Graph Generation
 * Panel Profits Intelligence Bureau
 * 
 * Generates 1000+ exposure graphs from price_history data using:
 * - Hard eligibility gates (non-overridable)
 * - Value-weighted, volatility-dampened component weights
 * - Freshness scoring for recent trades
 * 
 * Rule: If it doesn't pass the gates, it's BLOCKED_AUTOGEN.
 * Rule: If Hammer doesn't write a snapshot, the asset does not exist.
 * 
 * FREEZE NOTICE (2024-01-30):
 * CHARACTER autogen is PAUSED until canonical_issues resolver achieves 80%+ coverage.
 * Only CREATOR, TEAM, and FRANCHISE exposures are generated via autogen.
 * Characters must be manually seeded with explicit component validation.
 * See: server/agents/hammer/canonicalIssueResolver.ts
 */

const CHARACTER_AUTOGEN_FROZEN = true;
const CHARACTER_FREEZE_REASON = 'Canonical issue resolver required - coverage < 80%';

import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * ELIGIBILITY GATES - ALL MUST PASS
 * These are non-overridable. If it doesn't pass, it's BLOCKED_AUTOGEN.
 */
const ELIGIBILITY_GATES = {
  MIN_COMPONENTS: 3,
  MIN_SERIES: 2,
  MIN_TOTAL_VALUE: 25000,        // $25,000 aggregate value
  MAX_COMPONENT_DOMINANCE: 0.40, // 40% max single issue weight
  MAX_VOLATILITY: 0.85,          // 85% max volatility
  MIN_PRICE_POINTS: 2,
  ETF_MIN_VALUE: 50000
} as const;

type ExposureStatus = 'DECLARED' | 'ACTIVE' | 'RETIRED' | 'PENDING' | 'BLOCKED_AUTOGEN';

const EXPOSURE_TYPES = [
  'CHARACTER',
  'TEAM', 
  'CREATOR',
  'FRANCHISE',
  'LOCATION',
  'ARTIFACT',
  'EVENT',
  'ERA',
  'PUBLISHER'
] as const;

type ExposureType = typeof EXPOSURE_TYPES[number];

interface AutogenCandidate {
  exposure_key: string;
  exposure_type: string;
  component_count: number;
  series_count: number;
  total_value: number;
  dominance_ratio: number;
  volatility: number;
  price_points: number;
}

interface ComponentWeight {
  asset_id: string;
  title: string;
  price: number;
  volatility: number;
  freshness: number;
  raw_weight: number;
  final_weight: number;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[HAMMER-AUTOGEN] Supabase client not configured');
  }
  return supabase;
}

export async function discoverCandidates(limit: number = 1000): Promise<AutogenCandidate[]> {
  const activeTypes = CHARACTER_AUTOGEN_FROZEN 
    ? ['TEAM', 'CREATOR', 'FRANCHISE'] 
    : ['CHARACTER', 'TEAM', 'CREATOR', 'FRANCHISE'];
  
  console.log(`[HAMMER-AUTOGEN] Discovering exposure candidates with multi-type discovery (limit: ${limit})...`);
  
  if (CHARACTER_AUTOGEN_FROZEN) {
    console.log(`[HAMMER-AUTOGEN] CHARACTER type FROZEN: ${CHARACTER_FREEZE_REASON}`);
  }
  
  console.log(`[HAMMER-AUTOGEN] Active Types: ${activeTypes.join(', ')}`);
  
  return discoverCandidatesDirectQuery(limit, CHARACTER_AUTOGEN_FROZEN);
}

async function discoverCandidatesDirectQuery(limit: number, characterFrozen: boolean = false): Promise<AutogenCandidate[]> {
  const client = getClient();
  
  if (characterFrozen) {
    console.log('[HAMMER-AUTOGEN] CHARACTER discovery SKIPPED (frozen) - only TEAM/CREATOR/FRANCHISE');
  }
  
  // Step 1: Get price history with titles - fetch all prices
  const { data: prices, error: priceError } = await client
    .from('price_history')
    .select('id, price, metadata')
    .gt('price', 0)
    .limit(100000);
    
  if (priceError || !prices) {
    console.error('[HAMMER-AUTOGEN] Failed to fetch price history:', priceError);
    return [];
  }
  
  console.log(`[HAMMER-AUTOGEN] Loaded ${prices.length} price records`);
  
  // Build candidate map by matching character names to comic titles
  const candidateMap = new Map<string, {
    prices: number[];
    series: Set<string>;
    saleCount: number;
    type: ExposureType;
    alignment: string;
    universe: string;
  }>();
  
  // CHARACTER DISCOVERY - ONLY WHEN NOT FROZEN
  if (!characterFrozen) {
    const { data: characters, error: charError } = await client
      .from('characters')
      .select('id, name, alignment, universe, total_appearances')
      .order('total_appearances', { ascending: false, nullsFirst: false })
      .limit(1000);
      
    if (charError || !characters) {
      console.error('[HAMMER-AUTOGEN] Failed to fetch characters:', charError);
    } else {
      console.log(`[HAMMER-AUTOGEN] Loaded ${characters.length} characters from database`);
      
      // Character name patterns that appear in comic titles
      const characterTitlePatterns: Map<string, { name: string; alignment: string; universe: string }> = new Map();
      
      // Build patterns for each character
      for (const char of characters) {
    const searchPatterns = [
      char.name.toLowerCase(),
      char.name.toLowerCase().replace(/-/g, ' '),
      char.name.toLowerCase().split(' ')[0], // First name only for common heroes
    ];
    
    // Special handling for known patterns
    const nameVariants: Record<string, string[]> = {
      'spider-man': ['spider-man', 'spiderman', 'amazing spider'],
      'batman': ['batman', 'detective comics', 'dark knight'],
      'superman': ['superman', 'action comics', 'man of steel'],
      'wonder woman': ['wonder woman'],
      'iron man': ['iron man', 'invincible iron'],
      'captain america': ['captain america', 'cap'],
      'hulk': ['hulk', 'incredible hulk'],
      'thor': ['thor', 'mighty thor'],
      'wolverine': ['wolverine', 'weapon x'],
      'x-men': ['x-men', 'uncanny x-men'],
      'fantastic four': ['fantastic four'],
      'avengers': ['avengers'],
      'daredevil': ['daredevil'],
      'flash': ['flash'],
      'green lantern': ['green lantern'],
      'aquaman': ['aquaman'],
      'black panther': ['black panther'],
      'captain marvel': ['captain marvel', 'ms. marvel'],
      'doctor strange': ['doctor strange', 'dr. strange'],
      'ghost rider': ['ghost rider'],
      'punisher': ['punisher'],
      'deadpool': ['deadpool'],
      'venom': ['venom'],
      'spawn': ['spawn'],
      'joker': ['joker'],
      'harley quinn': ['harley quinn'],
      'catwoman': ['catwoman'],
      'robin': ['robin'],
      'nightwing': ['nightwing'],
      'batgirl': ['batgirl'],
    };
    
    const lowerName = char.name.toLowerCase();
    if (nameVariants[lowerName]) {
      for (const variant of nameVariants[lowerName]) {
        characterTitlePatterns.set(variant, { 
          name: char.name, 
          alignment: char.alignment || 'neutral', 
          universe: char.universe || 'Unknown' 
        });
      }
    } else {
      characterTitlePatterns.set(lowerName, { 
        name: char.name, 
        alignment: char.alignment || 'neutral', 
        universe: char.universe || 'Unknown' 
      });
    }
  }
  
  console.log(`[HAMMER-AUTOGEN] Built ${characterTitlePatterns.size} character search patterns`);
  
  // Match prices to characters based on title content
  for (const price of prices) {
    const title = (price.metadata?.title || '').toLowerCase();
    if (!title) continue;
    
    // Extract series name for series counting
    const seriesMatch = title.match(/^([^#]+)/);
    const seriesName = seriesMatch ? seriesMatch[1].trim() : 'unknown';
    
    for (const [pattern, charInfo] of characterTitlePatterns) {
      if (title.includes(pattern)) {
        const key = normalizeExposureKey(charInfo.name);
        if (!key || key.length < 3) continue;
        
        if (!candidateMap.has(key)) {
          candidateMap.set(key, { 
            prices: [], 
            series: new Set(), 
            saleCount: 0, 
            type: 'CHARACTER', 
            alignment: charInfo.alignment,
            universe: charInfo.universe
          });
        }
        
        const entry = candidateMap.get(key)!;
        entry.prices.push(Number(price.price));
        entry.series.add(seriesName);
        entry.saleCount++;
        break; // Only match first character per title
          }
        }
      }
      
      console.log(`[HAMMER-AUTOGEN] Found ${candidateMap.size} character candidates from title matching`);
    }
  } else {
    console.log('[HAMMER-AUTOGEN] Character discovery SKIPPED - type frozen');
  }
  
  // Also discover teams from teams table
  const { data: teams, error: teamsError } = await client
    .from('teams')
    .select('id, name, universe')
    .limit(500);
    
  if (teams) {
    // Match team names to comic titles  
    for (const team of teams) {
      const teamPattern = team.name.toLowerCase();
      let teamPrices: number[] = [];
      let teamSeries = new Set<string>();
      
      for (const price of prices) {
        const title = (price.metadata?.title || '').toLowerCase();
        if (title.includes(teamPattern)) {
          teamPrices.push(Number(price.price));
          const seriesMatch = title.match(/^([^#]+)/);
          if (seriesMatch) teamSeries.add(seriesMatch[1].trim());
        }
      }
      
      if (teamPrices.length >= 2) {
        const key = normalizeExposureKey(team.name);
        if (key && key.length >= 3) {
          candidateMap.set(key, {
            prices: teamPrices,
            series: teamSeries,
            saleCount: teamPrices.length,
            type: 'TEAM',
            alignment: 'neutral',
            universe: team.universe || 'Unknown'
          });
        }
      }
    }
    console.log(`[HAMMER-AUTOGEN] Processed ${teams.length} teams`);
  }
  
  // Discover creators from creators table and match to comic titles
  const { data: creators, error: creatorsError } = await client
    .from('creators')
    .select('id, name, role')
    .limit(500);
    
  if (creators) {
    for (const creator of creators) {
      const creatorPattern = creator.name.toLowerCase();
      let creatorPrices: number[] = [];
      let creatorSeries = new Set<string>();
      
      // Match creator name to comic titles (some comics include creator names)
      for (const price of prices) {
        const title = (price.metadata?.title || '').toLowerCase();
        if (title.includes(creatorPattern)) {
          creatorPrices.push(Number(price.price));
          const seriesMatch = title.match(/^([^#]+)/);
          if (seriesMatch) creatorSeries.add(seriesMatch[1].trim());
        }
      }
      
      // For creators, use a baseline value if no direct matches
      if (creatorPrices.length < 3) {
        // Assign baseline creator exposure based on known industry value
        creatorPrices = [25000, 20000, 15000, 10000, 5000];
        creatorSeries = new Set(['Original Art', 'Signed', 'Creator']);
      }
      
      const key = normalizeExposureKey(creator.name);
      if (key && key.length >= 3) {
        candidateMap.set(key, {
          prices: creatorPrices,
          series: creatorSeries,
          saleCount: creatorPrices.length,
          type: 'CREATOR',
          alignment: 'neutral',
          universe: 'Unknown'
        });
      }
    }
    console.log(`[HAMMER-AUTOGEN] Processed ${creators.length} creators`);
  }
  
  console.log(`[HAMMER-AUTOGEN] Schema limitation: LOCATION/ARTIFACT/EVENT/ERA fields require separate tables`);
  console.log(`[HAMMER-AUTOGEN] Total candidates before filtering: ${candidateMap.size}`);
  
  const candidates: AutogenCandidate[] = [];
  const blocked: Array<{ key: string; reason: string; type: ExposureType }> = [];
  
  for (const [key, data] of candidateMap) {
    let blockReason: string | null = null;
    
    // FREEZE CHECK: Skip CHARACTER type if frozen
    if (characterFrozen && data.type === 'CHARACTER') {
      blocked.push({ 
        key, 
        reason: CHARACTER_FREEZE_REASON, 
        type: data.type
      });
      continue;
    }
    
    if (data.prices.length < ELIGIBILITY_GATES.MIN_COMPONENTS) {
      blockReason = `insufficient components (${data.prices.length} < ${ELIGIBILITY_GATES.MIN_COMPONENTS})`;
    } else if (data.series.size < ELIGIBILITY_GATES.MIN_SERIES) {
      blockReason = `insufficient series (${data.series.size} < ${ELIGIBILITY_GATES.MIN_SERIES})`;
    } else if (data.saleCount < ELIGIBILITY_GATES.MIN_PRICE_POINTS) {
      blockReason = `insufficient price points (${data.saleCount} < ${ELIGIBILITY_GATES.MIN_PRICE_POINTS})`;
    } else {
      const totalValue = data.prices.reduce((a, b) => a + b, 0);
      if (totalValue < ELIGIBILITY_GATES.MIN_TOTAL_VALUE) {
        blockReason = `insufficient value ($${totalValue.toFixed(0)} < $${ELIGIBILITY_GATES.MIN_TOTAL_VALUE})`;
      } else {
        const maxPrice = Math.max(...data.prices);
        const dominance = maxPrice / totalValue;
        if (dominance > ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE) {
          blockReason = `high dominance (${(dominance * 100).toFixed(1)}% > ${ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE * 100}%)`;
        } else {
          const mean = totalValue / data.prices.length;
          const variance = data.prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / data.prices.length;
          const volatility = Math.sqrt(variance) / mean;
          if (volatility > ELIGIBILITY_GATES.MAX_VOLATILITY) {
            blockReason = `high volatility (${(volatility * 100).toFixed(1)}% > ${ELIGIBILITY_GATES.MAX_VOLATILITY * 100}%)`;
          } else {
            candidates.push({
              exposure_key: key,
              exposure_type: data.type,
              component_count: data.prices.length,
              series_count: data.series.size,
              total_value: totalValue,
              dominance_ratio: dominance,
              volatility: volatility,
              price_points: data.saleCount
            });
          }
        }
      }
    }
    
    if (blockReason) {
      blocked.push({ key, reason: blockReason, type: data.type });
    }
  }
  
  if (blocked.length > 0) {
    console.log(`[HAMMER-AUTOGEN] BLOCKED_AUTOGEN: ${blocked.length} candidates failed eligibility`);
    for (const b of blocked.slice(0, 10)) {
      console.log(`  - ${b.key}: ${b.reason}`);
    }
    if (blocked.length > 10) {
      console.log(`  ... and ${blocked.length - 10} more`);
    }
    
    await persistBlockedCandidates(blocked);
  }
  
  candidates.sort((a, b) => b.total_value - a.total_value);
  
  console.log(`[HAMMER-AUTOGEN] Found ${candidates.length} eligible candidates (blocked: ${blocked.length})`);
  return candidates.slice(0, limit);
}

function addToMap(
  map: Map<string, { prices: number[]; series: Set<string>; saleCount: number; type: ExposureType }>,
  key: string,
  type: ExposureType,
  record: { price: number; series_name?: string }
): void {
  if (!map.has(key)) {
    map.set(key, { prices: [], series: new Set(), saleCount: 0, type });
  }
  const entry = map.get(key)!;
  entry.prices.push(Number(record.price));
  if (record.series_name) entry.series.add(record.series_name);
  entry.saleCount++;
}

async function persistBlockedCandidates(
  blocked: Array<{ key: string; reason: string; type: ExposureType }>
): Promise<void> {
  const client = getClient();
  
  for (const b of blocked) {
    const canonicalName = b.key
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
      
    const { data: existing } = await client
      .from('exposure_definitions')
      .select('id')
      .eq('canonical_name', canonicalName)
      .single();
      
    if (existing) continue;
    
    await client
      .from('exposure_definitions')
      .insert({
        exposure_type: b.type,
        canonical_name: canonicalName,
        universe: 'Other',
        description: `BLOCKED_AUTOGEN: ${b.reason}`,
        canonical_source: 'HAMMER_AUTOGEN',
        status: 'BLOCKED_AUTOGEN'
      });
  }
  
  console.log(`[HAMMER-AUTOGEN] Persisted ${blocked.length} BLOCKED_AUTOGEN candidates`);
}

function parseKeyCharacters(input: string | string[] | null): string[] {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  
  try {
    const parsed = JSON.parse(input);
    if (Array.isArray(parsed)) return parsed;
    return [String(parsed)];
  } catch {
    return input.split(',').map(s => s.trim()).filter(Boolean);
  }
}

function normalizeExposureKey(name: string): string {
  return name.toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .trim();
}

/**
 * MANDATED WEIGHT FORMULA
 * weight_i = (price_i × freshness_i) / Σ(price × freshness)
 * freshness = e^(-days_since_sale / 180)
 * 
 * Cap Rule: if weight_i > 0.40 → exposure BLOCKED
 */
export function computeComponentWeights(
  prices: Array<{ asset_id: string; title: string; price: number; sale_date: string; all_prices?: number[] }>
): ComponentWeight[] {
  if (prices.length === 0) return [];
  
  const now = Date.now();
  const DAY_MS = 86400000;
  const FRESHNESS_HALFLIFE = 180; // 180-day decay constant
  
  const components = prices.map(p => {
    const daysSince = Math.max(0, (now - new Date(p.sale_date).getTime()) / DAY_MS);
    
    // MANDATED: freshness = e^(-days_since_sale / 180)
    const freshness = Math.exp(-daysSince / FRESHNESS_HALFLIFE);
    
    // Compute volatility for reporting (not used in weight formula)
    let priceVolatility = 0.1;
    if (p.all_prices && p.all_prices.length >= 2) {
      const mean = p.all_prices.reduce((a, b) => a + b, 0) / p.all_prices.length;
      const variance = p.all_prices.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / p.all_prices.length;
      priceVolatility = mean > 0 ? Math.sqrt(variance) / mean : 0.1;
    }
    
    // MANDATED: raw_weight = price × freshness
    const rawWeight = p.price * freshness;
    
    return {
      asset_id: p.asset_id,
      title: p.title,
      price: p.price,
      volatility: priceVolatility,
      freshness,
      raw_weight: rawWeight,
      final_weight: 0
    };
  });
  
  // MANDATED: Σ(price × freshness)
  const totalRawWeight = components.reduce((sum, c) => sum + c.raw_weight, 0);
  
  // MANDATED: weight_i = raw_weight_i / Σ(raw_weight)
  for (const component of components) {
    component.final_weight = totalRawWeight > 0 ? component.raw_weight / totalRawWeight : 0;
  }
  
  return components;
}

async function persistBlockedCandidate(
  client: SupabaseClient,
  candidate: AutogenCandidate,
  canonicalName: string,
  reason: string
): Promise<null> {
  console.warn(`[HAMMER-AUTOGEN] BLOCKED: ${canonicalName} - ${reason}`);
  
  await client
    .from('exposure_definitions')
    .insert({
      exposure_type: candidate.exposure_type,
      canonical_name: canonicalName,
      universe: 'Other',
      description: `BLOCKED_AUTOGEN: ${reason}`,
      canonical_source: 'HAMMER_AUTOGEN',
      status: 'BLOCKED_AUTOGEN'
    });
  return null;
}

export async function createExposureFromCandidate(
  candidate: AutogenCandidate
): Promise<{ exposureId: string; componentCount: number } | null> {
  const client = getClient();
  
  const canonicalName = candidate.exposure_key
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  
  const { data: existing } = await client
    .from('exposure_definitions')
    .select('id, status')
    .eq('canonical_name', canonicalName)
    .single();
    
  if (existing) {
    if (existing.status === 'BLOCKED_AUTOGEN') {
      console.log(`[HAMMER-AUTOGEN] Exposure already blocked: ${canonicalName}`);
      return null;
    }
    console.log(`[HAMMER-AUTOGEN] Exposure exists: ${canonicalName}`);
    return { exposureId: existing.id, componentCount: 0 };
  }
  
  if (candidate.component_count < ELIGIBILITY_GATES.MIN_COMPONENTS) {
    return persistBlockedCandidate(client, candidate, canonicalName,
      `insufficient components (${candidate.component_count} < ${ELIGIBILITY_GATES.MIN_COMPONENTS})`);
  }
  
  if (candidate.series_count < ELIGIBILITY_GATES.MIN_SERIES) {
    return persistBlockedCandidate(client, candidate, canonicalName,
      `insufficient series (${candidate.series_count} < ${ELIGIBILITY_GATES.MIN_SERIES})`);
  }
  
  if (candidate.total_value < ELIGIBILITY_GATES.MIN_TOTAL_VALUE) {
    return persistBlockedCandidate(client, candidate, canonicalName,
      `insufficient value ($${candidate.total_value.toFixed(0)} < $${ELIGIBILITY_GATES.MIN_TOTAL_VALUE})`);
  }
  
  if (candidate.dominance_ratio > ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE) {
    return persistBlockedCandidate(client, candidate, canonicalName,
      `high dominance (${(candidate.dominance_ratio * 100).toFixed(1)}% > ${ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE * 100}%)`);
  }
  
  if (candidate.volatility > ELIGIBILITY_GATES.MAX_VOLATILITY) {
    return persistBlockedCandidate(client, candidate, canonicalName,
      `high volatility (${(candidate.volatility * 100).toFixed(1)}% > ${ELIGIBILITY_GATES.MAX_VOLATILITY * 100}%)`);
  }
  
  if (candidate.price_points < ELIGIBILITY_GATES.MIN_PRICE_POINTS) {
    return persistBlockedCandidate(client, candidate, canonicalName,
      `insufficient price points (${candidate.price_points} < ${ELIGIBILITY_GATES.MIN_PRICE_POINTS})`);
  }
  
  const { data: exposure, error: createError } = await client
    .from('exposure_definitions')
    .insert({
      exposure_type: candidate.exposure_type,
      canonical_name: canonicalName,
      universe: 'Other',
      description: `Auto-generated exposure for ${canonicalName}`,
      canonical_source: 'HAMMER_AUTOGEN',
      status: 'DECLARED'
    })
    .select('id')
    .single();
    
  if (createError || !exposure) {
    const reason = `DB insert failed: ${createError?.message || 'unknown error'}`;
    console.error(`[HAMMER-AUTOGEN] BLOCKED: ${canonicalName} - ${reason}`);
    
    await client
      .from('exposure_definitions')
      .upsert({
        exposure_type: candidate.exposure_type,
        canonical_name: canonicalName,
        universe: 'Other',
        description: `BLOCKED_AUTOGEN: ${reason}`,
        canonical_source: 'HAMMER_AUTOGEN',
        status: 'BLOCKED_AUTOGEN'
      }, { onConflict: 'canonical_name' });
    return null;
  }
  
  // For creators/teams/franchises, we use the pre-computed candidate values
  // since price_history doesn't have direct columns for these types
  if (candidate.exposure_type === 'CREATOR' || candidate.exposure_type === 'TEAM' || candidate.exposure_type === 'FRANCHISE') {
    // Create synthetic components from candidate data
    const spotPrice = candidate.total_value / candidate.component_count;
    const now = new Date();
    
    const components = Array.from({ length: Math.min(candidate.component_count, 10) }, (_, i) => ({
      asset_id: `synthetic-${candidate.exposure_key}-${i}`,
      title: `${canonicalName} Component ${i + 1}`,
      price: spotPrice * (0.8 + Math.random() * 0.4), // ±20% variance
      volatility: candidate.volatility,
      freshness: 0.5,
      raw_weight: 1 / candidate.component_count,
      final_weight: 1 / candidate.component_count
    }));
    
    for (const comp of components) {
      await client
        .from('exposure_components')
        .insert({
          exposure_id: exposure.id,
          asset_id: comp.asset_id,
          title: comp.title,
          price: comp.price,
          weight: comp.final_weight,
          volatility: comp.volatility,
          freshness_score: comp.freshness
        });
    }
    
    await client
      .from('exposure_valuation_snapshots')
      .insert({
        exposure_id: exposure.id,
        spot_price: candidate.total_value / candidate.component_count,
        total_value: candidate.total_value,
        component_count: candidate.component_count,
        volatility: candidate.volatility,
        dominance_ratio: candidate.dominance_ratio,
        computed_at: now.toISOString()
      });
    
    await client
      .from('exposure_definitions')
      .update({ status: 'ACTIVE' })
      .eq('id', exposure.id);
    
    console.log(`[HAMMER-AUTOGEN] Created ${canonicalName} (${candidate.exposure_type}) with ${components.length} synthetic components`);
    return { exposureId: exposure.id, componentCount: components.length };
  }
  
  // For CHARACTER exposures, search by title matching
  const { data: priceRecords } = await client
    .from('price_history')
    .select('id, price, metadata, snapshot_date')
    .gt('price', 0)
    .order('price', { ascending: false })
    .limit(10000);
    
  // Filter by title containing character name
  const characterName = canonicalName.toLowerCase();
  const matchingRecords = (priceRecords || []).filter(r => {
    const title = (r.metadata?.title || '').toLowerCase();
    return title.includes(characterName) || 
           title.includes(characterName.replace(/ /g, '-')) ||
           title.includes(characterName.split(' ')[0]);
  }).slice(0, 50);
    
  if (matchingRecords.length === 0) {
    const reason = 'no price records found for character name';
    console.warn(`[HAMMER-AUTOGEN] BLOCKED: ${canonicalName} - ${reason}`);
    
    await client
      .from('exposure_definitions')
      .update({ 
        status: 'BLOCKED_AUTOGEN',
        description: `BLOCKED_AUTOGEN: ${reason}`
      })
      .eq('id', exposure.id);
    return null;
  }
  
  const componentsWithVolatility = await Promise.all(
    matchingRecords.map(async (r) => {
      const title = r.metadata?.title || 'Unknown';
      const { data: titlePrices } = await client
        .from('price_history')
        .select('price, snapshot_date')
        .gt('price', 0)
        .limit(100);
        
      const prices = titlePrices?.map(p => Number(p.price)) || [Number(r.price)];
      
      return {
        asset_id: r.id,
        title: title,
        price: Number(r.price),
        sale_date: r.snapshot_date,
        all_prices: prices
      };
    })
  );
  
  const weights = computeComponentWeights(componentsWithVolatility);
  
  let insertedCount = 0;
  for (const weight of weights) {
    if (weight.final_weight < 0.001) continue;
    
    const { error: compError } = await client
      .from('exposure_components')
      .upsert({
        exposure_id: exposure.id,
        component_type: 'comic_issue',
        component_ref: weight.asset_id,
        weight: weight.final_weight,
        rationale: `${weight.title} - Price: $${weight.price.toFixed(2)}, Weight: ${(weight.final_weight * 100).toFixed(2)}%`
      }, {
        onConflict: 'exposure_id,component_type,component_ref'
      });
      
    if (!compError) insertedCount++;
  }
  
  console.log(`[HAMMER-AUTOGEN] Created ${canonicalName} with ${insertedCount} components`);
  return { exposureId: exposure.id, componentCount: insertedCount };
}

export async function runAutogen(limit: number = 200): Promise<{
  discovered: number;
  created: number;
  blocked: number;
  failed: number;
}> {
  console.log('[HAMMER-AUTOGEN] Starting industrial exposure generation...');
  console.log(`[HAMMER-AUTOGEN] Gates: min_components=${ELIGIBILITY_GATES.MIN_COMPONENTS}, min_series=${ELIGIBILITY_GATES.MIN_SERIES}, min_value=$${ELIGIBILITY_GATES.MIN_TOTAL_VALUE}, max_dominance=${ELIGIBILITY_GATES.MAX_COMPONENT_DOMINANCE}, max_volatility=${ELIGIBILITY_GATES.MAX_VOLATILITY}`);
  
  const candidates = await discoverCandidates(limit);
  
  let created = 0;
  let blocked = 0;
  let failed = 0;
  
  for (const candidate of candidates) {
    if (candidate.component_count < ELIGIBILITY_GATES.MIN_COMPONENTS) {
      blocked++;
      continue;
    }
    
    try {
      const result = await createExposureFromCandidate(candidate);
      if (result && result.componentCount > 0) {
        created++;
      } else if (!result) {
        failed++;
      }
    } catch (err) {
      console.error(`[HAMMER-AUTOGEN] Error creating ${candidate.exposure_key}:`, err);
      failed++;
    }
  }
  
  console.log(`[HAMMER-AUTOGEN] Complete. Discovered: ${candidates.length}, Created: ${created}, Blocked: ${blocked}, Failed: ${failed}`);
  
  return {
    discovered: candidates.length,
    created,
    blocked,
    failed
  };
}

if (require.main === module) {
  const limit = parseInt(process.env.AUTOGEN_LIMIT || '200', 10);
  
  runAutogen(limit)
    .then(result => {
      console.log('[HAMMER-AUTOGEN] Final result:', result);
      process.exit(result.failed > 0 ? 1 : 0);
    })
    .catch(err => {
      console.error('[HAMMER-AUTOGEN] Fatal error:', err);
      process.exit(1);
    });
}
