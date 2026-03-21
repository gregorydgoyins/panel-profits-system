/**
 * PPCTG v2 - Panel Profits Canonical Ticker Grammar Service
 * 
 * FROZEN SPECIFICATION - DO NOT MODIFY WITHOUT GOVERNANCE APPROVAL
 * 
 * Grammar: [CLASS][sub]:[ROOT][.MOD]*[^PROV]
 * 
 * - CLASS: 2-char asset class (EQ, BD, OP, FT, SW, SP, CM, FD, NC, NW, NL, NT, WR)
 * - sub: 1-2 char subclass (optional)
 * - ROOT: 2-6 char identifier
 * - MOD: dot-separated modifiers (expiry, strike, tranche, grade, series)
 * - PROV: 2-char paper provenance hash (optional, narrative assets only)
 * - Derivative chains use > operator
 */

// ============================================================================
// ASSET CLASS DEFINITIONS
// ============================================================================

export enum AssetClass {
  EQ = 'EQ',  // Equity
  BD = 'BD',  // Bond
  OP = 'OP',  // Option
  FT = 'FT',  // Future
  SW = 'SW',  // Swap
  SP = 'SP',  // Structured Product
  CM = 'CM',  // Commodity
  FD = 'FD',  // Fund
  NC = 'NC',  // Narrative Character
  NW = 'NW',  // Narrative Weapon
  NL = 'NL',  // Narrative Location
  NT = 'NT',  // Narrative Team
  WR = 'WR',  // Wrapper
}

export const ASSET_CLASS_NAMES: Record<AssetClass, string> = {
  [AssetClass.EQ]: 'Equity',
  [AssetClass.BD]: 'Bond',
  [AssetClass.OP]: 'Option',
  [AssetClass.FT]: 'Future',
  [AssetClass.SW]: 'Swap',
  [AssetClass.SP]: 'Structured Product',
  [AssetClass.CM]: 'Commodity',
  [AssetClass.FD]: 'Fund',
  [AssetClass.NC]: 'Narrative Character',
  [AssetClass.NW]: 'Narrative Weapon',
  [AssetClass.NL]: 'Narrative Location',
  [AssetClass.NT]: 'Narrative Team',
  [AssetClass.WR]: 'Wrapper',
};

// ============================================================================
// SUBCLASS DEFINITIONS (1-2 chars)
// ============================================================================

export const EQUITY_SUBCLASS = {
  c: 'common',
  p: 'preferred',
  g: 'graded',
  gs: 'graded-special',
} as const;

export const BOND_SUBCLASS = {
  t: 'treasury',
  c: 'corporate',
  m: 'municipal',
  v: 'convertible',
} as const;

export const OPTION_SUBCLASS = {
  c: 'call',
  p: 'put',
} as const;

export const SWAP_SUBCLASS = {
  c: 'cds',      // Credit Default Swap
  i: 'irs',      // Interest Rate Swap
  t: 'trs',      // Total Return Swap
} as const;

export const STRUCTURED_SUBCLASS = {
  a: 'abs',      // Asset-Backed Securities
  m: 'mbs',      // Mortgage-Backed Securities
  d: 'cdo',      // Collateralized Debt Obligation
  l: 'clo',      // Collateralized Loan Obligation
  al: 'abs-linked',
} as const;

export const FUND_SUBCLASS = {
  e: 'etf',      // Exchange-Traded Fund
  m: 'mutual',   // Mutual Fund
  i: 'index',    // Index Fund
} as const;

export const WRAPPER_SUBCLASS = {
  e: 'etn',      // Exchange-Traded Note
  a: 'adr',      // American Depositary Receipt
  g: 'gdr',      // Global Depositary Receipt
  s: 'spv',      // Special Purpose Vehicle
  sp: 'spv-pooled',
} as const;

export type EquitySubclass = keyof typeof EQUITY_SUBCLASS;
export type BondSubclass = keyof typeof BOND_SUBCLASS;
export type OptionSubclass = keyof typeof OPTION_SUBCLASS;
export type SwapSubclass = keyof typeof SWAP_SUBCLASS;
export type StructuredSubclass = keyof typeof STRUCTURED_SUBCLASS;
export type FundSubclass = keyof typeof FUND_SUBCLASS;
export type WrapperSubclass = keyof typeof WRAPPER_SUBCLASS;

export type Subclass = EquitySubclass | BondSubclass | OptionSubclass | 
  SwapSubclass | StructuredSubclass | FundSubclass | WrapperSubclass | null;

// ============================================================================
// MODIFIER TYPES
// ============================================================================

export const MONTH_CODES: Record<number, string> = {
  1: 'F', 2: 'G', 3: 'H', 4: 'J', 5: 'K', 6: 'M',
  7: 'N', 8: 'Q', 9: 'U', 10: 'V', 11: 'X', 12: 'Z',
};

export const MONTH_CODE_REVERSE: Record<string, number> = {
  F: 1, G: 2, H: 3, J: 4, K: 5, M: 6,
  N: 7, Q: 8, U: 9, V: 10, X: 11, Z: 12,
};

export const TRANCHE_CODES = {
  A: 'senior',
  B: 'mezzanine',
  C: 'junior',
  M: 'mezzanine-alt',
  E: 'equity',
} as const;

export type TrancheCode = keyof typeof TRANCHE_CODES;

// ============================================================================
// COMIC EQUITY MODIFIERS (PPCTG v2.1 Extension)
// ============================================================================

export enum GradingCompany {
  CGC = 'CGC',   // Default - omitted from ticker
  CBCS = 'CB',   // .CB
  PGX = 'PX',    // .PX
}

export enum GradeLabel {
  SS = 'SS',     // Signature Series
  Q = 'Q',       // Qualified
  M = 'M',       // Modified/Restored
}

export enum PrintRun {
  DIRECT = 'DE',     // Default - omitted from ticker
  NEWSSTAND = 'N',   // .N
}

export const GRADING_COMPANY_CODES: Record<string, GradingCompany> = {
  'CB': GradingCompany.CBCS,
  'PX': GradingCompany.PGX,
};

export const GRADE_LABEL_CODES: Record<string, GradeLabel> = {
  'SS': GradeLabel.SS,
  'Q': GradeLabel.Q,
  'M': GradeLabel.M,
};

export const VARIANT_REGISTRY = new Set(['VA', 'VB', 'VC', 'VD', 'VE', 'VF', 'VG', 'VH', 'VI', 'VJ']);

export interface TickerModifiers {
  grade?: number;                   // G98 = 9.8 grade
  expiry?: string;                  // J25 = January 2025
  strike?: number;                  // 150 = $150 strike
  tranche?: TrancheCode;            // TA, TB, TC, TM, TE
  series?: number;                  // S1, S2, S3
  gradingCompany?: GradingCompany;  // CB, PX (CGC is default/omitted)
  gradeLabels?: GradeLabel[];       // SS, Q, M (can combine)
  printRun?: PrintRun;              // N (Direct is default/omitted)
  variant?: string;                 // VA, VB, V125 (ratio), VX1 (custom)
  volume?: number;                  // VL2, VL3 (Vol 1 is default/omitted)
}

// ============================================================================
// PARSED TICKER STRUCTURE
// ============================================================================

export interface ParsedTicker {
  raw: string;
  assetClass: AssetClass;
  subclass: string | null;
  root: string;
  modifiers: TickerModifiers;
  provenance: string | null;   // 2-char paper hash (^AF, ^TH)
  chainedFrom: ParsedTicker | null;  // For derivatives of derivatives
  isValid: boolean;
  validationErrors: string[];
}

export interface TickerComponents {
  assetClass: AssetClass;
  subclass?: string;
  root: string;
  modifiers?: TickerModifiers;
  provenance?: string;
  chainedFrom?: TickerComponents;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MIN_TICKER_LENGTH = 5;   // EQ:AB
const MAX_TICKER_LENGTH = 14;  // Edge cases allowed up to 16
const MAX_EDGE_CASE_LENGTH = 16;
const MAX_EQUITY_LENGTH = 18;  // Equity with comic modifiers can extend to 18
const MIN_ROOT_LENGTH = 2;
const MAX_ROOT_LENGTH = 6;

const NARRATIVE_CLASSES = new Set([AssetClass.NC, AssetClass.NW, AssetClass.NL, AssetClass.NT]);

// ============================================================================
// TICKER PARSER
// ============================================================================

const TICKER_REGEX = /^([A-Z]{2})([a-z]{1,2})?:([A-Z0-9]{2,6})((?:\.[A-Z0-9]+)*)(\^[A-Z]{2})?$/;
const CHAIN_SEPARATOR = '>';

export function parseTicker(ticker: string): ParsedTicker {
  const errors: string[] = [];
  
  // Check for derivative chain
  if (ticker.includes(CHAIN_SEPARATOR)) {
    const parts = ticker.split(CHAIN_SEPARATOR);
    if (parts.length !== 2) {
      return createInvalidTicker(ticker, ['Invalid derivative chain: only one > allowed']);
    }
    
    const outerParsed = parseTicker(parts[0]);
    const innerParsed = parseTicker(parts[1]);
    
    if (!outerParsed.isValid) {
      return createInvalidTicker(ticker, [`Outer ticker invalid: ${outerParsed.validationErrors.join(', ')}`]);
    }
    if (!innerParsed.isValid) {
      return createInvalidTicker(ticker, [`Inner ticker invalid: ${innerParsed.validationErrors.join(', ')}`]);
    }
    
    return {
      ...outerParsed,
      raw: ticker,
      chainedFrom: innerParsed,
    };
  }
  
  // Parse single ticker
  const match = ticker.match(TICKER_REGEX);
  if (!match) {
    return createInvalidTicker(ticker, ['Ticker does not match grammar: [CLASS][sub]:[ROOT][.MOD]*[^PROV]']);
  }
  
  const [, classCode, subclass, root, modifiersStr, provenanceStr] = match;
  
  // Validate asset class
  if (!Object.values(AssetClass).includes(classCode as AssetClass)) {
    errors.push(`Unknown asset class: ${classCode}`);
  }
  const assetClass = classCode as AssetClass;
  
  // Validate root length
  if (root.length < MIN_ROOT_LENGTH || root.length > MAX_ROOT_LENGTH) {
    errors.push(`Root must be ${MIN_ROOT_LENGTH}-${MAX_ROOT_LENGTH} chars: ${root}`);
  }
  
  // Validate provenance on non-narrative assets
  const provenance = provenanceStr ? provenanceStr.slice(1) : null;
  if (provenance && !NARRATIVE_CLASSES.has(assetClass)) {
    errors.push(`Provenance hash only allowed on narrative assets (NC, NW, NL, NT)`);
  }
  
  // Parse modifiers
  const modifiers = parseModifiers(modifiersStr || '');
  
  // Validate total length (equity allows up to 18 with comic modifiers)
  const maxLength = assetClass === AssetClass.EQ ? MAX_EQUITY_LENGTH : MAX_EDGE_CASE_LENGTH;
  if (ticker.length > maxLength) {
    errors.push(`Ticker exceeds maximum length of ${maxLength}: ${ticker.length} chars`);
  } else if (ticker.length > MAX_TICKER_LENGTH) {
    // Warning but not error for edge cases
  }
  
  return {
    raw: ticker,
    assetClass,
    subclass: subclass || null,
    root,
    modifiers,
    provenance,
    chainedFrom: null,
    isValid: errors.length === 0,
    validationErrors: errors,
  };
}

function parseModifiers(modifiersStr: string): TickerModifiers {
  const modifiers: TickerModifiers = {};
  
  if (!modifiersStr) return modifiers;
  
  const parts = modifiersStr.split('.').filter(p => p);
  
  for (const part of parts) {
    // Grade: G98 = 9.8
    if (/^G\d{2}$/.test(part)) {
      modifiers.grade = parseInt(part.slice(1)) / 10;
      continue;
    }
    
    // Expiry: J25 = January 2025
    if (/^[FGHJKMNQUVXZ]\d{2}$/.test(part)) {
      modifiers.expiry = part;
      continue;
    }
    
    // Tranche: TA, TB, TC, TM, TE
    if (/^T[ABCME]$/.test(part)) {
      modifiers.tranche = part[1] as TrancheCode;
      continue;
    }
    
    // Series: S1, S2
    if (/^S\d+$/.test(part)) {
      modifiers.series = parseInt(part.slice(1));
      continue;
    }
    
    // Strike: numeric value (3+ digits to avoid conflict with other codes)
    if (/^\d{3,}$/.test(part)) {
      modifiers.strike = parseInt(part);
      continue;
    }
    
    // Grading Company: CB (CBCS), PX (PGX) - CGC is default/omitted
    if (part in GRADING_COMPANY_CODES) {
      modifiers.gradingCompany = GRADING_COMPANY_CODES[part];
      continue;
    }
    
    // Grade Labels: SS, Q, M (can have multiple)
    if (part in GRADE_LABEL_CODES) {
      if (!modifiers.gradeLabels) modifiers.gradeLabels = [];
      modifiers.gradeLabels.push(GRADE_LABEL_CODES[part]);
      continue;
    }
    
    // Print Run: N (Newsstand) - Direct is default/omitted
    if (part === 'N') {
      modifiers.printRun = PrintRun.NEWSSTAND;
      continue;
    }
    
    // Variant: VA, VB, V125 (ratio), VX## (custom)
    if (/^V[A-Z]$/.test(part) || /^V\d+$/.test(part) || /^VX\d+$/.test(part)) {
      modifiers.variant = part;
      continue;
    }
    
    // Volume: VL2, VL3 - Vol 1 is default/omitted
    if (/^VL\d+$/.test(part)) {
      modifiers.volume = parseInt(part.slice(2));
      continue;
    }
    
    // 2-digit strike (for low strikes like $50)
    if (/^\d{2}$/.test(part)) {
      modifiers.strike = parseInt(part);
      continue;
    }
  }
  
  return modifiers;
}

function createInvalidTicker(raw: string, errors: string[]): ParsedTicker {
  return {
    raw,
    assetClass: AssetClass.EQ,
    subclass: null,
    root: '',
    modifiers: {},
    provenance: null,
    chainedFrom: null,
    isValid: false,
    validationErrors: errors,
  };
}

// ============================================================================
// TICKER GENERATOR
// ============================================================================

export function generateTicker(components: TickerComponents): string {
  let ticker: string = components.assetClass;
  
  if (components.subclass) {
    ticker += components.subclass;
  }
  
  ticker += ':' + components.root;
  
  // Add modifiers in canonical order
  if (components.modifiers) {
    const { 
      grade, expiry, strike, tranche, series,
      gradingCompany, gradeLabels, printRun, variant, volume 
    } = components.modifiers;
    
    // Grade first
    if (grade !== undefined) {
      ticker += `.G${Math.round(grade * 10)}`;
    }
    
    // Grading company (only emit non-default: CB, PX)
    if (gradingCompany && gradingCompany !== GradingCompany.CGC) {
      ticker += `.${gradingCompany}`;
    }
    
    // Grade labels in order: SS, Q, M
    if (gradeLabels && gradeLabels.length > 0) {
      const labelOrder = [GradeLabel.SS, GradeLabel.Q, GradeLabel.M];
      const sortedLabels = gradeLabels.sort((a, b) => labelOrder.indexOf(a) - labelOrder.indexOf(b));
      for (const label of sortedLabels) {
        ticker += `.${label}`;
      }
    }
    
    // Variant
    if (variant) {
      ticker += `.${variant}`;
    }
    
    // Print run (only emit N for newsstand)
    if (printRun === PrintRun.NEWSSTAND) {
      ticker += '.N';
    }
    
    // Volume (only emit VL# for non-1)
    if (volume !== undefined && volume !== 1) {
      ticker += `.VL${volume}`;
    }
    
    // Expiry
    if (expiry) {
      ticker += `.${expiry}`;
    }
    
    // Strike
    if (strike !== undefined) {
      ticker += `.${strike}`;
    }
    
    // Tranche
    if (tranche) {
      ticker += `.T${tranche}`;
    }
    
    // Series
    if (series !== undefined) {
      ticker += `.S${series}`;
    }
  }
  
  // Add provenance for narrative assets
  if (components.provenance && NARRATIVE_CLASSES.has(components.assetClass)) {
    ticker += `^${components.provenance.toUpperCase().slice(0, 2)}`;
  }
  
  // Handle derivative chain
  if (components.chainedFrom) {
    ticker = ticker + CHAIN_SEPARATOR + generateTicker(components.chainedFrom);
  }
  
  return ticker;
}

// ============================================================================
// TICKER VALIDATOR
// ============================================================================

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  normalizedTicker: string;
}

export function validateTicker(ticker: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Parse first
  const parsed = parseTicker(ticker);
  
  if (!parsed.isValid) {
    return {
      isValid: false,
      errors: parsed.validationErrors,
      warnings: [],
      normalizedTicker: ticker,
    };
  }
  
  // Length warnings
  if (ticker.length > MAX_TICKER_LENGTH && ticker.length <= MAX_EDGE_CASE_LENGTH) {
    warnings.push(`Ticker exceeds recommended length of ${MAX_TICKER_LENGTH} chars (edge case allowed)`);
  }
  
  // Subclass validation
  const subclassErrors = validateSubclass(parsed.assetClass, parsed.subclass);
  errors.push(...subclassErrors);
  
  // Modifier validation based on asset class
  const modifierErrors = validateModifiersForClass(parsed.assetClass, parsed.modifiers, parsed.subclass);
  errors.push(...modifierErrors);
  
  // Regenerate normalized ticker
  const components: TickerComponents = {
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
    provenance: parsed.provenance || undefined,
  };
  
  if (parsed.chainedFrom) {
    components.chainedFrom = {
      assetClass: parsed.chainedFrom.assetClass,
      subclass: parsed.chainedFrom.subclass || undefined,
      root: parsed.chainedFrom.root,
      modifiers: parsed.chainedFrom.modifiers,
      provenance: parsed.chainedFrom.provenance || undefined,
    };
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    normalizedTicker: generateTicker(components),
  };
}

function validateSubclass(assetClass: AssetClass, subclass: string | null): string[] {
  const errors: string[] = [];
  
  const validSubclasses: Record<AssetClass, Record<string, string> | null> = {
    [AssetClass.EQ]: EQUITY_SUBCLASS as Record<string, string>,
    [AssetClass.BD]: BOND_SUBCLASS as Record<string, string>,
    [AssetClass.OP]: OPTION_SUBCLASS as Record<string, string>,
    [AssetClass.FT]: null,
    [AssetClass.SW]: SWAP_SUBCLASS as Record<string, string>,
    [AssetClass.SP]: STRUCTURED_SUBCLASS as Record<string, string>,
    [AssetClass.CM]: null,
    [AssetClass.FD]: FUND_SUBCLASS as Record<string, string>,
    [AssetClass.NC]: null,
    [AssetClass.NW]: null,
    [AssetClass.NL]: null,
    [AssetClass.NT]: null,
    [AssetClass.WR]: WRAPPER_SUBCLASS as Record<string, string>,
  };
  
  const allowed = validSubclasses[assetClass];
  
  if (allowed === null && subclass) {
    errors.push(`Asset class ${assetClass} does not accept subclasses, got '${subclass}'`);
  } else if (allowed && subclass && !(subclass in allowed)) {
    errors.push(`Invalid subclass '${subclass}' for ${assetClass}. Valid: ${Object.keys(allowed).join(', ')}`);
  }
  
  return errors;
}

function validateModifiersForClass(assetClass: AssetClass, modifiers: TickerModifiers, subclass?: string | null): string[] {
  const errors: string[] = [];
  
  // Grade only valid for graded equity
  if (modifiers.grade !== undefined && assetClass !== AssetClass.EQ) {
    errors.push('Grade modifier only valid for Equity (EQ) assets');
  }
  
  // Strike only valid for options
  if (modifiers.strike !== undefined && assetClass !== AssetClass.OP) {
    errors.push('Strike modifier only valid for Options (OP) assets');
  }
  
  // Tranche only valid for structured products
  if (modifiers.tranche !== undefined && assetClass !== AssetClass.SP) {
    errors.push('Tranche modifier only valid for Structured Products (SP) assets');
  }
  
  // Options must have expiry
  if (assetClass === AssetClass.OP && !modifiers.expiry) {
    errors.push('Options require expiry modifier');
  }
  
  // Futures must have expiry
  if (assetClass === AssetClass.FT && !modifiers.expiry) {
    errors.push('Futures require expiry modifier');
  }
  
  // Comic-specific modifiers only valid for Equity
  const comicModifiers = [modifiers.gradingCompany, modifiers.gradeLabels, modifiers.printRun, modifiers.variant, modifiers.volume];
  const hasComicModifiers = comicModifiers.some(m => m !== undefined && (Array.isArray(m) ? m.length > 0 : true));
  
  if (hasComicModifiers && assetClass !== AssetClass.EQ) {
    errors.push('Grading company, labels, print run, variant, and volume modifiers only valid for Equity (EQ) assets');
  }
  
  // Grading-specific modifiers (gradingCompany, gradeLabels) require graded equity (g or gs subclass)
  const isGradedEquity = assetClass === AssetClass.EQ && (subclass === 'g' || subclass === 'gs');
  const hasGradingModifiers = modifiers.gradingCompany !== undefined || 
    (modifiers.gradeLabels && modifiers.gradeLabels.length > 0) ||
    modifiers.grade !== undefined;
    
  if (hasGradingModifiers && assetClass === AssetClass.EQ && !isGradedEquity) {
    errors.push('Grade, grading company, and grade labels require graded equity subclass (EQg or EQgs)');
  }
  
  return errors;
}

// ============================================================================
// COLLISION DETECTION
// ============================================================================

const tickerRegistry = new Map<string, ParsedTicker>();

export function registerTicker(ticker: string): { success: boolean; error?: string } {
  const parsed = parseTicker(ticker);
  
  if (!parsed.isValid) {
    return { success: false, error: parsed.validationErrors.join(', ') };
  }
  
  const normalized = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
    provenance: parsed.provenance || undefined,
  });
  
  if (tickerRegistry.has(normalized)) {
    return { success: false, error: `Ticker collision: ${normalized} already registered` };
  }
  
  tickerRegistry.set(normalized, parsed);
  return { success: true };
}

export function isTickerRegistered(ticker: string): boolean {
  const parsed = parseTicker(ticker);
  if (!parsed.isValid) return false;
  
  const normalized = generateTicker({
    assetClass: parsed.assetClass,
    subclass: parsed.subclass || undefined,
    root: parsed.root,
    modifiers: parsed.modifiers,
    provenance: parsed.provenance || undefined,
  });
  
  return tickerRegistry.has(normalized);
}

export function clearTickerRegistry(): void {
  tickerRegistry.clear();
}

export function getRegisteredTickerCount(): number {
  return tickerRegistry.size;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

export function formatExpiry(month: number, year: number): string {
  const monthCode = MONTH_CODES[month];
  if (!monthCode) throw new Error(`Invalid month: ${month}`);
  return `${monthCode}${String(year).slice(-2)}`;
}

export function parseExpiry(expiry: string): { month: number; year: number } | null {
  if (!/^[FGHJKMNQUVXZ]\d{2}$/.test(expiry)) return null;
  
  const monthCode = expiry[0];
  const yearSuffix = parseInt(expiry.slice(1));
  
  const month = MONTH_CODE_REVERSE[monthCode];
  const year = 2000 + yearSuffix;
  
  return { month, year };
}

export function isNarrativeAsset(assetClass: AssetClass): boolean {
  return NARRATIVE_CLASSES.has(assetClass);
}

export function getAssetClassName(assetClass: AssetClass): string {
  return ASSET_CLASS_NAMES[assetClass];
}

export function extractRootFromTicker(ticker: string): string | null {
  const parsed = parseTicker(ticker);
  return parsed.isValid ? parsed.root : null;
}

// ============================================================================
// DERIVATIVE CHAIN HELPERS
// ============================================================================

export function getDerivativeDepth(ticker: string): number {
  const parts = ticker.split(CHAIN_SEPARATOR);
  return parts.length;
}

export function getUnderlyingTicker(ticker: string): string | null {
  const parts = ticker.split(CHAIN_SEPARATOR);
  if (parts.length < 2) return null;
  return parts.slice(1).join(CHAIN_SEPARATOR);
}

export function createDerivativeChain(outer: TickerComponents, inner: string): string {
  const outerTicker = generateTicker(outer);
  return `${outerTicker}${CHAIN_SEPARATOR}${inner}`;
}

// ============================================================================
// EXPORTS
// ============================================================================

export const TickerGrammarService = {
  // Core functions
  parse: parseTicker,
  generate: generateTicker,
  validate: validateTicker,
  
  // Registry
  register: registerTicker,
  isRegistered: isTickerRegistered,
  clearRegistry: clearTickerRegistry,
  getRegistryCount: getRegisteredTickerCount,
  
  // Utilities
  formatExpiry,
  parseExpiry,
  isNarrativeAsset,
  getAssetClassName,
  extractRoot: extractRootFromTicker,
  
  // Derivative chain
  getDerivativeDepth,
  getUnderlying: getUnderlyingTicker,
  createChain: createDerivativeChain,
  
  // Constants
  AssetClass,
  MONTH_CODES,
  TRANCHE_CODES,
};

export default TickerGrammarService;
