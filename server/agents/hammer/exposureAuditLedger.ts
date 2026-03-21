/**
 * EXPOSURE AUDIT LEDGER - Red/Green/Yellow Status
 * Panel Profits Intelligence Bureau
 * 
 * Every exposure gets audited. No exceptions.
 * 
 * Status Rules:
 *   GREEN  → Fully visible, all checks pass
 *   YELLOW → Visible with "Data still stabilizing" label
 *   RED    → Hidden everywhere except Regulator View
 * 
 * Red Conditions:
 *   - component_count < 3
 *   - max(weight) > 0.40
 *   - sum(weight) not in [0.98, 1.02]
 * 
 * Yellow Conditions:
 *   - No valuation snapshot yet
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type AuditStatus = 'GREEN' | 'YELLOW' | 'RED';

export interface ExposureAuditRecord {
  exposure_id: string;
  exposure_name: string;
  status: AuditStatus;
  component_count: number;
  weight_ok: boolean;
  max_weight: number;
  weight_sum: number;
  canonical_issues: number;
  has_valuation: boolean;
  derivative_enabled: boolean;
  reason: string;
  audited_at: string;
}

export interface AuditSummary {
  total: number;
  green: number;
  yellow: number;
  red: number;
  records: ExposureAuditRecord[];
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[HAMMER-AUDIT] Supabase client not configured');
  }
  return supabase;
}

/**
 * Audit a single exposure and determine its status
 */
async function auditExposure(
  client: SupabaseClient,
  exposureId: string
): Promise<ExposureAuditRecord | null> {
  // Get exposure definition
  const { data: exposure } = await client
    .from('exposure_definitions')
    .select('id, canonical_name, exposure_type, status')
    .eq('id', exposureId)
    .single();
  
  if (!exposure) return null;
  
  // Get components
  const { data: components } = await client
    .from('exposure_components')
    .select('id, weight')
    .eq('exposure_id', exposureId);
  
  const componentCount = components?.length || 0;
  const weights = components?.map(c => Number(c.weight)) || [];
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const maxWeight = weights.length > 0 ? Math.max(...weights) : 0;
  
  // Check weight validity
  const weightOk = weightSum >= 0.98 && weightSum <= 1.02 && maxWeight <= 0.40;
  
  // Get latest valuation snapshot
  const { data: valuation } = await client
    .from('exposure_valuation_snapshots')
    .select('id')
    .eq('exposure_id', exposureId)
    .limit(1)
    .single();
  
  const hasValuation = !!valuation;
  
  // Get canonical issue count (for CHARACTER exposures)
  let canonicalIssues = 0;
  if (exposure.exposure_type === 'CHARACTER' && componentCount > 0) {
    const componentRefs = await client
      .from('exposure_components')
      .select('component_ref')
      .eq('exposure_id', exposureId);
    
    if (componentRefs.data) {
      const refs = componentRefs.data.map(c => c.component_ref);
      const { count } = await client
        .from('canonical_issue_links')
        .select('*', { count: 'exact', head: true })
        .eq('source_table', 'price_history')
        .in('source_id', refs)
        .gte('match_confidence', 85);
      
      canonicalIssues = count || 0;
    }
  }
  
  // Check derivative eligibility - derivatives REQUIRE valuation
  const isDerivative = ['OPTION', 'FUTURE', 'SWAP'].includes(exposure.exposure_type);
  const derivativeEnabled = isDerivative ? hasValuation : true;
  
  // Determine status and reason
  let status: AuditStatus = 'GREEN';
  let reason = 'Fully compliant';
  
  // RED conditions
  if (componentCount < 3) {
    status = 'RED';
    reason = `Insufficient components: ${componentCount}/3`;
  } else if (maxWeight > 0.40) {
    status = 'RED';
    reason = `Component dominance: ${(maxWeight * 100).toFixed(1)}% > 40%`;
  } else if (weightSum < 0.98 || weightSum > 1.02) {
    status = 'RED';
    reason = `Weight normalization failure: sum=${weightSum.toFixed(3)}`;
  }
  // YELLOW condition
  else if (!hasValuation) {
    status = 'YELLOW';
    reason = 'Awaiting Hammer valuation snapshot';
  }
  
  return {
    exposure_id: exposureId,
    exposure_name: exposure.canonical_name,
    status,
    component_count: componentCount,
    weight_ok: weightOk,
    max_weight: maxWeight,
    weight_sum: weightSum,
    canonical_issues: canonicalIssues,
    has_valuation: hasValuation,
    derivative_enabled: derivativeEnabled,
    reason,
    audited_at: new Date().toISOString()
  };
}

/**
 * Run full audit across all active exposures
 */
export async function runFullAudit(): Promise<AuditSummary> {
  const client = getClient();
  
  console.log('[HAMMER-AUDIT] Running full exposure audit...');
  
  const { data: exposures } = await client
    .from('exposure_definitions')
    .select('id')
    .eq('status', 'ACTIVE');
  
  if (!exposures || exposures.length === 0) {
    console.log('[HAMMER-AUDIT] No active exposures found');
    return { total: 0, green: 0, yellow: 0, red: 0, records: [] };
  }
  
  const records: ExposureAuditRecord[] = [];
  
  for (const e of exposures) {
    const record = await auditExposure(client, e.id);
    if (record) {
      records.push(record);
    }
  }
  
  const summary: AuditSummary = {
    total: records.length,
    green: records.filter(r => r.status === 'GREEN').length,
    yellow: records.filter(r => r.status === 'YELLOW').length,
    red: records.filter(r => r.status === 'RED').length,
    records
  };
  
  console.log(`[HAMMER-AUDIT] Audit complete: ${summary.total} exposures`);
  console.log(`  GREEN:  ${summary.green}`);
  console.log(`  YELLOW: ${summary.yellow}`);
  console.log(`  RED:    ${summary.red}`);
  
  return summary;
}

/**
 * Write audit results to the exposure_audit_ledger table
 */
export async function persistAuditLedger(records: ExposureAuditRecord[]): Promise<number> {
  const client = getClient();
  
  let persisted = 0;
  
  for (const record of records) {
    const { error } = await client
      .from('exposure_audit_ledger')
      .upsert({
        exposure_id: record.exposure_id,
        status: record.status,
        component_count: record.component_count,
        weight_ok: record.weight_ok,
        max_weight: record.max_weight,
        weight_sum: record.weight_sum,
        canonical_issues: record.canonical_issues,
        has_valuation: record.has_valuation,
        derivative_enabled: record.derivative_enabled,
        reason: record.reason,
        audited_at: record.audited_at
      }, {
        onConflict: 'exposure_id'
      });
    
    if (!error) {
      persisted++;
    }
  }
  
  console.log(`[HAMMER-AUDIT] Persisted ${persisted}/${records.length} audit records`);
  return persisted;
}

/**
 * Get visibility status for an exposure
 * Used by UI to determine what to show
 */
export function getVisibilityRules(status: AuditStatus): {
  visible: boolean;
  showWarning: boolean;
  warningMessage: string | null;
  regulatorOnly: boolean;
} {
  switch (status) {
    case 'GREEN':
      return {
        visible: true,
        showWarning: false,
        warningMessage: null,
        regulatorOnly: false
      };
    case 'YELLOW':
      return {
        visible: true,
        showWarning: true,
        warningMessage: 'Data still stabilizing',
        regulatorOnly: false
      };
    case 'RED':
      return {
        visible: false,
        showWarning: false,
        warningMessage: null,
        regulatorOnly: true
      };
  }
}

/**
 * Try using RPC function first, fallback to manual audit
 */
export async function getAuditStatusViaRPC(): Promise<ExposureAuditRecord[] | null> {
  const client = getClient();
  
  try {
    const { data, error } = await client.rpc('exposure_audit_status');
    
    if (error) {
      console.log(`[HAMMER-AUDIT] RPC unavailable: ${error.message}`);
      return null;
    }
    
    return data?.map((row: any) => ({
      exposure_id: row.exposure_id,
      exposure_name: row.exposure_name,
      status: row.status as AuditStatus,
      component_count: row.component_count,
      weight_ok: row.weight_ok,
      max_weight: row.max_weight,
      weight_sum: row.weight_sum,
      canonical_issues: 0,
      has_valuation: row.has_valuation,
      derivative_enabled: row.derivative_enabled,
      reason: row.reason,
      audited_at: new Date().toISOString()
    })) || null;
  } catch {
    return null;
  }
}

// CLI runner
if (require.main === module) {
  console.log('[HAMMER-AUDIT] Starting exposure audit...\n');
  
  runFullAudit()
    .then(async summary => {
      console.log('\n[HAMMER-AUDIT] Summary:');
      console.log(`  Total:  ${summary.total}`);
      console.log(`  GREEN:  ${summary.green} (fully visible)`);
      console.log(`  YELLOW: ${summary.yellow} (visible with warning)`);
      console.log(`  RED:    ${summary.red} (regulator only)`);
      
      if (summary.red > 0) {
        console.log('\n[HAMMER-AUDIT] RED exposures (hidden from users):');
        for (const r of summary.records.filter(r => r.status === 'RED')) {
          console.log(`  - ${r.exposure_name}: ${r.reason}`);
        }
      }
      
      // Attempt to persist
      try {
        await persistAuditLedger(summary.records);
      } catch (err) {
        console.log('[HAMMER-AUDIT] Note: exposure_audit_ledger table may not exist yet');
      }
    })
    .catch(err => {
      console.error('[HAMMER-AUDIT] Error:', err);
      process.exit(1);
    });
}
