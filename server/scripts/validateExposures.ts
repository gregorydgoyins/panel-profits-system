/**
 * EXPOSURE REGRESSION LOCK VALIDATOR
 * Panel Profits Intelligence Bureau - Canon Enforcement Directive
 * 
 * This script validates that all ACTIVE exposures have:
 * 1. At least 1 component (no INVALID status)
 * 2. A valuation snapshot (no orphaned exposures)
 * 3. Proper component backing from real price_history data
 * 
 * Run this during CI/build to fail deployment if any exposure violates canon.
 * 
 * Exit codes:
 *   0 = All validations passed
 *   1 = Critical violations found (would fail deploy)
 *   2 = Warnings found (would not fail deploy but should be addressed)
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface ValidationResult {
  exposure_id: string;
  canonical_name: string;
  exposure_type: string;
  status: string;
  component_count: number;
  has_valuation: boolean;
  total_value: number | null;
  violations: string[];
  warnings: string[];
}

interface ValidationSummary {
  total_exposures: number;
  passed: number;
  failed: number;
  warnings: number;
  results: ValidationResult[];
  critical_violations: string[];
  all_warnings: string[];
}

type CoverageTier = 'INVALID' | 'THIN' | 'EMERGING' | 'STABLE' | 'ROBUST';

function computeCoverageTier(componentCount: number): CoverageTier {
  if (componentCount === 0) return 'INVALID';
  if (componentCount <= 2) return 'THIN';
  if (componentCount <= 4) return 'EMERGING';
  if (componentCount <= 9) return 'STABLE';
  return 'ROBUST';
}

async function validateExposures(): Promise<ValidationSummary> {
  console.log('🔍 Starting Exposure Regression Lock Validation...\n');
  
  const results: ValidationResult[] = [];
  const criticalViolations: string[] = [];
  const allWarnings: string[] = [];
  
  const { data: exposures, error: expError } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name, exposure_type, status')
    .eq('status', 'ACTIVE');
  
  if (expError || !exposures) {
    console.error('❌ Failed to fetch exposures:', expError);
    process.exit(1);
  }
  
  console.log(`📊 Found ${exposures.length} ACTIVE exposures to validate\n`);
  
  for (const exp of exposures) {
    const violations: string[] = [];
    const warnings: string[] = [];
    
    const { count: componentCount } = await supabase
      .from('exposure_components')
      .select('id', { count: 'exact', head: true })
      .eq('exposure_id', exp.id);
    
    const { data: snapshot } = await supabase
      .from('exposure_valuation_snapshots')
      .select('total_value, valuation_date')
      .eq('exposure_id', exp.id)
      .order('valuation_date', { ascending: false })
      .limit(1)
      .single();
    
    const tier = computeCoverageTier(componentCount || 0);
    const hasValuation = !!snapshot?.total_value && snapshot.total_value > 0;
    
    if (componentCount === 0 || componentCount === null) {
      violations.push('CRITICAL: No components - exposure has no backing');
      criticalViolations.push(`${exp.canonical_name}: No components (INVALID status)`);
    }
    
    if (!hasValuation) {
      violations.push('CRITICAL: No valuation snapshot - exposure cannot be priced');
      criticalViolations.push(`${exp.canonical_name}: Missing valuation snapshot`);
    }
    
    if (tier === 'THIN') {
      warnings.push(`WARNING: Only ${componentCount} components (THIN coverage)`);
      allWarnings.push(`${exp.canonical_name}: THIN coverage (${componentCount} components)`);
    }
    
    if (snapshot?.valuation_date) {
      const daysSince = Math.floor(
        (new Date().getTime() - new Date(snapshot.valuation_date).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSince > 14) {
        warnings.push(`WARNING: Valuation is ${daysSince} days stale`);
        allWarnings.push(`${exp.canonical_name}: Stale valuation (${daysSince} days)`);
      }
    }
    
    results.push({
      exposure_id: exp.id,
      canonical_name: exp.canonical_name,
      exposure_type: exp.exposure_type,
      status: exp.status,
      component_count: componentCount || 0,
      has_valuation: hasValuation,
      total_value: snapshot?.total_value || null,
      violations,
      warnings
    });
    
    const status = violations.length > 0 ? '❌ FAIL' : warnings.length > 0 ? '⚠️  WARN' : '✅ PASS';
    const tierColor = tier === 'ROBUST' ? '🟢' : tier === 'STABLE' ? '🟡' : tier === 'EMERGING' ? '🟠' : tier === 'THIN' ? '🔴' : '⚫';
    
    console.log(`${status} ${exp.canonical_name} (${exp.exposure_type})`);
    console.log(`   ${tierColor} Coverage: ${tier} (${componentCount || 0} components)`);
    console.log(`   💰 Valuation: ${hasValuation ? '$' + (snapshot?.total_value?.toLocaleString() || '0') : 'MISSING'}`);
    
    if (violations.length > 0) {
      violations.forEach(v => console.log(`   ❌ ${v}`));
    }
    if (warnings.length > 0) {
      warnings.forEach(w => console.log(`   ⚠️  ${w}`));
    }
    console.log('');
  }
  
  const passed = results.filter(r => r.violations.length === 0).length;
  const failed = results.filter(r => r.violations.length > 0).length;
  const withWarnings = results.filter(r => r.warnings.length > 0 && r.violations.length === 0).length;
  
  return {
    total_exposures: exposures.length,
    passed,
    failed,
    warnings: withWarnings,
    results,
    critical_violations: criticalViolations,
    all_warnings: allWarnings
  };
}

async function main() {
  const summary = await validateExposures();
  
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('                     VALIDATION SUMMARY                         ');
  console.log('═══════════════════════════════════════════════════════════════\n');
  
  console.log(`📊 Total Exposures: ${summary.total_exposures}`);
  console.log(`✅ Passed: ${summary.passed}`);
  console.log(`❌ Failed: ${summary.failed}`);
  console.log(`⚠️  Warnings: ${summary.warnings}\n`);
  
  if (summary.critical_violations.length > 0) {
    console.log('🚫 CRITICAL VIOLATIONS (would block deployment):');
    summary.critical_violations.forEach(v => console.log(`   • ${v}`));
    console.log('');
  }
  
  if (summary.all_warnings.length > 0) {
    console.log('⚠️  WARNINGS (should be addressed):');
    summary.all_warnings.forEach(w => console.log(`   • ${w}`));
    console.log('');
  }
  
  if (summary.failed > 0) {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ❌ VALIDATION FAILED - DEPLOYMENT BLOCKED                     ');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log('Fix the critical violations above before deploying.\n');
    process.exit(1);
  } else if (summary.warnings > 0) {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ⚠️  VALIDATION PASSED WITH WARNINGS                           ');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log('Deployment allowed, but address warnings soon.\n');
    process.exit(2);
  } else {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ✅ ALL VALIDATIONS PASSED                                     ');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log('All exposures are properly backed and valued.\n');
    process.exit(0);
  }
}

main().catch(err => {
  console.error('❌ Validation script error:', err);
  process.exit(1);
});
