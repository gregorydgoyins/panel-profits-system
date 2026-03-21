/**
 * EXPOSURE SERVICE
 * Panel Profits Intelligence Bureau - Canon-Locked Exposure System
 * 
 * This service manages exposure definitions and components.
 * It enforces the Zero-Placeholder Invariant: exposure assets may not render
 * in UI or emit prices unless status = 'ACTIVE' and at least one valid
 * exposure component exists.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  ExposureDefinition,
  ExposureComponent,
  ExposureValuationSnapshot,
  LegacyExposureValuationSnapshot,
  ExposureWithComponents,
  ExposureType,
  ExposureStatus,
  ExposureUniverse
} from '../../shared/types/exposure';
import { validateExposureForUI, validateExposureName } from './exposureValidator';

// ============================================================================
// SUPABASE CLIENT
// ============================================================================

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase client not configured');
  }
  return supabase;
}

// ============================================================================
// EXPOSURE DEFINITION OPERATIONS
// ============================================================================

/**
 * Get all active exposures that are eligible for UI rendering.
 * Only returns exposures with status = 'ACTIVE' and at least one component.
 */
export async function getActiveExposures(): Promise<ExposureWithComponents[]> {
  const client = getClient();

  const { data: exposures, error: expError } = await client
    .from('exposure_definitions')
    .select('*')
    .eq('status', 'ACTIVE');

  if (expError || !exposures) {
    console.error('Error fetching active exposures:', expError);
    return [];
  }

  // Fetch components for each exposure
  const results: ExposureWithComponents[] = [];

  for (const exposure of exposures) {
    const { data: components, error: compError } = await client
      .from('exposure_components')
      .select('*')
      .eq('exposure_id', exposure.id);

    if (compError) {
      console.error(`Error fetching components for ${exposure.canonical_name}:`, compError);
      continue;
    }

    // Validate for UI eligibility
    const validation = validateExposureForUI(exposure, components || []);
    if (!validation.allowed) {
      console.warn(`Exposure ${exposure.canonical_name} not eligible: ${validation.reason}`);
      continue;
    }

    // Get latest valuation
    const { data: valuations } = await client
      .from('exposure_valuation_snapshots')
      .select('*')
      .eq('exposure_id', exposure.id)
      .order('valuation_date', { ascending: false })
      .limit(1);

    results.push({
      ...exposure,
      components: components || [],
      total_weight: (components || []).reduce((sum, c) => sum + Number(c.weight), 0),
      component_count: (components || []).length,
      latest_valuation: valuations?.[0] || undefined
    });
  }

  return results;
}

/**
 * Get exposures by type (e.g., all characters, all teams).
 */
export async function getExposuresByType(
  exposureType: ExposureType,
  statusFilter?: ExposureStatus
): Promise<ExposureDefinition[]> {
  const client = getClient();

  let query = client
    .from('exposure_definitions')
    .select('*')
    .eq('exposure_type', exposureType);

  if (statusFilter) {
    query = query.eq('status', statusFilter);
  }

  const { data, error } = await query;

  if (error) {
    console.error(`Error fetching ${exposureType} exposures:`, error);
    return [];
  }

  return data || [];
}

/**
 * Get a single exposure with all its components.
 */
export async function getExposureWithComponents(
  exposureId: string
): Promise<ExposureWithComponents | null> {
  const client = getClient();

  const { data: exposure, error: expError } = await client
    .from('exposure_definitions')
    .select('*')
    .eq('id', exposureId)
    .single();

  if (expError || !exposure) {
    console.error('Error fetching exposure:', expError);
    return null;
  }

  const { data: components } = await client
    .from('exposure_components')
    .select('*')
    .eq('exposure_id', exposureId);

  const { data: valuations } = await client
    .from('exposure_valuation_snapshots')
    .select('*')
    .eq('exposure_id', exposureId)
    .order('valuation_date', { ascending: false })
    .limit(1);

  return {
    ...exposure,
    components: components || [],
    total_weight: (components || []).reduce((sum, c) => sum + Number(c.weight), 0),
    component_count: (components || []).length,
    latest_valuation: valuations?.[0] || undefined
  };
}

/**
 * Create a new exposure definition.
 * Validates name against illegal patterns before creation.
 */
export async function createExposure(
  exposure: Omit<ExposureDefinition, 'id' | 'created_at' | 'updated_at'>
): Promise<ExposureDefinition | null> {
  const client = getClient();

  // Validate name
  const nameValidation = validateExposureName(exposure.canonical_name);
  if (!nameValidation.valid) {
    throw new Error(`Invalid exposure name: ${nameValidation.reason}`);
  }

  const { data, error } = await client
    .from('exposure_definitions')
    .insert(exposure)
    .select()
    .single();

  if (error) {
    console.error('Error creating exposure:', error);
    return null;
  }

  return data;
}

/**
 * Add a component to an exposure.
 */
export async function addExposureComponent(
  component: Omit<ExposureComponent, 'id' | 'created_at'>
): Promise<ExposureComponent | null> {
  const client = getClient();

  if (component.weight <= 0) {
    throw new Error('Component weight must be > 0');
  }

  if (!component.rationale || component.rationale.trim().length === 0) {
    throw new Error('Component rationale is required');
  }

  const { data, error } = await client
    .from('exposure_components')
    .insert(component)
    .select()
    .single();

  if (error) {
    console.error('Error adding exposure component:', error);
    return null;
  }

  return data;
}

/**
 * Activate an exposure (set status to ACTIVE).
 * Only succeeds if at least one component exists.
 */
export async function activateExposure(exposureId: string): Promise<boolean> {
  const client = getClient();

  // Check for components
  const { data: components, error: compError } = await client
    .from('exposure_components')
    .select('id')
    .eq('exposure_id', exposureId);

  if (compError || !components || components.length === 0) {
    throw new Error('Cannot activate exposure without components');
  }

  const { error } = await client
    .from('exposure_definitions')
    .update({ status: 'ACTIVE' })
    .eq('id', exposureId);

  if (error) {
    console.error('Error activating exposure:', error);
    return false;
  }

  return true;
}

/**
 * Record a valuation snapshot for an exposure.
 * 
 * @deprecated LEGACY PATH - Use Hammer's writeValuationSnapshot instead.
 * 
 * EXPOSURE SEMANTICS INVARIANT:
 * Exposures are claims, not assets. They never price themselves.
 * This function writes to legacy schema (total_value) for backward compatibility.
 * New code should use Hammer which enforces oracle-sourced prices.
 * 
 * Migration path: Replace callers with Hammer.computeExposureValuation → writeValuationSnapshot
 */
export async function recordValuation(
  exposureId: string,
  totalValue: number,
  volatility?: number,
  liquidityScore?: number
): Promise<LegacyExposureValuationSnapshot | null> {
  console.warn(`[EXPOSURE] recordValuation is deprecated. Use Hammer for valuation snapshots.`);
  
  const client = getClient();

  const { data, error } = await client
    .from('exposure_valuation_snapshots')
    .upsert({
      exposure_id: exposureId,
      valuation_date: new Date().toISOString().split('T')[0],
      total_value: totalValue,
      volatility,
      liquidity_score: liquidityScore
    })
    .select()
    .single();

  if (error) {
    console.error('Error recording valuation:', error);
    return null;
  }

  return data as LegacyExposureValuationSnapshot;
}

/**
 * Get exposure valuation for pricing.
 * Returns null if exposure is not ACTIVE or has no components.
 */
export async function getExposurePrice(exposureId: string): Promise<number | null> {
  const exposure = await getExposureWithComponents(exposureId);

  if (!exposure) {
    return null;
  }

  // Validate for pricing eligibility
  const validation = validateExposureForUI(exposure, exposure.components);
  if (!validation.allowed) {
    console.warn(`Cannot price exposure ${exposure.canonical_name}: ${validation.reason}`);
    return null;
  }

  // Return latest valuation or null
  // Uses aggregate_value_usd (new) or total_value (legacy) for compatibility
  const valuation = exposure.latest_valuation;
  if (!valuation) return null;
  return 'aggregate_value_usd' in valuation 
    ? valuation.aggregate_value_usd 
    : (valuation as any).total_value ?? null;
}

/**
 * Check if Supabase is configured.
 */
export function isExposureServiceAvailable(): boolean {
  return supabase !== null;
}

// ============================================================================
// CANONICAL EXPOSURE SEEDS
// ============================================================================

/**
 * Seed the 10 canonical exposure definitions.
 * These are the foundation entities that explain what exposures exist.
 */
export const CANONICAL_EXPOSURES: Omit<ExposureDefinition, 'id' | 'created_at' | 'updated_at'>[] = [
  {
    exposure_type: 'hero',
    canonical_name: 'Batman',
    universe: 'DC',
    description: 'Bruce Wayne. Core DC character with continuous publication since 1939, extensive media adaptations, and sustained licensing revenue.',
    canonical_source: 'DC Canon / Detective Comics #27',
    status: 'DECLARED'
  },
  {
    exposure_type: 'hero',
    canonical_name: 'Superman',
    universe: 'DC',
    description: 'Kal-El / Clark Kent. Foundational superhero with global cultural and licensing footprint.',
    canonical_source: 'DC Canon / Action Comics #1',
    status: 'DECLARED'
  },
  {
    exposure_type: 'hero',
    canonical_name: 'Spider-Man',
    universe: 'Marvel',
    description: 'Peter Parker. Marvel\'s highest liquidity character asset with deep comic, film, and merchandising exposure.',
    canonical_source: 'Marvel Canon / Amazing Fantasy #15',
    status: 'DECLARED'
  },
  {
    exposure_type: 'team',
    canonical_name: 'Avengers',
    universe: 'Marvel',
    description: 'Composite team exposure representing aggregated value of core Avengers members and team-based storylines.',
    canonical_source: 'Marvel Canon / Avengers #1',
    status: 'DECLARED'
  },
  {
    exposure_type: 'team',
    canonical_name: 'Justice League',
    universe: 'DC',
    description: 'Composite exposure of DC\'s primary hero coalition including Superman, Batman, Wonder Woman, and others.',
    canonical_source: 'DC Canon / Justice League of America #1',
    status: 'DECLARED'
  },
  {
    exposure_type: 'location',
    canonical_name: 'Gotham City',
    universe: 'DC',
    description: 'Fictional city strongly linked to Batman narratives, villains, and multiple story arcs across media.',
    canonical_source: 'DC Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'location',
    canonical_name: 'Metropolis',
    universe: 'DC',
    description: 'Primary setting for Superman narratives and related storylines.',
    canonical_source: 'DC Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'location',
    canonical_name: 'Wakanda',
    universe: 'Marvel',
    description: 'Fictional nation tied to Black Panther with strong modern media impact.',
    canonical_source: 'Marvel Canon / Fantastic Four #52',
    status: 'DECLARED'
  },
  {
    exposure_type: 'artifact',
    canonical_name: 'Batmobile',
    universe: 'DC',
    description: 'Iconic vehicle associated with Batman, appearing across comics, film, and merchandising.',
    canonical_source: 'DC Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'artifact',
    canonical_name: 'Infinity Gauntlet',
    universe: 'Marvel',
    description: 'Central artifact tied to major crossover events and cinematic adaptations.',
    canonical_source: 'Marvel Canon / Thanos Quest',
    status: 'DECLARED'
  }
];

/**
 * Seed all canonical exposures into the database.
 * Skips any that already exist.
 */
export async function seedCanonicalExposures(): Promise<number> {
  if (!supabase) {
    throw new Error('Supabase not configured');
  }

  let inserted = 0;

  for (const exposure of CANONICAL_EXPOSURES) {
    // Check if already exists
    const { data: existing } = await supabase
      .from('exposure_definitions')
      .select('id')
      .eq('canonical_name', exposure.canonical_name)
      .eq('universe', exposure.universe)
      .single();

    if (existing) {
      console.log(`Exposure ${exposure.canonical_name} (${exposure.universe}) already exists`);
      continue;
    }

    const created = await createExposure(exposure);
    if (created) {
      console.log(`Created exposure: ${exposure.canonical_name} (${exposure.universe})`);
      inserted++;
    }
  }

  return inserted;
}
