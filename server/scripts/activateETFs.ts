/**
 * ACTIVATE CORE ETFs
 * Panel Profits Intelligence Bureau
 * 
 * Creates and activates the three core ETFs that bundle exposures:
 * - HERO_CORE_ETF: Top hero character exposures
 * - VILLAIN_CORE_ETF: Top villain character exposures  
 * - ERA_INDEX_ETF: Era-based (Golden, Silver, Bronze, Modern) exposures
 * 
 * ETFs are COMPOSITE assets that derive value from underlying exposures.
 * This script runs AFTER exposure generation and Hammer valuation.
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface ETFDefinition {
  id: string;
  symbol: string;
  name: string;
  description: string;
  exposure_type: 'franchise';
  universe: string;
  status: 'ACTIVE';
  components: ETFComponent[];
}

interface ETFComponent {
  exposure_name: string;
  weight: number;
  rationale: string;
}

const HERO_CHARACTERS = [
  'Batman', 'Superman', 'Spider-Man', 'Wonder Woman', 'Iron Man',
  'Captain America', 'Thor', 'Hulk', 'Flash', 'Wolverine'
];

const VILLAIN_CHARACTERS = [
  'Joker', 'Lex Luthor', 'Green Goblin', 'Thanos', 'Magneto',
  'Doctor Doom', 'Venom', 'Darkseid', 'Catwoman', 'Deathstroke'
];

const ERA_EXPOSURES = [
  { name: 'Golden Age Era', weight: 0.25, rationale: 'Pre-1956 comics, highest scarcity' },
  { name: 'Silver Age Era', weight: 0.30, rationale: 'Marvel/DC renaissance 1956-1970' },
  { name: 'Bronze Age Era', weight: 0.25, rationale: 'Mature themes 1970-1985' },
  { name: 'Modern Age Era', weight: 0.20, rationale: 'Contemporary era 1985-present' }
];

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

const ETF_HERO_ID = '11111111-1111-4111-8111-111111111111';
const ETF_VILLAIN_ID = '22222222-2222-4222-8222-222222222222';
const ETF_ERA_ID = '33333333-3333-4333-8333-333333333333';

const CORE_ETFS: ETFDefinition[] = [
  {
    id: ETF_HERO_ID,
    symbol: 'ETF-HERO',
    name: 'Hero Core ETF',
    description: 'Equal-weighted basket of top 10 hero character exposures from Marvel and DC universes',
    exposure_type: 'franchise',
    universe: 'Other',
    status: 'ACTIVE',
    components: HERO_CHARACTERS.map((name, i) => ({
      exposure_name: name,
      weight: 0.10,
      rationale: `Core hero #${i + 1}: ${name}`
    }))
  },
  {
    id: ETF_VILLAIN_ID,
    symbol: 'ETF-VILL',
    name: 'Villain Core ETF',
    description: 'Equal-weighted basket of top 10 villain character exposures from Marvel and DC universes',
    exposure_type: 'franchise',
    universe: 'Other',
    status: 'ACTIVE',
    components: VILLAIN_CHARACTERS.map((name, i) => ({
      exposure_name: name,
      weight: 0.10,
      rationale: `Core villain #${i + 1}: ${name}`
    }))
  },
  {
    id: ETF_ERA_ID,
    symbol: 'ETF-ERA',
    name: 'Era Index ETF',
    description: 'Era-weighted basket tracking comic book age indices (Golden, Silver, Bronze, Modern)',
    exposure_type: 'franchise',
    universe: 'Other',
    status: 'ACTIVE',
    components: ERA_EXPOSURES.map(era => ({
      exposure_name: era.name,
      weight: era.weight,
      rationale: era.rationale
    }))
  }
];

async function findExposureByName(name: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name')
    .ilike('canonical_name', `%${name}%`)
    .limit(1)
    .single();
    
  if (error || !data) {
    console.warn(`[ETF] Could not find exposure: ${name}`);
    return null;
  }
  
  return data.id;
}

async function getExposureValuation(exposureId: string): Promise<number | null> {
  const { data, error } = await supabase
    .from('exposure_valuation_snapshots')
    .select('total_value')
    .eq('exposure_id', exposureId)
    .order('valuation_date', { ascending: false })
    .limit(1)
    .single();
    
  if (error || !data) {
    return null;
  }
  
  return Number(data.total_value);
}

async function activateETF(etf: ETFDefinition): Promise<boolean> {
  console.log(`\n[ETF] Activating ${etf.name} (${etf.symbol})...`);
  
  const { error: defError } = await supabase
    .from('exposure_definitions')
    .upsert({
      id: etf.id,
      canonical_name: etf.name,
      exposure_type: etf.exposure_type,
      universe: etf.universe,
      description: etf.description,
      canonical_source: 'ETF Composite',
      status: etf.status,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
    
  if (defError) {
    console.error(`[ETF] Failed to create definition: ${defError.message}`);
    return false;
  }
  
  console.log(`[ETF] Definition created: ${etf.name}`);
  
  let totalValue = 0;
  let validComponents = 0;
  
  for (const component of etf.components) {
    const exposureId = await findExposureByName(component.exposure_name);
    
    if (!exposureId) {
      console.warn(`[ETF] Skipping component: ${component.exposure_name} (not found)`);
      continue;
    }
    
    const valuation = await getExposureValuation(exposureId);
    
    const { data: existing } = await supabase
      .from('exposure_components')
      .select('id')
      .eq('exposure_id', etf.id)
      .eq('component_ref', exposureId)
      .limit(1)
      .single();
      
    if (existing) {
      console.log(`[ETF] Component already exists: ${component.exposure_name}`);
      if (valuation !== null) {
        totalValue += valuation * component.weight;
        validComponents++;
      }
      continue;
    }
    
    const { error: compError } = await supabase
      .from('exposure_components')
      .insert({
        exposure_id: etf.id,
        component_type: 'comic_issue',
        component_ref: exposureId,
        component_title: component.exposure_name,
        weight: component.weight,
        rationale: component.rationale,
        created_at: new Date().toISOString()
      });
      
    if (compError) {
      console.warn(`[ETF] Failed to add component ${component.exposure_name}: ${compError.message}`);
      continue;
    }
    
    if (valuation !== null) {
      totalValue += valuation * component.weight;
      validComponents++;
      console.log(`[ETF] Added component: ${component.exposure_name} (weight: ${component.weight}, value: $${valuation.toFixed(2)})`);
    } else {
      console.log(`[ETF] Added component: ${component.exposure_name} (weight: ${component.weight}, NO VALUATION)`);
    }
  }
  
  if (validComponents > 0) {
    const today = new Date().toISOString().split('T')[0];
    
    const { error: snapError } = await supabase
      .from('exposure_valuation_snapshots')
      .upsert({
        exposure_id: etf.id,
        valuation_date: today,
        total_value: totalValue,
        volatility: 0.15,
        liquidity_score: 80
      }, { onConflict: 'exposure_id,valuation_date' });
      
    if (snapError) {
      console.error(`[ETF] Failed to write valuation: ${snapError.message}`);
    } else {
      console.log(`[ETF] Valuation written: $${totalValue.toFixed(2)} (${validComponents} components)`);
    }
  }
  
  console.log(`[ETF] ${etf.name} activated with ${validComponents} valid components`);
  return true;
}

async function main() {
  console.log('[ETF] Starting Core ETF Activation...\n');
  console.log('=' .repeat(60));
  
  let success = 0;
  let failed = 0;
  
  for (const etf of CORE_ETFS) {
    const result = await activateETF(etf);
    if (result) {
      success++;
    } else {
      failed++;
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log(`[ETF] Activation Complete: ${success} succeeded, ${failed} failed`);
  
  const { data: etfs } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name, status')
    .eq('exposure_type', 'etf');
    
  console.log('\n[ETF] Active ETFs:');
  for (const etf of etfs || []) {
    const { data: snap } = await supabase
      .from('exposure_valuation_snapshots')
      .select('total_value, component_count')
      .eq('exposure_id', etf.id)
      .order('valuation_date', { ascending: false })
      .limit(1)
      .single();
      
    const value = snap?.total_value ? `$${Number(snap.total_value).toFixed(2)}` : 'NO VALUATION';
    const components = snap?.component_count || 0;
    console.log(`  - ${etf.canonical_name}: ${value} (${components} components)`);
  }
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('[ETF] Fatal error:', err);
    process.exit(1);
  });
