/**
 * Bond Issuance Governance Service
 * 
 * PURPOSE: Prevent bond abuse at the source
 * 
 * Phase 1 answers: "Can this issue issue a bond?"
 * Phase 2 answers: "Should it still be allowed to?"
 * 
 * This layer enforces:
 * - Cumulative issuance tracking across tranches
 * - Cooldown periods between issuances
 * - Issuer-level eligibility revocation
 * - Re-evaluation after WAV shocks
 * 
 * LOCKED: No pricing logic here. This is pure governance.
 */

export interface IssuerState {
  issuerId: string;
  issuerName: string;
  totalIssuedPrincipal: number;
  tranches: TrancheRecord[];
  wavShockCount: number;
  lastIssuanceDate: Date | null;
  eligibilityStatus: 'eligible' | 'cooldown' | 'revoked' | 'suspended';
  revocationReason?: string;
  suspensionEndDate?: Date;
}

export interface TrancheRecord {
  trancheId: string;
  principal: number;
  issuanceDate: Date;
  maturityDate: Date;
  couponRate: number;
  status: 'active' | 'matured' | 'defaulted';
}

export interface IssuanceRequest {
  issuerId: string;
  requestedPrincipal: number;
  wavConditioned: number;
  currentDate: Date;
}

export interface IssuanceDecision {
  approved: boolean;
  reason: string;
  remainingCapacity: number;
  cooldownEnds?: Date;
  nextReviewDate?: Date;
}

export interface WAVShockEvent {
  issuerId: string;
  previousWav: number;
  newWav: number;
  shockMagnitude: number;
  eventDate: Date;
}

export const ISSUANCE_GOVERNANCE = {
  MAX_CUMULATIVE_ISSUANCE_RATIO: 0.40,
  COOLDOWN_DAYS: 7,
  WAV_SHOCK_THRESHOLD: 0.20,
  REVOCATION_SHOCK_COUNT: 3,
  SUSPENSION_DAYS: 30,
  MIN_TRANCHE_PRINCIPAL: 10,
  MAX_TRANCHES_PER_ISSUER: 5,
} as const;

export function getIssuanceCapacity(
  issuerState: IssuerState,
  wavConditioned: number
): number {
  const maxAllowed = wavConditioned * ISSUANCE_GOVERNANCE.MAX_CUMULATIVE_ISSUANCE_RATIO;
  const activePrincipal = issuerState.tranches
    .filter(t => t.status === 'active')
    .reduce((sum, t) => sum + t.principal, 0);
  
  return Math.max(0, maxAllowed - activePrincipal);
}

export function checkIssuanceEligibility(
  issuerState: IssuerState,
  request: IssuanceRequest
): IssuanceDecision {
  const { issuerId, requestedPrincipal, wavConditioned, currentDate } = request;
  
  if (issuerState.eligibilityStatus === 'revoked') {
    return {
      approved: false,
      reason: `Issuer eligibility revoked: ${issuerState.revocationReason || 'Multiple WAV shocks'}`,
      remainingCapacity: 0
    };
  }
  
  if (issuerState.eligibilityStatus === 'suspended') {
    const suspensionEnd = issuerState.suspensionEndDate!;
    if (currentDate < suspensionEnd) {
      return {
        approved: false,
        reason: `Issuer suspended until ${suspensionEnd.toISOString().split('T')[0]}`,
        remainingCapacity: 0,
        cooldownEnds: suspensionEnd
      };
    }
  }
  
  if (issuerState.lastIssuanceDate) {
    const cooldownEnd = new Date(issuerState.lastIssuanceDate);
    cooldownEnd.setDate(cooldownEnd.getDate() + ISSUANCE_GOVERNANCE.COOLDOWN_DAYS);
    
    if (currentDate < cooldownEnd) {
      return {
        approved: false,
        reason: `Cooldown period active. Next issuance allowed after ${cooldownEnd.toISOString().split('T')[0]}`,
        remainingCapacity: getIssuanceCapacity(issuerState, wavConditioned),
        cooldownEnds: cooldownEnd
      };
    }
  }
  
  const activeTranches = issuerState.tranches.filter(t => t.status === 'active');
  if (activeTranches.length >= ISSUANCE_GOVERNANCE.MAX_TRANCHES_PER_ISSUER) {
    return {
      approved: false,
      reason: `Maximum tranches (${ISSUANCE_GOVERNANCE.MAX_TRANCHES_PER_ISSUER}) already active`,
      remainingCapacity: 0
    };
  }
  
  const remainingCapacity = getIssuanceCapacity(issuerState, wavConditioned);
  
  if (requestedPrincipal > remainingCapacity) {
    return {
      approved: false,
      reason: `Requested principal ($${requestedPrincipal}) exceeds remaining capacity ($${remainingCapacity.toFixed(2)})`,
      remainingCapacity
    };
  }
  
  if (requestedPrincipal < ISSUANCE_GOVERNANCE.MIN_TRANCHE_PRINCIPAL) {
    return {
      approved: false,
      reason: `Minimum tranche principal is $${ISSUANCE_GOVERNANCE.MIN_TRANCHE_PRINCIPAL}`,
      remainingCapacity
    };
  }
  
  return {
    approved: true,
    reason: 'Issuance approved',
    remainingCapacity: remainingCapacity - requestedPrincipal,
    nextReviewDate: calculateNextReviewDate(currentDate)
  };
}

export function processWAVShock(
  issuerState: IssuerState,
  shock: WAVShockEvent
): IssuerState {
  const shockMagnitude = Math.abs(shock.newWav - shock.previousWav) / shock.previousWav;
  
  if (shockMagnitude < ISSUANCE_GOVERNANCE.WAV_SHOCK_THRESHOLD) {
    return issuerState;
  }
  
  const newShockCount = issuerState.wavShockCount + 1;
  
  if (newShockCount >= ISSUANCE_GOVERNANCE.REVOCATION_SHOCK_COUNT) {
    return {
      ...issuerState,
      wavShockCount: newShockCount,
      eligibilityStatus: 'revoked',
      revocationReason: `Exceeded ${ISSUANCE_GOVERNANCE.REVOCATION_SHOCK_COUNT} significant WAV shocks`
    };
  }
  
  const suspensionEnd = new Date(shock.eventDate);
  suspensionEnd.setDate(suspensionEnd.getDate() + ISSUANCE_GOVERNANCE.SUSPENSION_DAYS);
  
  return {
    ...issuerState,
    wavShockCount: newShockCount,
    eligibilityStatus: 'suspended',
    suspensionEndDate: suspensionEnd
  };
}

export function recordIssuance(
  issuerState: IssuerState,
  tranche: TrancheRecord
): IssuerState {
  return {
    ...issuerState,
    totalIssuedPrincipal: issuerState.totalIssuedPrincipal + tranche.principal,
    tranches: [...issuerState.tranches, tranche],
    lastIssuanceDate: tranche.issuanceDate,
    eligibilityStatus: 'cooldown'
  };
}

export function matureTrancheById(
  issuerState: IssuerState,
  trancheId: string
): IssuerState {
  return {
    ...issuerState,
    tranches: issuerState.tranches.map(t =>
      t.trancheId === trancheId ? { ...t, status: 'matured' as const } : t
    )
  };
}

export function createEmptyIssuerState(issuerId: string, issuerName: string): IssuerState {
  return {
    issuerId,
    issuerName,
    totalIssuedPrincipal: 0,
    tranches: [],
    wavShockCount: 0,
    lastIssuanceDate: null,
    eligibilityStatus: 'eligible'
  };
}

function calculateNextReviewDate(currentDate: Date): Date {
  const reviewDate = new Date(currentDate);
  reviewDate.setMonth(reviewDate.getMonth() + 3);
  return reviewDate;
}

export function getIssuerSummary(issuerState: IssuerState, wavConditioned: number): {
  activeTranches: number;
  activePrincipal: number;
  remainingCapacity: number;
  utilizationRatio: number;
  status: string;
  wavShocks: number;
} {
  const activeTranches = issuerState.tranches.filter(t => t.status === 'active');
  const activePrincipal = activeTranches.reduce((sum, t) => sum + t.principal, 0);
  const maxCapacity = wavConditioned * ISSUANCE_GOVERNANCE.MAX_CUMULATIVE_ISSUANCE_RATIO;
  
  return {
    activeTranches: activeTranches.length,
    activePrincipal,
    remainingCapacity: Math.max(0, maxCapacity - activePrincipal),
    utilizationRatio: maxCapacity > 0 ? activePrincipal / maxCapacity : 0,
    status: issuerState.eligibilityStatus,
    wavShocks: issuerState.wavShockCount
  };
}
