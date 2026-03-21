/**
 * PANEL PROFITS — PRICING COMPLIANCE VALIDATOR
 * Pre-emission checks (MANDATORY)
 * 
 * All prices must pass these checks before being emitted.
 * Failure at any step MUST halt pricing.
 */

import {
  StockType,
  SlabLabel,
  Era,
  SHARES_PER_ISSUE,
  GRADE_REFERENCE
} from './stockPricingConstants';

// ============================================================================
// TYPES
// ============================================================================

export interface ComplianceInput {
  stockType: StockType;
  taw: number;
  wav: number;
  sharePrice: number;
  sharesTotal: number;
  
  grade?: number;
  label?: SlabLabel;
  era: Era;
  
  capsApplied: string[];
  
  gradeMultiplierApplied?: number;
  labelModifierApplied?: number;
  liquidityPenaltyApplied?: number;
  
  commonTawUsedForVariant?: boolean;
  publisherCapValue?: number;
  franchiseCapValue?: number;
  globalCapValue?: number;
}

export interface ComplianceResult {
  passed: boolean;
  checks: ComplianceCheck[];
  violations: string[];
  warnings: string[];
}

export interface ComplianceCheck {
  rule: string;
  passed: boolean;
  message: string;
  severity: 'error' | 'warning';
}

// ============================================================================
// COMPLIANCE RULES
// ============================================================================

const COMPLIANCE_RULES = {
  EQUITY_SUM_BOUNDED: 'equity_sum_bounded',
  RAW_NO_GRADE_MULTIPLIERS: 'raw_no_grade_multipliers',
  VARIANT_NO_COMMON_POLLUTION: 'variant_no_common_pollution',
  PREFERRED_LIQUIDITY_APPLIED: 'preferred_liquidity_applied',
  CAPS_ENFORCED: 'caps_enforced',
  SHARES_DIVIDE_CORRECTLY: 'shares_divide_correctly',
  POSITIVE_VALUES: 'positive_values',
  WAV_GREATER_THAN_SHARE: 'wav_greater_than_share'
} as const;

// ============================================================================
// MAIN VALIDATOR
// ============================================================================

export function validateCompliance(input: ComplianceInput): ComplianceResult {
  const checks: ComplianceCheck[] = [];
  const violations: string[] = [];
  const warnings: string[] = [];
  
  checks.push(checkEquitySumBounded(input));
  
  checks.push(checkRawNoGradeMultipliers(input));
  
  checks.push(checkVariantNoCommonPollution(input));
  
  checks.push(checkPreferredLiquidityApplied(input));
  
  checks.push(checkCapsEnforced(input));
  
  checks.push(checkSharesDivideCorrectly(input));
  
  checks.push(checkPositiveValues(input));
  
  checks.push(checkWAVGreaterThanShare(input));
  
  for (const check of checks) {
    if (!check.passed) {
      if (check.severity === 'error') {
        violations.push(check.message);
      } else {
        warnings.push(check.message);
      }
    }
  }
  
  const passed = violations.length === 0;
  
  return {
    passed,
    checks,
    violations,
    warnings
  };
}

// ============================================================================
// INDIVIDUAL CHECKS
// ============================================================================

function checkEquitySumBounded(input: ComplianceInput): ComplianceCheck {
  const equitySum = input.sharePrice * input.sharesTotal;
  const tolerance = 0.01; // Allow 1 cent rounding
  const bounded = equitySum <= input.wav + tolerance;
  
  return {
    rule: COMPLIANCE_RULES.EQUITY_SUM_BOUNDED,
    passed: bounded,
    message: bounded 
      ? `Equity sum ($${equitySum.toFixed(2)}) ≤ WAV ($${input.wav.toFixed(2)})`
      : `VIOLATION: Equity sum ($${equitySum.toFixed(2)}) exceeds WAV ($${input.wav.toFixed(2)})`,
    severity: 'error'
  };
}

function checkRawNoGradeMultipliers(input: ComplianceInput): ComplianceCheck {
  if (input.stockType === 'preferred') {
    return {
      rule: COMPLIANCE_RULES.RAW_NO_GRADE_MULTIPLIERS,
      passed: true,
      message: 'Preferred stock may use grade multipliers',
      severity: 'error'
    };
  }
  
  const hasGradeMultiplier = input.gradeMultiplierApplied !== undefined 
    && input.gradeMultiplierApplied !== 1.0;
  
  const passed = !hasGradeMultiplier;
  
  return {
    rule: COMPLIANCE_RULES.RAW_NO_GRADE_MULTIPLIERS,
    passed,
    message: passed
      ? `${input.stockType} stock does not use grade multipliers`
      : `VIOLATION: ${input.stockType} stock must not use grade multipliers (found ${input.gradeMultiplierApplied})`,
    severity: 'error'
  };
}

function checkVariantNoCommonPollution(input: ComplianceInput): ComplianceCheck {
  if (input.stockType !== 'variant') {
    return {
      rule: COMPLIANCE_RULES.VARIANT_NO_COMMON_POLLUTION,
      passed: true,
      message: 'Variant pollution check not applicable for non-variant stock',
      severity: 'error'
    };
  }
  
  if (input.commonTawUsedForVariant === true) {
    return {
      rule: COMPLIANCE_RULES.VARIANT_NO_COMMON_POLLUTION,
      passed: false,
      message: 'VIOLATION: Variant stock derived from common TAW - variants must have independent pricing',
      severity: 'error'
    };
  }
  
  return {
    rule: COMPLIANCE_RULES.VARIANT_NO_COMMON_POLLUTION,
    passed: true,
    message: 'Variant stock is independent - no common pollution detected',
    severity: 'error'
  };
}

function checkPreferredLiquidityApplied(input: ComplianceInput): ComplianceCheck {
  if (input.stockType !== 'preferred') {
    return {
      rule: COMPLIANCE_RULES.PREFERRED_LIQUIDITY_APPLIED,
      passed: true,
      message: 'Liquidity penalty check not applicable for non-preferred stock',
      severity: 'error'
    };
  }
  
  const grade = input.grade ?? GRADE_REFERENCE;
  
  if (grade <= GRADE_REFERENCE) {
    return {
      rule: COMPLIANCE_RULES.PREFERRED_LIQUIDITY_APPLIED,
      passed: true,
      message: `Grade ${grade} ≤ ${GRADE_REFERENCE} - no liquidity penalty required`,
      severity: 'error'
    };
  }
  
  const hasPenalty = input.liquidityPenaltyApplied !== undefined 
    && input.liquidityPenaltyApplied < 1.0;
  
  return {
    rule: COMPLIANCE_RULES.PREFERRED_LIQUIDITY_APPLIED,
    passed: hasPenalty,
    message: hasPenalty
      ? `Liquidity penalty (${input.liquidityPenaltyApplied}) applied for grade ${grade}`
      : `VIOLATION: High-grade (${grade}) preferred stock MUST have liquidity penalty applied`,
    severity: 'error'
  };
}

function checkCapsEnforced(input: ComplianceInput): ComplianceCheck {
  const violations: string[] = [];
  
  if (input.publisherCapValue !== undefined && input.wav > input.publisherCapValue) {
    violations.push(`WAV ($${input.wav.toFixed(2)}) exceeds publisher cap ($${input.publisherCapValue.toFixed(2)})`);
  }
  
  if (input.franchiseCapValue !== undefined && input.wav > input.franchiseCapValue) {
    violations.push(`WAV ($${input.wav.toFixed(2)}) exceeds franchise cap ($${input.franchiseCapValue.toFixed(2)})`);
  }
  
  if (input.globalCapValue !== undefined && input.wav > input.globalCapValue) {
    violations.push(`WAV ($${input.wav.toFixed(2)}) exceeds global cap ($${input.globalCapValue.toFixed(2)})`);
  }
  
  if (violations.length > 0) {
    return {
      rule: COMPLIANCE_RULES.CAPS_ENFORCED,
      passed: false,
      message: `VIOLATION: Cap enforcement failed - ${violations.join('; ')}`,
      severity: 'error'
    };
  }
  
  if (input.capsApplied.length > 0) {
    return {
      rule: COMPLIANCE_RULES.CAPS_ENFORCED,
      passed: true,
      message: `Caps enforced: ${input.capsApplied.join(', ')}`,
      severity: 'error'
    };
  }
  
  return {
    rule: COMPLIANCE_RULES.CAPS_ENFORCED,
    passed: true,
    message: 'No caps triggered (value within bounds)',
    severity: 'error'
  };
}

function checkSharesDivideCorrectly(input: ComplianceInput): ComplianceCheck {
  const expectedSharePrice = input.wav / SHARES_PER_ISSUE;
  const tolerance = 0.01;
  const correct = Math.abs(input.sharePrice - expectedSharePrice) <= tolerance;
  
  return {
    rule: COMPLIANCE_RULES.SHARES_DIVIDE_CORRECTLY,
    passed: correct,
    message: correct
      ? `Share price ($${input.sharePrice.toFixed(4)}) = WAV / ${SHARES_PER_ISSUE}`
      : `VIOLATION: Share price ($${input.sharePrice.toFixed(4)}) ≠ WAV ($${input.wav.toFixed(2)}) / ${SHARES_PER_ISSUE}`,
    severity: 'error'
  };
}

function checkPositiveValues(input: ComplianceInput): ComplianceCheck {
  const allPositive = input.taw >= 0 && input.wav >= 0 && input.sharePrice >= 0;
  
  return {
    rule: COMPLIANCE_RULES.POSITIVE_VALUES,
    passed: allPositive,
    message: allPositive
      ? 'All values are non-negative'
      : `VIOLATION: Negative values detected (TAW: ${input.taw}, WAV: ${input.wav}, Share: ${input.sharePrice})`,
    severity: 'error'
  };
}

function checkWAVGreaterThanShare(input: ComplianceInput): ComplianceCheck {
  const valid = input.wav >= input.sharePrice || input.wav === 0;
  
  return {
    rule: COMPLIANCE_RULES.WAV_GREATER_THAN_SHARE,
    passed: valid,
    message: valid
      ? 'WAV ≥ individual share price'
      : `VIOLATION: Share price ($${input.sharePrice}) exceeds WAV ($${input.wav})`,
    severity: 'error'
  };
}

// ============================================================================
// BATCH VALIDATION
// ============================================================================

export function validateBatchCompliance(
  inputs: ComplianceInput[]
): { allPassed: boolean; results: ComplianceResult[]; failedCount: number } {
  const results = inputs.map(validateCompliance);
  const failedCount = results.filter(r => !r.passed).length;
  
  return {
    allPassed: failedCount === 0,
    results,
    failedCount
  };
}

// ============================================================================
// ASSERTION HELPER (THROWS ON FAILURE)
// ============================================================================

export function assertCompliance(input: ComplianceInput): void {
  const result = validateCompliance(input);
  
  if (!result.passed) {
    throw new Error(`Pricing compliance failed: ${result.violations.join('; ')}`);
  }
}
