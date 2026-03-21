/**
 * SCHEMA ASSERTION UTILITY
 * Panel Profits Intelligence Bureau
 * 
 * Ensures agent code matches Supabase schema before running.
 * Agents refuse to run if schema drifts.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

export interface ColumnRequirement {
  table: string;
  column: string;
}

const REQUIRED_COLUMNS: ColumnRequirement[] = [
  { table: 'exposure_definitions', column: 'id' },
  { table: 'exposure_definitions', column: 'canonical_name' },
  { table: 'exposure_definitions', column: 'exposure_type' },
  { table: 'exposure_definitions', column: 'status' },
  { table: 'exposure_definitions', column: 'exposure_state' },
  { table: 'exposure_components', column: 'id' },
  { table: 'exposure_components', column: 'exposure_id' },
  { table: 'exposure_components', column: 'component_title' },
  { table: 'exposure_components', column: 'component_type' },
  { table: 'exposure_components', column: 'weight' },
];

export async function assertSchemaReady(): Promise<void> {
  if (!supabase) {
    throw new Error('[SCHEMA] Supabase client not configured');
  }
  
  // Check CANON_LOCK first
  if (process.env.CANON_LOCK === 'true') {
    throw new Error('CANON LOCK ACTIVE — writes disabled');
  }
  
  console.log('[SCHEMA] Verifying required columns exist in Supabase...');
  
  const missing: string[] = [];
  
  for (const { table, column } of REQUIRED_COLUMNS) {
    // Query information_schema to check if column exists
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .limit(1);
    
    if (error && error.message.includes('does not exist')) {
      missing.push(`${table}.${column}`);
    }
  }
  
  if (missing.length > 0) {
    throw new Error(`SCHEMA MISMATCH: Missing columns: ${missing.join(', ')}`);
  }
  
  console.log('[SCHEMA] All required columns verified');
}

export async function addExposureStateColumn(): Promise<boolean> {
  if (!supabase) {
    throw new Error('[SCHEMA] Supabase client not configured');
  }
  
  console.log('[SCHEMA] Adding exposure_state column to exposure_definitions...');
  
  // Try to query the column first
  const { error: checkError } = await supabase
    .from('exposure_definitions')
    .select('exposure_state')
    .limit(1);
  
  if (!checkError) {
    console.log('[SCHEMA] exposure_state column already exists');
    return true;
  }
  
  if (!checkError.message.includes('does not exist')) {
    console.error('[SCHEMA] Unexpected error:', checkError.message);
    return false;
  }
  
  // Column doesn't exist - need to add it via Supabase SQL editor
  console.log('[SCHEMA] Column does not exist. Run this SQL in Supabase SQL Editor:');
  console.log(`
ALTER TABLE exposure_definitions
ADD COLUMN IF NOT EXISTS exposure_state text NOT NULL DEFAULT 'UNDER_CONSTRUCTION';

CREATE INDEX IF NOT EXISTS idx_exposure_state 
ON exposure_definitions (exposure_state);
  `);
  
  return false;
}

if (require.main === module) {
  addExposureStateColumn()
    .then(exists => {
      if (exists) {
        console.log('[SCHEMA] Ready to proceed');
        process.exit(0);
      } else {
        console.log('[SCHEMA] Manual migration required');
        process.exit(1);
      }
    })
    .catch(err => {
      console.error('[SCHEMA] Error:', err);
      process.exit(1);
    });
}
