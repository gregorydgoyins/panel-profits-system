import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

interface BlockedExposure {
  id: string;
  exposure_type: string;
  canonical_name: string;
  description: string;
  created_at: string;
}

interface FailureGroup {
  reason: string;
  count: number;
  exposures: string[];
  schema_requirement: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

const FAILURE_PATTERNS: Record<string, { pattern: RegExp; schema_req: string; priority: 'HIGH' | 'MEDIUM' | 'LOW' }> = {
  'insufficient_components': {
    pattern: /insufficient components/i,
    schema_req: 'Expand price_history coverage or lower MIN_COMPONENTS gate',
    priority: 'MEDIUM'
  },
  'insufficient_series': {
    pattern: /insufficient series/i,
    schema_req: 'Add series field indexing to price_history',
    priority: 'MEDIUM'
  },
  'insufficient_value': {
    pattern: /insufficient value/i,
    schema_req: 'None - market reality gate',
    priority: 'LOW'
  },
  'high_dominance': {
    pattern: /high dominance/i,
    schema_req: 'None - diversification gate working correctly',
    priority: 'LOW'
  },
  'high_volatility': {
    pattern: /high volatility/i,
    schema_req: 'None - risk gate working correctly',
    priority: 'LOW'
  },
  'insufficient_price_points': {
    pattern: /insufficient price points/i,
    schema_req: 'Increase price_history ingestion frequency',
    priority: 'HIGH'
  },
  'no_price_records': {
    pattern: /no price records/i,
    schema_req: 'Add canonical field to price_history for this axis',
    priority: 'HIGH'
  },
  'db_insert_failed': {
    pattern: /DB insert failed/i,
    schema_req: 'Check exposure_definitions schema constraints',
    priority: 'HIGH'
  }
};

function categorizeFailure(description: string): string {
  for (const [category, config] of Object.entries(FAILURE_PATTERNS)) {
    if (config.pattern.test(description)) {
      return category;
    }
  }
  return 'unknown';
}

async function generateBlockedSummary(): Promise<void> {
  console.log('[BLOCKED-SUMMARY] Starting blocked exposure analysis...');
  
  const client = createClient(supabaseUrl, supabaseKey);
  
  const { data: blocked, error } = await client
    .from('exposure_definitions')
    .select('id, exposure_type, canonical_name, description, created_at')
    .eq('status', 'BLOCKED_AUTOGEN')
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('[BLOCKED-SUMMARY] Failed to fetch blocked exposures:', error.message);
    process.exit(1);
  }
  
  if (!blocked || blocked.length === 0) {
    console.log('[BLOCKED-SUMMARY] No blocked exposures found. All gates passed or no autogen run yet.');
    return;
  }
  
  console.log(`[BLOCKED-SUMMARY] Found ${blocked.length} blocked exposures`);
  
  const groups: Record<string, FailureGroup> = {};
  const byAxis: Record<string, number> = {};
  
  for (const exp of blocked as BlockedExposure[]) {
    const category = categorizeFailure(exp.description);
    const config = FAILURE_PATTERNS[category] || { schema_req: 'Unknown', priority: 'LOW' as const };
    
    if (!groups[category]) {
      groups[category] = {
        reason: category,
        count: 0,
        exposures: [],
        schema_requirement: config.schema_req,
        priority: config.priority
      };
    }
    
    groups[category].count++;
    groups[category].exposures.push(exp.canonical_name);
    
    byAxis[exp.exposure_type] = (byAxis[exp.exposure_type] || 0) + 1;
  }
  
  const sortedGroups = Object.values(groups).sort((a, b) => {
    const priorityOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    return b.count - a.count;
  });
  
  const csvLines: string[] = [
    'priority,failure_reason,count,schema_requirement,sample_exposures'
  ];
  
  for (const group of sortedGroups) {
    const samples = group.exposures.slice(0, 5).join('; ');
    const escapedSamples = `"${samples.replace(/"/g, '""')}"`;
    const escapedReq = `"${group.schema_requirement.replace(/"/g, '""')}"`;
    csvLines.push(`${group.priority},${group.reason},${group.count},${escapedReq},${escapedSamples}`);
  }
  
  const csvContent = csvLines.join('\n');
  const outputPath = path.join(process.cwd(), 'blocked_exposure_summary.csv');
  fs.writeFileSync(outputPath, csvContent);
  console.log(`[BLOCKED-SUMMARY] Written to ${outputPath}`);
  
  console.log('\n========== BLOCKED EXPOSURE ROADMAP ==========\n');
  console.log('By Failure Reason (Priority Order):');
  console.log('─'.repeat(60));
  
  for (const group of sortedGroups) {
    console.log(`\n[${group.priority}] ${group.reason}: ${group.count} exposures`);
    console.log(`    Schema Req: ${group.schema_requirement}`);
    console.log(`    Samples: ${group.exposures.slice(0, 3).join(', ')}`);
  }
  
  console.log('\n\nBy Exposure Axis:');
  console.log('─'.repeat(40));
  for (const [axis, count] of Object.entries(byAxis).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${axis}: ${count} blocked`);
  }
  
  console.log('\n\nBuild Order Recommendation:');
  console.log('─'.repeat(40));
  const highPriority = sortedGroups.filter(g => g.priority === 'HIGH');
  const medPriority = sortedGroups.filter(g => g.priority === 'MEDIUM');
  
  if (highPriority.length > 0) {
    console.log('\n1. HIGH PRIORITY (Schema/Data gaps):');
    highPriority.forEach((g, i) => {
      console.log(`   ${i + 1}a. Fix "${g.reason}" - unlocks ${g.count} exposures`);
    });
  }
  
  if (medPriority.length > 0) {
    console.log('\n2. MEDIUM PRIORITY (Coverage expansion):');
    medPriority.forEach((g, i) => {
      console.log(`   ${i + 1}b. Address "${g.reason}" - unlocks ${g.count} exposures`);
    });
  }
  
  console.log('\n3. LOW PRIORITY (Working as intended):');
  console.log('   These are correctly blocked by risk/diversification gates.');
  console.log('   No action needed unless gate thresholds change.');
  
  console.log('\n[BLOCKED-SUMMARY] Complete.');
}

generateBlockedSummary().catch(console.error);
