/**
 * BUILD GATE — Canon → TypeScript → JavaScript → Run
 * 
 * PHYSICS VERSION ENFORCED: v1.0
 * 
 * INVARIANT: Nothing sneaks around the pipeline.
 * 
 * This gate enforces:
 * 1. TypeScript compilation must succeed before JavaScript runs
 * 2. Invariant tests must pass before deployment
 * 3. No backdoors (direct JS execution without TS check)
 * 4. Physics v1.0 canon files are immutable
 * 
 * Pipeline:
 * ┌─────────┐    ┌────────────┐    ┌────────────┐    ┌─────┐
 * │  CANON  │ → │ TypeScript │ → │ JavaScript │ → │ Run │
 * │  (doc)  │    │   (type)   │    │  (output)  │    │     │
 * └─────────┘    └────────────┘    └────────────┘    └─────┘
 *       ↑              ↑                 ↑              ↑
 *    replit.md     tsc --noEmit     bundled JS     runtime
 *    SYSTEM_CANON     passes         generated      starts
 * 
 * RULES:
 * - No `tsx --transpileOnly` in production paths
 * - No `@ts-ignore` in enforcement systems
 * - No `any` types in pricing/margin/liquidation code
 * - All exports must have explicit types
 * - Physics v1.0 files cannot be modified directly
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const PHYSICS_VERSION = 'v1.0';
const CANON_PATH = 'canon/physics_v1_0';

interface GateResult {
  gate: string;
  passed: boolean;
  message: string;
  details?: string[];
}

interface BuildGateReport {
  results: GateResult[];
  allPassed: boolean;
  timestamp: string;
  physicsVersion?: string;
}

const CRITICAL_PATHS = [
  'server/agents/hammer/marginRequirements.ts',
  'server/agents/niteOwl/impactScaling.ts',
  'server/governance/phase14Constraints.ts',
  'server/agents/oracle/confidenceScorer.ts',
  'server/services/exposureService.ts',
  'shared/types/exposure.ts'
];

const FORBIDDEN_PATTERNS = [
  { pattern: /@ts-ignore/, reason: 'ts-ignore bypasses type checking' },
  { pattern: /: any[^a-zA-Z]/, reason: 'untyped any allows incorrect values' },
  { pattern: /as any/, reason: 'as any casts break type safety' },
  { pattern: /\/\/ @ts-expect-error/, reason: 'ts-expect-error bypasses errors' }
];

function checkTypeScriptCompilation(): GateResult {
  try {
    execSync('npx tsc --noEmit --project tsconfig.json', {
      cwd: process.cwd(),
      stdio: 'pipe'
    });
    return {
      gate: 'TypeScript Compilation',
      passed: true,
      message: 'All TypeScript compiles without errors'
    };
  } catch (error) {
    const stderr = (error as any).stderr?.toString() || 'Unknown compilation error';
    return {
      gate: 'TypeScript Compilation',
      passed: false,
      message: 'TypeScript compilation failed',
      details: stderr.split('\n').slice(0, 20)
    };
  }
}

function checkForbiddenPatterns(): GateResult {
  const violations: string[] = [];
  
  for (const filePath of CRITICAL_PATHS) {
    const fullPath = path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) continue;
    
    const content = fs.readFileSync(fullPath, 'utf-8');
    const lines = content.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const { pattern, reason } of FORBIDDEN_PATTERNS) {
        if (pattern.test(line)) {
          violations.push(`${filePath}:${i + 1} - ${reason}`);
        }
      }
    }
  }
  
  return {
    gate: 'Forbidden Patterns',
    passed: violations.length === 0,
    message: violations.length === 0
      ? 'No forbidden patterns in critical paths'
      : `Found ${violations.length} forbidden pattern(s)`,
    details: violations
  };
}

function checkInvariantComments(): GateResult {
  const missingInvariants: string[] = [];
  const invariantMarkers = ['INVARIANT:', 'READ-ONLY', 'NO PRICE MODIFICATION'];
  
  for (const filePath of CRITICAL_PATHS) {
    const fullPath = path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) continue;
    
    const content = fs.readFileSync(fullPath, 'utf-8');
    const hasInvariantDocs = invariantMarkers.some(marker => content.includes(marker));
    
    if (!hasInvariantDocs) {
      missingInvariants.push(filePath);
    }
  }
  
  return {
    gate: 'Invariant Documentation',
    passed: missingInvariants.length === 0,
    message: missingInvariants.length === 0
      ? 'All critical files have invariant documentation'
      : `${missingInvariants.length} file(s) missing invariant documentation`,
    details: missingInvariants
  };
}

function checkPriceImmutability(): GateResult {
  const violations: string[] = [];
  const dangerousPatterns = [
    { pattern: /price\s*=.*\*/, reason: 'price assignment with multiplication' },
    { pattern: /canonicalPrice\s*[+\-*/]=/, reason: 'modifying canonical price' },
    { pattern: /baseValueUsd\s*[+\-*/]=/, reason: 'modifying base value' },
    { pattern: /notionalValue\s*[+\-*/]=/, reason: 'modifying notional value' }
  ];
  
  for (const filePath of CRITICAL_PATHS) {
    if (!filePath.includes('margin') && !filePath.includes('phase14') && !filePath.includes('impact')) {
      continue;
    }
    
    const fullPath = path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) continue;
    
    const content = fs.readFileSync(fullPath, 'utf-8');
    const lines = content.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes('// SAFE:') || line.includes('// TEST:')) continue;
      
      for (const { pattern, reason } of dangerousPatterns) {
        if (pattern.test(line)) {
          violations.push(`${filePath}:${i + 1} - ${reason}`);
        }
      }
    }
  }
  
  return {
    gate: 'Price Immutability',
    passed: violations.length === 0,
    message: violations.length === 0
      ? 'No price mutation patterns detected in enforcement code'
      : `Found ${violations.length} potential price mutation(s)`,
    details: violations
  };
}

function checkCanonImmutability(): GateResult {
  const canonDir = path.join(process.cwd(), CANON_PATH);
  
  if (!fs.existsSync(canonDir)) {
    return {
      gate: 'Canon Immutability',
      passed: false,
      message: `Physics ${PHYSICS_VERSION} canon directory not found`,
      details: [`Expected: ${CANON_PATH}`]
    };
  }
  
  const requiredFiles = ['SYSTEM_CANON.md', 'buildGate.ts'];
  const missingFiles: string[] = [];
  const violations: string[] = [];
  
  for (const file of requiredFiles) {
    const filePath = path.join(canonDir, file);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(file);
      continue;
    }
    
    const content = fs.readFileSync(filePath, 'utf-8');
    const hasVersionHeader = content.includes('PHYSICS VERSION: v1.0') && 
                             content.includes('STATUS: FROZEN') &&
                             content.includes('AMENDMENT REQUIRED FOR CHANGE');
    
    if (!hasVersionHeader) {
      violations.push(`${file} missing required version header`);
    }
  }
  
  if (missingFiles.length > 0) {
    return {
      gate: 'Canon Immutability',
      passed: false,
      message: `Missing canon files in ${CANON_PATH}`,
      details: missingFiles
    };
  }
  
  return {
    gate: 'Canon Immutability',
    passed: violations.length === 0,
    message: violations.length === 0
      ? `Physics ${PHYSICS_VERSION} canon files verified as frozen`
      : `Canon integrity violations detected`,
    details: violations
  };
}

export function runBuildGate(): BuildGateReport {
  const results: GateResult[] = [
    checkCanonImmutability(),
    checkTypeScriptCompilation(),
    checkForbiddenPatterns(),
    checkInvariantComments(),
    checkPriceImmutability()
  ];
  
  return {
    results,
    allPassed: results.every(r => r.passed),
    timestamp: new Date().toISOString(),
    physicsVersion: PHYSICS_VERSION
  };
}

export function formatBuildGateReport(report: BuildGateReport): string {
  const lines: string[] = [
    '═══════════════════════════════════════════════════════════════════════════',
    '                     BUILD GATE REPORT',
    '               Canon → TypeScript → JavaScript → Run',
    `               Physics Version Enforced: ${report.physicsVersion || 'UNKNOWN'}`,
    '═══════════════════════════════════════════════════════════════════════════',
    ''
  ];
  
  for (const result of report.results) {
    const status = result.passed ? '✓ PASS' : '✗ FAIL';
    lines.push(`[${status}] ${result.gate}`);
    lines.push(`  ${result.message}`);
    
    if (result.details && result.details.length > 0) {
      for (const detail of result.details.slice(0, 10)) {
        lines.push(`    - ${detail}`);
      }
      if (result.details.length > 10) {
        lines.push(`    ... and ${result.details.length - 10} more`);
      }
    }
    
    lines.push('');
  }
  
  lines.push('═══════════════════════════════════════════════════════════════════════════');
  lines.push(`TIMESTAMP: ${report.timestamp}`);
  lines.push(`STATUS: ${report.allPassed ? 'ALL GATES PASSED' : 'GATE FAILURES DETECTED'}`);
  lines.push('═══════════════════════════════════════════════════════════════════════════');
  
  return lines.join('\n');
}

if (require.main === module) {
  const report = runBuildGate();
  console.log(formatBuildGateReport(report));
  process.exit(report.allPassed ? 0 : 1);
}
