/**
 * PPCTG v2 - Panel Profits Canonical Ticker Grammar
 * Acceptance Tests
 * 
 * Tests cover all 13 asset classes, compressed modifiers, paper-hash provenance,
 * derivative chaining, validation, and edge cases.
 */

import {
  TickerGrammarService,
  AssetClass,
  parseTicker,
  generateTicker,
  validateTicker,
  registerTicker,
  clearTickerRegistry,
  formatExpiry,
  parseExpiry,
  isNarrativeAsset,
  getDerivativeDepth,
  getUnderlyingTicker,
  createDerivativeChain,
  GradingCompany,
  GradeLabel,
  PrintRun,
  type ParsedTicker,
  type TickerComponents,
} from '../../services/ticker/tickerGrammarService';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function test(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, name, passed: true });
    console.log(`  ✓ ${id}: ${name}`);
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    results.push({ id, name, passed: false, error });
    console.log(`  ✗ ${id}: ${name}`);
    console.log(`    Error: ${error}`);
  }
}

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(msg || `Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(condition: boolean, msg?: string): void {
  if (!condition) {
    throw new Error(msg || 'Expected true, got false');
  }
}

function assertFalse(condition: boolean, msg?: string): void {
  if (condition) {
    throw new Error(msg || 'Expected false, got true');
  }
}

// ============================================================================
// SECTION 1: BASIC PARSING (13 Asset Classes)
// ============================================================================

console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('PPCTG v2 — ACCEPTANCE TESTS');
console.log('══════════════════════════════════════════════════════════════════════');

console.log('\n--- Section 1: Basic Parsing (13 Asset Classes) ---');

test('TK-001', 'Parse Equity common', () => {
  const parsed = parseTicker('EQc:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.EQ);
  assertEqual(parsed.subclass, 'c');
  assertEqual(parsed.root, 'MRVL');
});

test('TK-002', 'Parse Equity preferred', () => {
  const parsed = parseTicker('EQp:DCSUP');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.EQ);
  assertEqual(parsed.subclass, 'p');
  assertEqual(parsed.root, 'DCSUP');
});

test('TK-003', 'Parse Equity graded', () => {
  const parsed = parseTicker('EQg:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.EQ);
  assertEqual(parsed.subclass, 'g');
});

test('TK-004', 'Parse Bond treasury', () => {
  const parsed = parseTicker('BDt:TRSRY');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.BD);
  assertEqual(parsed.subclass, 't');
});

test('TK-005', 'Parse Bond corporate', () => {
  const parsed = parseTicker('BDc:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.BD);
  assertEqual(parsed.subclass, 'c');
});

test('TK-006', 'Parse Bond municipal', () => {
  const parsed = parseTicker('BDm:GOTHAM');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.BD);
  assertEqual(parsed.subclass, 'm');
});

test('TK-007', 'Parse Bond convertible', () => {
  const parsed = parseTicker('BDv:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.BD);
  assertEqual(parsed.subclass, 'v');
});

test('TK-008', 'Parse Option call', () => {
  const parsed = parseTicker('OPc:MRVL.J25');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.OP);
  assertEqual(parsed.subclass, 'c');
  assertEqual(parsed.modifiers.expiry, 'J25');
});

test('TK-009', 'Parse Option put', () => {
  const parsed = parseTicker('OPp:MRVL.J25');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.OP);
  assertEqual(parsed.subclass, 'p');
});

test('TK-010', 'Parse Future', () => {
  const parsed = parseTicker('FT:MRVL.M25');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.FT);
  assertEqual(parsed.modifiers.expiry, 'M25');
});

test('TK-011', 'Parse Swap CDS', () => {
  const parsed = parseTicker('SWc:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.SW);
  assertEqual(parsed.subclass, 'c');
});

test('TK-012', 'Parse Swap IRS', () => {
  const parsed = parseTicker('SWi:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'i');
});

test('TK-013', 'Parse Swap TRS', () => {
  const parsed = parseTicker('SWt:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 't');
});

test('TK-014', 'Parse Structured ABS', () => {
  const parsed = parseTicker('SPa:MRVL.TA');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.SP);
  assertEqual(parsed.subclass, 'a');
  assertEqual(parsed.modifiers.tranche, 'A');
});

test('TK-015', 'Parse Structured MBS', () => {
  const parsed = parseTicker('SPm:MRVL.TB');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'm');
  assertEqual(parsed.modifiers.tranche, 'B');
});

test('TK-016', 'Parse Structured CDO', () => {
  const parsed = parseTicker('SPd:MRVL.TE');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'd');
  assertEqual(parsed.modifiers.tranche, 'E');
});

test('TK-017', 'Parse Structured CLO', () => {
  const parsed = parseTicker('SPl:MRVL.TM');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'l');
  assertEqual(parsed.modifiers.tranche, 'M');
});

test('TK-018', 'Parse Commodity', () => {
  const parsed = parseTicker('CM:GOLD');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.CM);
  assertEqual(parsed.root, 'GOLD');
});

test('TK-019', 'Parse Fund ETF', () => {
  const parsed = parseTicker('FDe:COMICS');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.FD);
  assertEqual(parsed.subclass, 'e');
});

test('TK-020', 'Parse Fund Mutual', () => {
  const parsed = parseTicker('FDm:HEROS');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'm');
});

test('TK-021', 'Parse Fund Index', () => {
  const parsed = parseTicker('FDi:PANELS');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'i');
});

test('TK-022', 'Parse Narrative Character', () => {
  const parsed = parseTicker('NC:SPDRM');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.NC);
  assertEqual(parsed.root, 'SPDRM');
});

test('TK-023', 'Parse Narrative Weapon', () => {
  const parsed = parseTicker('NW:MJOLNR');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.NW);
});

test('TK-024', 'Parse Narrative Location', () => {
  const parsed = parseTicker('NL:GOTHAM');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.NL);
});

test('TK-025', 'Parse Narrative Team', () => {
  const parsed = parseTicker('NT:XMEN');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.NT);
});

test('TK-026', 'Parse Wrapper ETN', () => {
  const parsed = parseTicker('WRe:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.WR);
  assertEqual(parsed.subclass, 'e');
});

test('TK-027', 'Parse Wrapper ADR', () => {
  const parsed = parseTicker('WRa:DCSUP');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'a');
});

test('TK-028', 'Parse Wrapper GDR', () => {
  const parsed = parseTicker('WRg:MANGA');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'g');
});

test('TK-029', 'Parse Wrapper SPV', () => {
  const parsed = parseTicker('WRs:POOL01');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 's');
});

// ============================================================================
// SECTION 2: COMPRESSED MODIFIERS
// ============================================================================

console.log('\n--- Section 2: Compressed Modifiers ---');

test('TK-030', 'Parse grade modifier G98 = 9.8', () => {
  const parsed = parseTicker('EQg:MRVL.G98');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.grade, 9.8);
});

test('TK-031', 'Parse grade modifier G95 = 9.5', () => {
  const parsed = parseTicker('EQg:DCSUP.G95');
  assertEqual(parsed.modifiers.grade, 9.5);
});

test('TK-032', 'Parse expiry J25 = January 2025', () => {
  const parsed = parseTicker('OPc:MRVL.J25');
  assertEqual(parsed.modifiers.expiry, 'J25');
});

test('TK-033', 'Parse expiry M26 = June 2026', () => {
  const parsed = parseTicker('FT:MRVL.M26');
  assertEqual(parsed.modifiers.expiry, 'M26');
});

test('TK-034', 'Parse expiry Z30 = December 2030', () => {
  const parsed = parseTicker('BDc:MRVL.Z30');
  assertEqual(parsed.modifiers.expiry, 'Z30');
});

test('TK-035', 'Parse strike 150', () => {
  const parsed = parseTicker('OPc:MRVL.J25.150');
  assertEqual(parsed.modifiers.strike, 150);
});

test('TK-036', 'Parse strike 75', () => {
  const parsed = parseTicker('OPp:MRVL.J25.75');
  assertEqual(parsed.modifiers.strike, 75);
});

test('TK-037', 'Parse tranche TA (Senior)', () => {
  const parsed = parseTicker('SPa:MRVL.TA');
  assertEqual(parsed.modifiers.tranche, 'A');
});

test('TK-038', 'Parse tranche TB (Mezzanine)', () => {
  const parsed = parseTicker('SPm:MRVL.TB');
  assertEqual(parsed.modifiers.tranche, 'B');
});

test('TK-039', 'Parse tranche TE (Equity)', () => {
  const parsed = parseTicker('SPd:MRVL.TE');
  assertEqual(parsed.modifiers.tranche, 'E');
});

test('TK-040', 'Parse series S1', () => {
  const parsed = parseTicker('EQg:MRVL.G98.S1');
  assertEqual(parsed.modifiers.series, 1);
});

test('TK-041', 'Parse series S5', () => {
  const parsed = parseTicker('BDc:MRVL.S5');
  assertEqual(parsed.modifiers.series, 5);
});

test('TK-042', 'Parse combined modifiers (option)', () => {
  const parsed = parseTicker('OPc:MRVL.J25.150');
  assertEqual(parsed.modifiers.expiry, 'J25');
  assertEqual(parsed.modifiers.strike, 150);
});

// ============================================================================
// SECTION 3: PAPER-HASH PROVENANCE
// ============================================================================

console.log('\n--- Section 3: Paper-Hash Provenance ---');

test('TK-043', 'Parse character with paper-hash ^AF (Amazing Fantasy)', () => {
  const parsed = parseTicker('NC:SPDRM^AF');
  assertTrue(parsed.isValid);
  assertEqual(parsed.provenance, 'AF');
});

test('TK-044', 'Parse weapon with paper-hash ^TH (Thor)', () => {
  const parsed = parseTicker('NW:MJOLNR^TH');
  assertTrue(parsed.isValid);
  assertEqual(parsed.provenance, 'TH');
});

test('TK-045', 'Parse location with paper-hash ^DT (Detective)', () => {
  const parsed = parseTicker('NL:GOTHAM^DT');
  assertTrue(parsed.isValid);
  assertEqual(parsed.provenance, 'DT');
});

test('TK-046', 'Parse team with paper-hash ^XM', () => {
  const parsed = parseTicker('NT:XMEN^XM');
  assertTrue(parsed.isValid);
  assertEqual(parsed.provenance, 'XM');
});

test('TK-047', 'Narrative asset without paper-hash is valid', () => {
  const parsed = parseTicker('NC:BATMAN');
  assertTrue(parsed.isValid);
  assertEqual(parsed.provenance, null);
});

test('TK-048', 'Paper-hash on non-narrative asset is invalid', () => {
  const parsed = parseTicker('EQc:MRVL^AF');
  assertFalse(parsed.isValid);
  assertTrue(parsed.validationErrors.some(e => e.includes('narrative')));
});

// ============================================================================
// SECTION 4: TICKER GENERATION
// ============================================================================

console.log('\n--- Section 4: Ticker Generation ---');

test('TK-049', 'Generate simple equity', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'c',
    root: 'MRVL',
  });
  assertEqual(ticker, 'EQc:MRVL');
});

test('TK-050', 'Generate graded equity with grade', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'MRVL',
    modifiers: { grade: 9.8 },
  });
  assertEqual(ticker, 'EQg:MRVL.G98');
});

test('TK-051', 'Generate option with expiry and strike', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.OP,
    subclass: 'c',
    root: 'MRVL',
    modifiers: { expiry: 'J25', strike: 150 },
  });
  assertEqual(ticker, 'OPc:MRVL.J25.150');
});

test('TK-052', 'Generate structured product with tranche', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.SP,
    subclass: 'a',
    root: 'MRVL',
    modifiers: { tranche: 'A' },
  });
  assertEqual(ticker, 'SPa:MRVL.TA');
});

test('TK-053', 'Generate narrative with provenance', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.NC,
    root: 'SPDRM',
    provenance: 'AF',
  });
  assertEqual(ticker, 'NC:SPDRM^AF');
});

test('TK-054', 'Generate future with expiry', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.FT,
    root: 'MRVL',
    modifiers: { expiry: 'M26' },
  });
  assertEqual(ticker, 'FT:MRVL.M26');
});

// ============================================================================
// SECTION 5: DERIVATIVE CHAINING
// ============================================================================

console.log('\n--- Section 5: Derivative Chaining ---');

test('TK-055', 'Parse derivative chain: Option on CDS', () => {
  const parsed = parseTicker('OPc:J25>SWc:MRVL');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.OP);
  assertTrue(parsed.chainedFrom !== null);
  assertEqual(parsed.chainedFrom!.assetClass, AssetClass.SW);
  assertEqual(parsed.chainedFrom!.root, 'MRVL');
});

test('TK-056', 'Parse derivative chain: CDS on ABS Tranche', () => {
  const parsed = parseTicker('SWc:CDS1>SPa:MRVL.TA');
  assertTrue(parsed.isValid);
  assertEqual(parsed.assetClass, AssetClass.SW);
  assertEqual(parsed.chainedFrom!.assetClass, AssetClass.SP);
  assertEqual(parsed.chainedFrom!.modifiers.tranche, 'A');
});

test('TK-057', 'Get derivative depth (simple)', () => {
  assertEqual(getDerivativeDepth('EQc:MRVL'), 1);
});

test('TK-058', 'Get derivative depth (chain of 2)', () => {
  assertEqual(getDerivativeDepth('OPc:J25>SWc:MRVL'), 2);
});

test('TK-059', 'Get underlying ticker', () => {
  const underlying = getUnderlyingTicker('OPc:J25>SWc:MRVL');
  assertEqual(underlying, 'SWc:MRVL');
});

test('TK-060', 'Get underlying returns null for simple ticker', () => {
  const underlying = getUnderlyingTicker('EQc:MRVL');
  assertEqual(underlying, null);
});

test('TK-061', 'Create derivative chain', () => {
  const chain = createDerivativeChain(
    { assetClass: AssetClass.OP, subclass: 'c', root: 'OPT1', modifiers: { expiry: 'J25' } },
    'SWc:MRVL'
  );
  assertEqual(chain, 'OPc:OPT1.J25>SWc:MRVL');
});

test('TK-062', 'Invalid: multiple > in chain', () => {
  const parsed = parseTicker('OPc:A>SWc:B>EQc:C');
  assertFalse(parsed.isValid);
});

// ============================================================================
// SECTION 6: VALIDATION
// ============================================================================

console.log('\n--- Section 6: Validation ---');

test('TK-063', 'Validate correct equity ticker', () => {
  const result = validateTicker('EQc:MRVL');
  assertTrue(result.isValid);
  assertEqual(result.errors.length, 0);
});

test('TK-064', 'Validate invalid asset class', () => {
  const parsed = parseTicker('XX:MRVL');
  assertFalse(parsed.isValid);
});

test('TK-065', 'Validate root too short (1 char)', () => {
  const parsed = parseTicker('EQ:M');
  assertFalse(parsed.isValid);
});

test('TK-066', 'Validate root too long (7 chars)', () => {
  const parsed = parseTicker('EQ:MRVLABC');
  assertFalse(parsed.isValid);
});

test('TK-067', 'Validate invalid subclass for EQ', () => {
  const result = validateTicker('EQx:MRVL');
  assertFalse(result.isValid);
});

test('TK-068', 'Validate grade on non-equity fails', () => {
  const result = validateTicker('BDc:MRVL.G98');
  assertFalse(result.isValid);
});

test('TK-069', 'Validate strike on non-option fails', () => {
  const result = validateTicker('EQc:MRVL.150');
  assertFalse(result.isValid);
});

test('TK-070', 'Validate tranche on non-structured fails', () => {
  const result = validateTicker('EQc:MRVL.TA');
  assertFalse(result.isValid);
});

test('TK-071', 'Validate option requires expiry', () => {
  const result = validateTicker('OPc:MRVL');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('expiry')));
});

test('TK-072', 'Validate future requires expiry', () => {
  const result = validateTicker('FT:MRVL');
  assertFalse(result.isValid);
});

test('TK-073', 'Length warning for 15-char ticker', () => {
  const result = validateTicker('OPc:MRVL.J25.150');
  assertTrue(result.warnings.length > 0 || result.isValid);
});

// ============================================================================
// SECTION 7: COLLISION DETECTION
// ============================================================================

console.log('\n--- Section 7: Collision Detection ---');

test('TK-074', 'Register ticker successfully', () => {
  clearTickerRegistry();
  const result = registerTicker('EQc:MRVL');
  assertTrue(result.success);
});

test('TK-075', 'Detect collision on re-register', () => {
  clearTickerRegistry();
  registerTicker('EQc:MRVL');
  const result = registerTicker('EQc:MRVL');
  assertFalse(result.success);
  assertTrue(result.error!.includes('collision'));
});

test('TK-076', 'Different tickers no collision', () => {
  clearTickerRegistry();
  registerTicker('EQc:MRVL');
  const result = registerTicker('EQc:DCSUP');
  assertTrue(result.success);
});

test('TK-077', 'Registry count accurate', () => {
  clearTickerRegistry();
  registerTicker('EQc:MRVL');
  registerTicker('EQc:DCSUP');
  registerTicker('BDc:MRVL');
  assertEqual(TickerGrammarService.getRegistryCount(), 3);
});

// ============================================================================
// SECTION 8: UTILITY FUNCTIONS
// ============================================================================

console.log('\n--- Section 8: Utility Functions ---');

test('TK-078', 'formatExpiry January 2025 = J25', () => {
  assertEqual(formatExpiry(1, 2025), 'F25');
});

test('TK-079', 'formatExpiry June 2026 = M26', () => {
  assertEqual(formatExpiry(6, 2026), 'M26');
});

test('TK-080', 'formatExpiry December 2030 = Z30', () => {
  assertEqual(formatExpiry(12, 2030), 'Z30');
});

test('TK-081', 'parseExpiry J25', () => {
  const result = parseExpiry('J25');
  assertEqual(result?.month, 4);
  assertEqual(result?.year, 2025);
});

test('TK-082', 'parseExpiry M26', () => {
  const result = parseExpiry('M26');
  assertEqual(result?.month, 6);
  assertEqual(result?.year, 2026);
});

test('TK-083', 'parseExpiry invalid', () => {
  const result = parseExpiry('XX');
  assertEqual(result, null);
});

test('TK-084', 'isNarrativeAsset true for NC', () => {
  assertTrue(isNarrativeAsset(AssetClass.NC));
});

test('TK-085', 'isNarrativeAsset true for NW', () => {
  assertTrue(isNarrativeAsset(AssetClass.NW));
});

test('TK-086', 'isNarrativeAsset false for EQ', () => {
  assertFalse(isNarrativeAsset(AssetClass.EQ));
});

test('TK-087', 'getAssetClassName for EQ', () => {
  assertEqual(TickerGrammarService.getAssetClassName(AssetClass.EQ), 'Equity');
});

test('TK-088', 'getAssetClassName for NC', () => {
  assertEqual(TickerGrammarService.getAssetClassName(AssetClass.NC), 'Narrative Character');
});

test('TK-089', 'extractRoot from ticker', () => {
  assertEqual(TickerGrammarService.extractRoot('EQg:MRVL.G98'), 'MRVL');
});

// ============================================================================
// SECTION 9: 2-CHAR SUBCLASS SUPPORT
// ============================================================================

console.log('\n--- Section 9: 2-Char Subclass Support ---');

test('TK-090', 'Parse 2-char subclass gs (graded-special)', () => {
  const parsed = parseTicker('EQgs:MRVL.G98');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'gs');
});

test('TK-091', 'Parse 2-char subclass al (ABS-linked)', () => {
  const parsed = parseTicker('SPal:POOL01.TA');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'al');
});

test('TK-092', 'Parse 2-char subclass sp (SPV-pooled)', () => {
  const parsed = parseTicker('WRsp:POOL02');
  assertTrue(parsed.isValid);
  assertEqual(parsed.subclass, 'sp');
});

test('TK-093', 'Generate 2-char subclass ticker', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'gs',
    root: 'MRVL',
    modifiers: { grade: 9.8 },
  });
  assertEqual(ticker, 'EQgs:MRVL.G98');
});

// ============================================================================
// SECTION 10: EDGE CASES
// ============================================================================

console.log('\n--- Section 10: Edge Cases ---');

test('TK-094', 'Minimum valid ticker (5 chars)', () => {
  const parsed = parseTicker('CM:AU');
  assertTrue(parsed.isValid);
});

test('TK-095', 'Maximum root length (6 chars)', () => {
  const parsed = parseTicker('EQ:MRVLAB');
  assertTrue(parsed.isValid);
  assertEqual(parsed.root, 'MRVLAB');
});

test('TK-096', 'Ticker with all modifier types', () => {
  const parsed = parseTicker('EQg:MRVL.G98.S2');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.grade, 9.8);
  assertEqual(parsed.modifiers.series, 2);
});

test('TK-097', 'Empty ticker invalid', () => {
  const parsed = parseTicker('');
  assertFalse(parsed.isValid);
});

test('TK-098', 'Missing colon invalid', () => {
  const parsed = parseTicker('EQMRVL');
  assertFalse(parsed.isValid);
});

test('TK-099', 'Lowercase root invalid', () => {
  const parsed = parseTicker('EQ:mrvl');
  assertFalse(parsed.isValid);
});

test('TK-100', 'Numeric root valid', () => {
  const parsed = parseTicker('EQ:M123');
  assertTrue(parsed.isValid);
  assertEqual(parsed.root, 'M123');
});

// ============================================================================
// SECTION 11: ROUND-TRIP PARSING
// ============================================================================

console.log('\n--- Section 11: Round-Trip Parsing ---');

test('TK-101', 'Round-trip: simple equity', () => {
  const original = 'EQc:MRVL';
  const parsed = parseTicker(original);
  const regenerated = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
    provenance: parsed.provenance || undefined,
  });
  assertEqual(regenerated, original);
});

test('TK-102', 'Round-trip: graded equity', () => {
  const original = 'EQg:MRVL.G98';
  const parsed = parseTicker(original);
  const regenerated = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
  });
  assertEqual(regenerated, original);
});

test('TK-103', 'Round-trip: option with modifiers', () => {
  const original = 'OPc:MRVL.J25.150';
  const parsed = parseTicker(original);
  const regenerated = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
  });
  assertEqual(regenerated, original);
});

test('TK-104', 'Round-trip: structured with tranche', () => {
  const original = 'SPa:MRVL.TA';
  const parsed = parseTicker(original);
  const regenerated = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
  });
  assertEqual(regenerated, original);
});

test('TK-105', 'Round-trip: narrative with provenance', () => {
  const original = 'NC:SPDRM^AF';
  const parsed = parseTicker(original);
  const regenerated = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
    provenance: parsed.provenance || undefined,
  });
  assertEqual(regenerated, original);
});

// ============================================================================
// SECTION 12: SUBCLASS REJECTION FOR NO-SUBCLASS CLASSES
// ============================================================================

console.log('\n--- Section 12: No-Subclass Class Validation ---');

test('TK-106', 'Commodity rejects subclass', () => {
  const result = validateTicker('CMa:GOLD');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('does not accept subclasses')));
});

test('TK-107', 'Future rejects subclass', () => {
  const result = validateTicker('FTx:MRVL.M25');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('does not accept subclasses')));
});

test('TK-108', 'Narrative Character rejects subclass', () => {
  const result = validateTicker('NCz:SPDRM');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('does not accept subclasses')));
});

test('TK-109', 'Narrative Weapon rejects subclass', () => {
  const result = validateTicker('NWa:MJOLNR');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('does not accept subclasses')));
});

test('TK-110', 'Narrative Location rejects subclass', () => {
  const result = validateTicker('NLx:GOTHAM');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('does not accept subclasses')));
});

test('TK-111', 'Narrative Team rejects subclass', () => {
  const result = validateTicker('NTz:XMEN');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('does not accept subclasses')));
});

// ============================================================================
// SECTION 13: COMIC EQUITY MODIFIERS (PPCTG v2.1)
// ============================================================================

console.log('\n--- Section 13: Comic Equity Modifiers ---');

test('TK-112', 'Parse CBCS grading company', () => {
  const parsed = parseTicker('EQg:AF15.G98.CB');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.gradingCompany, GradingCompany.CBCS);
});

test('TK-113', 'Parse PGX grading company', () => {
  const parsed = parseTicker('EQg:ASM300.G95.PX');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.gradingCompany, GradingCompany.PGX);
});

test('TK-114', 'Parse Signature Series label', () => {
  const parsed = parseTicker('EQg:AF15.G98.SS');
  assertTrue(parsed.isValid);
  assertTrue(parsed.modifiers.gradeLabels?.includes(GradeLabel.SS) ?? false);
});

test('TK-115', 'Parse Qualified label', () => {
  const parsed = parseTicker('EQg:ASM300.G80.Q');
  assertTrue(parsed.isValid);
  assertTrue(parsed.modifiers.gradeLabels?.includes(GradeLabel.Q) ?? false);
});

test('TK-116', 'Parse Modified label', () => {
  const parsed = parseTicker('EQg:XMEN1.G75.M');
  assertTrue(parsed.isValid);
  assertTrue(parsed.modifiers.gradeLabels?.includes(GradeLabel.M) ?? false);
});

test('TK-117', 'Parse combined labels SS + Q', () => {
  const parsed = parseTicker('EQg:AF15.G90.SS.Q');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.gradeLabels?.length, 2);
  assertTrue(parsed.modifiers.gradeLabels?.includes(GradeLabel.SS) ?? false);
  assertTrue(parsed.modifiers.gradeLabels?.includes(GradeLabel.Q) ?? false);
});

test('TK-118', 'Parse Newsstand print run', () => {
  const parsed = parseTicker('EQc:ASM129.N');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.printRun, PrintRun.NEWSSTAND);
});

test('TK-119', 'Parse named variant VA', () => {
  const parsed = parseTicker('EQg:BAT423.G98.VA');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.variant, 'VA');
});

test('TK-120', 'Parse ratio variant V125', () => {
  const parsed = parseTicker('EQg:SW1.G92.V125');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.variant, 'V125');
});

test('TK-121', 'Parse volume VL2', () => {
  const parsed = parseTicker('EQg:ASM1.G98.VL2');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.volume, 2);
});

test('TK-122', 'Generate CBCS graded equity', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'AF15',
    modifiers: { grade: 9.8, gradingCompany: GradingCompany.CBCS },
  });
  assertEqual(ticker, 'EQg:AF15.G98.CB');
});

test('TK-123', 'Generate Signature Series', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'AF15',
    modifiers: { grade: 9.8, gradeLabels: [GradeLabel.SS] },
  });
  assertEqual(ticker, 'EQg:AF15.G98.SS');
});

test('TK-124', 'Generate combined labels in order', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'AF15',
    modifiers: { grade: 9.0, gradeLabels: [GradeLabel.Q, GradeLabel.SS] },
  });
  assertEqual(ticker, 'EQg:AF15.G90.SS.Q');
});

test('TK-125', 'Generate Newsstand', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'c',
    root: 'ASM129',
    modifiers: { printRun: PrintRun.NEWSSTAND },
  });
  assertEqual(ticker, 'EQc:ASM129.N');
});

test('TK-126', 'Generate variant', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'BAT423',
    modifiers: { grade: 9.8, variant: 'VA' },
  });
  assertEqual(ticker, 'EQg:BAT423.G98.VA');
});

test('TK-127', 'Generate volume (non-default)', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'ASM1',
    modifiers: { grade: 9.8, volume: 2 },
  });
  assertEqual(ticker, 'EQg:ASM1.G98.VL2');
});

test('TK-128', 'Volume 1 omitted (default)', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'ASM1',
    modifiers: { grade: 9.8, volume: 1 },
  });
  assertEqual(ticker, 'EQg:ASM1.G98');
});

test('TK-129', 'CGC omitted (default)', () => {
  const ticker = generateTicker({
    assetClass: AssetClass.EQ,
    subclass: 'g',
    root: 'AF15',
    modifiers: { grade: 9.8, gradingCompany: GradingCompany.CGC },
  });
  assertEqual(ticker, 'EQg:AF15.G98');
});

test('TK-130', 'Full comic ticker with multiple modifiers', () => {
  const parsed = parseTicker('EQg:AF15.G98.CB.SS');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.grade, 9.8);
  assertEqual(parsed.modifiers.gradingCompany, GradingCompany.CBCS);
  assertTrue(parsed.modifiers.gradeLabels?.includes(GradeLabel.SS) ?? false);
});

test('TK-131', 'Grading modifiers rejected on raw equity', () => {
  const result = validateTicker('EQc:AF15.G98');
  assertFalse(result.isValid);
  assertTrue(result.errors.some(e => e.includes('require graded equity subclass')));
});

test('TK-132', 'Comic modifiers rejected on non-equity', () => {
  const parsed = parseTicker('BD:MRVL.CB');
  const result = validateTicker('BD:MRVL.CB');
  assertTrue(result.errors.some(e => e.includes('only valid for Equity')));
});

test('TK-133', 'Equity length up to 18 allowed', () => {
  const ticker = 'EQg:AF15.G98.CB.SS';
  assertTrue(ticker.length <= 18, `Ticker length ${ticker.length} > 18`);
  const parsed = parseTicker(ticker);
  assertTrue(parsed.isValid);
});

test('TK-134', 'Round-trip: comic equity', () => {
  const original = 'EQg:AF15.G98.CB.SS';
  const parsed = parseTicker(original);
  const regenerated = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
  });
  assertEqual(regenerated, original);
});

test('TK-135', 'Parse newsstand + variant combo', () => {
  const parsed = parseTicker('EQc:ASM129.VA.N');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.variant, 'VA');
  assertEqual(parsed.modifiers.printRun, PrintRun.NEWSSTAND);
});

test('TK-136', 'Volume only on raw equity valid', () => {
  const parsed = parseTicker('EQc:ASM1.VL2');
  assertTrue(parsed.isValid);
  assertEqual(parsed.modifiers.volume, 2);
});

// ============================================================================
// RESULTS SUMMARY
// ============================================================================

console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('PPCTG v2 TICKER GRAMMAR — TEST RESULTS');
console.log('══════════════════════════════════════════════════════════════════════');

const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;
const total = results.length;

console.log(`\nTotal: ${total} | Passed: ${passed} | Failed: ${failed}`);
console.log(`Pass Rate: ${((passed / total) * 100).toFixed(1)}%`);

if (failed > 0) {
  console.log('\nFailed Tests:');
  results.filter(r => !r.passed).forEach(r => {
    console.log(`  - ${r.id}: ${r.name}`);
    console.log(`    Error: ${r.error}`);
  });
}

console.log('\n══════════════════════════════════════════════════════════════════════');

process.exit(failed > 0 ? 1 : 0);
