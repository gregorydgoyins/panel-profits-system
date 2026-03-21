/**
 * INSTITUTIONAL LANGUAGE SERVICE
 * 
 * Translates internal engine terminology to opaque institutional language.
 * Players must never see engine-level language in the UI.
 * 
 * ALLOWED phrases convey outcome without causality.
 * FORBIDDEN phrases expose internal mechanics.
 * 
 * This service ensures low-tier users cannot infer desk, firm, or cause identity.
 */

export interface InstitutionalPhrase {
  text: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  category: 'EXECUTION' | 'LIQUIDITY' | 'ROUTING' | 'CONFIDENCE' | 'REGULATORY';
}

const EXECUTION_PHRASES: InstitutionalPhrase[] = [
  { text: 'Execution quality degraded', severity: 'WARNING', category: 'EXECUTION' },
  { text: 'Fill quality reduced', severity: 'WARNING', category: 'EXECUTION' },
  { text: 'Order execution delayed', severity: 'INFO', category: 'EXECUTION' },
  { text: 'Execution parameters adjusted', severity: 'INFO', category: 'EXECUTION' },
  { text: 'Trade routing optimized', severity: 'INFO', category: 'EXECUTION' },
  { text: 'Execution temporarily constrained', severity: 'WARNING', category: 'EXECUTION' }
];

const LIQUIDITY_PHRASES: InstitutionalPhrase[] = [
  { text: 'Liquidity unavailable', severity: 'CRITICAL', category: 'LIQUIDITY' },
  { text: 'Market depth reduced', severity: 'WARNING', category: 'LIQUIDITY' },
  { text: 'Liquidity conditions tightened', severity: 'WARNING', category: 'LIQUIDITY' },
  { text: 'Available liquidity constrained', severity: 'WARNING', category: 'LIQUIDITY' },
  { text: 'Market liquidity normalized', severity: 'INFO', category: 'LIQUIDITY' },
  { text: 'Liquidity providers adjusting', severity: 'INFO', category: 'LIQUIDITY' }
];

const ROUTING_PHRASES: InstitutionalPhrase[] = [
  { text: 'Routing constrained', severity: 'WARNING', category: 'ROUTING' },
  { text: 'Alternative routes utilized', severity: 'INFO', category: 'ROUTING' },
  { text: 'Routing pathways optimized', severity: 'INFO', category: 'ROUTING' },
  { text: 'Primary routing unavailable', severity: 'WARNING', category: 'ROUTING' },
  { text: 'Routing conditions normalized', severity: 'INFO', category: 'ROUTING' }
];

const CONFIDENCE_PHRASES: InstitutionalPhrase[] = [
  { text: 'Market confidence reduced', severity: 'WARNING', category: 'CONFIDENCE' },
  { text: 'Price confidence diminished', severity: 'WARNING', category: 'CONFIDENCE' },
  { text: 'Market conditions uncertain', severity: 'WARNING', category: 'CONFIDENCE' },
  { text: 'Conditions normalized', severity: 'INFO', category: 'CONFIDENCE' },
  { text: 'Market stability restored', severity: 'INFO', category: 'CONFIDENCE' },
  { text: 'Confidence indicators adjusting', severity: 'INFO', category: 'CONFIDENCE' }
];

const REGULATORY_PHRASES: InstitutionalPhrase[] = [
  { text: 'Regulatory conditions active', severity: 'CRITICAL', category: 'REGULATORY' },
  { text: 'Trading parameters adjusted', severity: 'WARNING', category: 'REGULATORY' },
  { text: 'Market oversight increased', severity: 'WARNING', category: 'REGULATORY' },
  { text: 'Compliance requirements updated', severity: 'INFO', category: 'REGULATORY' },
  { text: 'Regulatory review in progress', severity: 'INFO', category: 'REGULATORY' }
];

const GENERIC_DEGRADED = 'Market conditions degraded.';

type EngineEventType = 
  | 'DESK_FAILURE'
  | 'FIRM_MISALLOCATION'
  | 'LIQUIDITY_POOL_COLLAPSE'
  | 'BROKER_PANIC'
  | 'ARBITRAGE_DETECTED'
  | 'STRESS_SPIKE'
  | 'ORDER_REJECTED'
  | 'FILL_SLIPPAGE'
  | 'ROUTING_FAILURE'
  | 'REGULATORY_HALT'
  | 'TITAN_INTERVENTION'
  | 'EPOCH_SCAR'
  | 'CONFIDENCE_DROP'
  | 'DEPTH_REDUCTION';

interface TranslationContext {
  eventType: EngineEventType;
  severity: number;
  stressLevel: number;
}

export function translateEngineEvent(context: TranslationContext): InstitutionalPhrase {
  const { eventType, severity } = context;
  
  let phrases: InstitutionalPhrase[];
  
  switch (eventType) {
    case 'DESK_FAILURE':
    case 'FIRM_MISALLOCATION':
      phrases = EXECUTION_PHRASES.filter(p => p.severity === 'WARNING' || p.severity === 'CRITICAL');
      break;
    case 'LIQUIDITY_POOL_COLLAPSE':
    case 'DEPTH_REDUCTION':
      phrases = LIQUIDITY_PHRASES;
      break;
    case 'BROKER_PANIC':
    case 'STRESS_SPIKE':
      phrases = CONFIDENCE_PHRASES.filter(p => p.severity === 'WARNING');
      break;
    case 'ARBITRAGE_DETECTED':
      phrases = ROUTING_PHRASES;
      break;
    case 'ORDER_REJECTED':
    case 'FILL_SLIPPAGE':
      phrases = EXECUTION_PHRASES;
      break;
    case 'ROUTING_FAILURE':
      phrases = ROUTING_PHRASES.filter(p => p.severity === 'WARNING');
      break;
    case 'REGULATORY_HALT':
    case 'TITAN_INTERVENTION':
    case 'EPOCH_SCAR':
      phrases = REGULATORY_PHRASES;
      break;
    case 'CONFIDENCE_DROP':
      phrases = CONFIDENCE_PHRASES;
      break;
    default:
      phrases = EXECUTION_PHRASES;
  }
  
  if (severity > 0.7) {
    phrases = phrases.filter(p => p.severity === 'CRITICAL' || p.severity === 'WARNING');
  } else if (severity > 0.4) {
    phrases = phrases.filter(p => p.severity === 'WARNING' || p.severity === 'INFO');
  } else {
    phrases = phrases.filter(p => p.severity === 'INFO');
  }
  
  if (phrases.length === 0) {
    return { text: GENERIC_DEGRADED, severity: 'WARNING', category: 'EXECUTION' };
  }
  
  return phrases[Math.floor(Math.random() * phrases.length)];
}

export function getGenericDegradedMessage(): string {
  return GENERIC_DEGRADED;
}

export function translateWhyQuestion(): string {
  return GENERIC_DEGRADED;
}

export interface AutopsyExplanation {
  summary: string;
  failedAssumption: string;
  dominantPressure: 'LIQUIDITY' | 'LEVERAGE' | 'NARRATIVE' | 'REGULATION';
  hiddenContributors: string[];
  learnModuleLink: string;
}

export function generateAutopsyExplanation(
  eventType: EngineEventType,
  internalCauses: string[],
  visibilityLevel: number
): AutopsyExplanation {
  const pressureMap: Record<EngineEventType, 'LIQUIDITY' | 'LEVERAGE' | 'NARRATIVE' | 'REGULATION'> = {
    'DESK_FAILURE': 'LIQUIDITY',
    'FIRM_MISALLOCATION': 'LEVERAGE',
    'LIQUIDITY_POOL_COLLAPSE': 'LIQUIDITY',
    'BROKER_PANIC': 'NARRATIVE',
    'ARBITRAGE_DETECTED': 'LIQUIDITY',
    'STRESS_SPIKE': 'LEVERAGE',
    'ORDER_REJECTED': 'LIQUIDITY',
    'FILL_SLIPPAGE': 'LIQUIDITY',
    'ROUTING_FAILURE': 'LIQUIDITY',
    'REGULATORY_HALT': 'REGULATION',
    'TITAN_INTERVENTION': 'REGULATION',
    'EPOCH_SCAR': 'REGULATION',
    'CONFIDENCE_DROP': 'NARRATIVE',
    'DEPTH_REDUCTION': 'LIQUIDITY'
  };
  
  const summaryMap: Record<EngineEventType, string> = {
    'DESK_FAILURE': 'Trading capacity was exceeded during elevated market stress.',
    'FIRM_MISALLOCATION': 'Capital positioning did not match market conditions.',
    'LIQUIDITY_POOL_COLLAPSE': 'Available market depth was insufficient for order size.',
    'BROKER_PANIC': 'Market sentiment shifted rapidly against the position.',
    'ARBITRAGE_DETECTED': 'Price inefficiency was exploited by faster participants.',
    'STRESS_SPIKE': 'Portfolio exposure exceeded sustainable levels.',
    'ORDER_REJECTED': 'Order parameters did not meet current market requirements.',
    'FILL_SLIPPAGE': 'Execution price deviated from expected due to market movement.',
    'ROUTING_FAILURE': 'Primary execution venues were temporarily unavailable.',
    'REGULATORY_HALT': 'Trading was suspended pending regulatory review.',
    'TITAN_INTERVENTION': 'Market structure was adjusted by oversight authority.',
    'EPOCH_SCAR': 'Permanent market damage resulted from systemic event.',
    'CONFIDENCE_DROP': 'Market participants reduced activity due to uncertainty.',
    'DEPTH_REDUCTION': 'Market makers withdrew liquidity during volatility.'
  };
  
  const assumptionMap: Record<EngineEventType, string> = {
    'DESK_FAILURE': 'Assumed desk capacity would remain stable.',
    'FIRM_MISALLOCATION': 'Assumed capital allocation matched risk profile.',
    'LIQUIDITY_POOL_COLLAPSE': 'Assumed sufficient depth would remain available.',
    'BROKER_PANIC': 'Assumed market sentiment would remain stable.',
    'ARBITRAGE_DETECTED': 'Assumed price would adjust before exploitation.',
    'STRESS_SPIKE': 'Assumed portfolio could absorb volatility.',
    'ORDER_REJECTED': 'Assumed order parameters were valid.',
    'FILL_SLIPPAGE': 'Assumed price would hold during execution.',
    'ROUTING_FAILURE': 'Assumed primary routes would remain available.',
    'REGULATORY_HALT': 'Assumed no regulatory intervention was imminent.',
    'TITAN_INTERVENTION': 'Assumed market structure would remain unchanged.',
    'EPOCH_SCAR': 'Assumed systemic resilience would prevent permanent damage.',
    'CONFIDENCE_DROP': 'Assumed market confidence would hold.',
    'DEPTH_REDUCTION': 'Assumed liquidity providers would remain active.'
  };
  
  let visibleContributors: string[] = [];
  if (visibilityLevel >= 3) {
    visibleContributors = internalCauses.slice(0, 1);
  }
  if (visibilityLevel >= 4) {
    visibleContributors = internalCauses.slice(0, 2);
  }
  if (visibilityLevel >= 5) {
    visibleContributors = internalCauses.slice(0, 3);
  }
  if (visibilityLevel >= 6) {
    visibleContributors = internalCauses;
  }
  
  return {
    summary: summaryMap[eventType] ?? 'Market conditions resulted in adverse outcome.',
    failedAssumption: assumptionMap[eventType] ?? 'Underlying assumptions did not hold.',
    dominantPressure: pressureMap[eventType] ?? 'LIQUIDITY',
    hiddenContributors: visibleContributors,
    learnModuleLink: `/learn/${eventType.toLowerCase().replace(/_/g, '-')}`
  };
}

export function sanitizeForDisplay(
  rawValue: string | number,
  dataType: 'DESK_ID' | 'FIRM_ID' | 'STRESS_VALUE' | 'BROKER_ID' | 'ARBITRAGE_EDGE',
  canSee: boolean
): string {
  if (canSee) {
    return String(rawValue);
  }
  
  switch (dataType) {
    case 'DESK_ID':
      return '[Desk Redacted]';
    case 'FIRM_ID':
      return '[Firm Redacted]';
    case 'STRESS_VALUE':
      return '[Elevated]';
    case 'BROKER_ID':
      return '[Counterparty Redacted]';
    case 'ARBITRAGE_EDGE':
      return '[Opportunity Detected]';
    default:
      return '[Redacted]';
  }
}

export function formatStressLevel(
  stressValue: number,
  canSeeNumeric: boolean
): string {
  if (canSeeNumeric) {
    return `${(stressValue * 100).toFixed(1)}%`;
  }
  
  if (stressValue < 0.25) {
    return 'Normal';
  } else if (stressValue < 0.50) {
    return 'Elevated';
  } else if (stressValue < 0.75) {
    return 'High';
  } else {
    return 'Critical';
  }
}

export const FORBIDDEN_TERMS = [
  'desk failed',
  'firm misallocated',
  'liquidity pool collapsed',
  'stress value',
  'panic level',
  'arbitrage edge',
  'titan eligibility',
  'scar probability'
];

export function containsForbiddenTerms(text: string): boolean {
  const lowerText = text.toLowerCase();
  return FORBIDDEN_TERMS.some(term => lowerText.includes(term));
}

export function sanitizeMessage(text: string): string {
  if (containsForbiddenTerms(text)) {
    return GENERIC_DEGRADED;
  }
  return text;
}
