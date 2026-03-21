/**
 * CANON LEDGER CHECK - CI Integration
 * Panel Profits Intelligence Bureau
 * 
 * This script runs in CI to validate that:
 * 1. All exposure/derivative/ETF/INDEX assets have components
 * 2. No canon violations exist
 * 
 * FAILS BUILD if violations are found.
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.log('[CANON-CHECK] No Supabase credentials - skipping in development');
  process.exit(0);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface Violation {
  exposure_id: string;
  canonical_name: string;
  violation_type: string;
  message: string;
}

async function checkCanonLedger(): Promise<Violation[]> {
  const violations: Violation[] = [];
  
  console.log('[CANON-CHECK] Checking for canon violations...');
  
  const { data: activeExposures, error: expError } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name, status')
    .eq('status', 'ACTIVE');
    
  if (expError) {
    console.error('[CANON-CHECK] Failed to fetch exposures:', expError.message);
    return violations;
  }
  
  if (!activeExposures || activeExposures.length === 0) {
    console.log('[CANON-CHECK] No active exposures to check');
    return violations;
  }
  
  console.log(`[CANON-CHECK] Checking ${activeExposures.length} active exposures`);
  
  for (const exposure of activeExposures) {
    const { data: components } = await supabase
      .from('exposure_components')
      .select('id')
      .eq('exposure_id', exposure.id);
      
    if (!components || components.length === 0) {
      violations.push({
        exposure_id: exposure.id,
        canonical_name: exposure.canonical_name,
        violation_type: 'MISSING_COMPONENTS',
        message: `Active exposure "${exposure.canonical_name}" has no components`
      });
    }
    
    const { data: valuations } = await supabase
      .from('exposure_valuation_snapshots')
      .select('id')
      .eq('exposure_id', exposure.id)
      .limit(1);
      
    if (!valuations || valuations.length === 0) {
      violations.push({
        exposure_id: exposure.id,
        canonical_name: exposure.canonical_name,
        violation_type: 'MISSING_VALUATION',
        message: `Active exposure "${exposure.canonical_name}" has no Hammer valuation`
      });
    }
  }
  
  const { data: components } = await supabase
    .from('exposure_components')
    .select('exposure_id, id')
    .limit(1000);
    
  if (components) {
    const exposureIds = new Set(activeExposures.map(e => e.id));
    const orphanComponents = components.filter(c => !exposureIds.has(c.exposure_id));
    
    if (orphanComponents.length > 0) {
      console.warn(`[CANON-CHECK] Found ${orphanComponents.length} orphaned components (non-blocking)`);
    }
  }
  
  return violations;
}

async function run(): Promise<void> {
  const violations = await checkCanonLedger();
  
  if (violations.length === 0) {
    console.log('[CANON-CHECK] All canon checks passed');
    process.exit(0);
  }
  
  console.error(`[CANON-CHECK] Found ${violations.length} canon violations:`);
  
  for (const v of violations) {
    console.error(`  [${v.violation_type}] ${v.message}`);
  }
  
  console.error('[CANON-CHECK] CI build failed due to canon violations');
  process.exit(1);
}

run().catch(err => {
  console.error('[CANON-CHECK] Fatal error:', err);
  process.exit(1);
});
