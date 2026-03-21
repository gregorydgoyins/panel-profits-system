/**
 * PUBLISHER GOVERNANCE GUARDRAILS
 * 
 * CRITICAL: This module enforces strict isolation of governance data.
 * 
 * Publisher tier decisions are GOVERNANCE ONLY and may NOT be:
 * - Imported by pricing services
 * - Imported by ticker services
 * - Imported by market simulation
 * - Used for automated tier assignment
 * - Exposed publicly or used in rankings
 * 
 * VALID TIERS (CAPS ONLY):
 * - major (×10)
 * - upper_indie (×6)
 * - mid (×4)
 * - micro (×3)
 * 
 * Any future tier changes are POLICY decisions, not implementation tasks.
 */

export const GOVERNANCE_GUARDRAILS = {
  ISOLATION_MARKER: 'GOVERNANCE_ONLY',
  VALID_TIERS: ['major', 'upper_indie', 'mid', 'micro'] as const,
  TIER_CAPS: {
    major: 10,
    upper_indie: 6,
    mid: 4,
    micro: 3,
  } as const,
  DECISION_STATES: ['draft', 'locked'] as const,
} as const;

export type ValidTier = typeof GOVERNANCE_GUARDRAILS.VALID_TIERS[number];
export type DecisionState = typeof GOVERNANCE_GUARDRAILS.DECISION_STATES[number];

export class GovernanceAccessViolation extends Error {
  constructor(
    public readonly source: string,
    public readonly attemptedAction: string,
  ) {
    super(
      `GOVERNANCE VIOLATION: ${source} attempted to ${attemptedAction}. ` +
      `Publisher tier decisions are GOVERNANCE ONLY and cannot be accessed by pricing, ticker, or market systems.`
    );
    this.name = 'GovernanceAccessViolation';
  }
}

export function assertGovernanceIsolation(callerService: string): void {
  const blockedServices = [
    'pricingService',
    'pricingCalculationService',
    'canonicalPricingService',
    'tickerService',
    'marketService',
    'tradeExecutionService',
    'anchorDerivation',
    'unifiedPricingEngine',
    'comicPricingService',
    'marketMaker',
    'orderBook',
  ];
  
  const isBlocked = blockedServices.some(
    blocked => callerService.toLowerCase().includes(blocked.toLowerCase())
  );
  
  if (isBlocked) {
    throw new GovernanceAccessViolation(
      callerService,
      'import publisher tier decisions'
    );
  }
}

export function validateTier(tier: string): tier is ValidTier {
  return GOVERNANCE_GUARDRAILS.VALID_TIERS.includes(tier as ValidTier);
}

export function getCapMultiplier(tier: ValidTier): number {
  return GOVERNANCE_GUARDRAILS.TIER_CAPS[tier];
}

export function assertDraftDecision(status: string, action: string): void {
  if (status === 'locked') {
    throw new Error(
      `IMMUTABLE: Cannot ${action} a locked decision. Locked decisions are permanent.`
    );
  }
}

export const GOVERNANCE_AUDIT_MESSAGES = {
  DECISION_CREATED: 'Tier decision created as DRAFT. No pricing propagation.',
  DECISION_UPDATED: 'Draft decision updated. Change logged. No pricing propagation.',
  DECISION_LOCKED: 'Decision LOCKED. Now immutable. Evidence snapshot pinned.',
  LOCK_REJECTED: 'Cannot modify or delete locked decision.',
  ACCESS_DENIED: 'Governance data is isolated from pricing/market systems.',
} as const;

export function logGovernanceAction(
  action: keyof typeof GOVERNANCE_AUDIT_MESSAGES,
  details: Record<string, unknown>,
): void {
  console.log(`[GOVERNANCE] ${GOVERNANCE_AUDIT_MESSAGES[action]}`, {
    timestamp: new Date().toISOString(),
    marker: GOVERNANCE_GUARDRAILS.ISOLATION_MARKER,
    ...details,
  });
}
