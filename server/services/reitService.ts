import { record } from './observation/stenographer';
import { 
  validateRoleForAction,
  isStructureRole,
  isExecutionRole
} from './roleGovernanceService';

function validateRoleForStructure(role: string): { allowed: boolean; error?: string } {
  if (isStructureRole(role as any)) {
    return { allowed: true };
  }
  return { allowed: false, error: `Role ${role} is not a Structure Plane role` };
}

function validateRoleForExecution(role: string): { allowed: boolean; error?: string } {
  if (isExecutionRole(role as any)) {
    return { allowed: true };
  }
  return { allowed: false, error: `Role ${role} is not an Execution Plane role` };
}

export type REITUnderlyingType = 'LOCATION' | 'FACILITY' | 'DISTRICT' | 'STRONGHOLD';
export type REITIncomeModel = 'LEASE' | 'ROYALTY' | 'ACCESS' | 'USAGE';
export type REITGovernanceState = 'ACTIVE' | 'STRESSED' | 'DISTRESSED' | 'FAILED';
export type Era = 'GOLDEN' | 'SILVER' | 'BRONZE' | 'COPPER' | 'MODERN';
export type Canon = 'CORE' | 'SECONDARY' | 'ALTERNATE' | 'ELSEWORLDS';

export interface REIT {
  id: string;
  name: string;
  underlyingType: REITUnderlyingType;
  era: Era;
  canon: Canon;
  owner: string;
  ownerType: 'PUBLISHER' | 'CREATOR' | 'CONSORTIUM';
  incomeModel: REITIncomeModel;
  baseCashFlow: number;
  volatilityFactor: 0.12;
  governanceState: REITGovernanceState;
  nav: number;
  lastNavUpdate: Date;
  houseAlignment: string;
  houseAlignmentScore: number;
  ipoCompleted: boolean;
  ipoMandateId: string | null;
  createdAt: Date;
  quarterlyYieldHistory: YieldDistribution[];
  missedYieldCount: number;
  failureReason: string | null;
  autopsyId: string | null;
}

export interface YieldDistribution {
  id: string;
  reitId: string;
  quarter: string;
  amount: number;
  distributedAt: Date;
  governanceStateAtDistribution: REITGovernanceState;
}

export interface REITAutopsy {
  id: string;
  reitId: string;
  causeOfFailure: string;
  responsibleAgency: string;
  houseConflicts: string[];
  governanceWarningsIgnored: number;
  capitalLost: number;
  permanentReputationEffects: string[];
  createdAt: Date;
  immutable: true;
}

export interface REITCharter {
  id: string;
  reitId: string;
  proposedBy: string;
  proposedByRole: string;
  scope: {
    allowedIncomeModels: REITIncomeModel[];
    maxCashFlow: number;
    requiredHouseAlignment: string | null;
  };
  governance: {
    requiredRoles: string[];
    vetoRoles: string[];
  };
  status: 'DRAFT' | 'PENDING_IPO' | 'APPROVED' | 'REJECTED';
  createdAt: Date;
}

const ERA_MULTIPLIERS: Record<Era, number> = {
  GOLDEN: 0.85,
  SILVER: 0.90,
  BRONZE: 0.95,
  COPPER: 1.00,
  MODERN: 1.05
};

const CANON_MULTIPLIERS: Record<Canon, number> = {
  CORE: 1.10,
  SECONDARY: 1.00,
  ALTERNATE: 0.90,
  ELSEWORLDS: 0.80
};

const GOVERNANCE_STATE_MODIFIERS: Record<REITGovernanceState, number> = {
  ACTIVE: 1.00,
  STRESSED: 0.75,
  DISTRESSED: 0.50,
  FAILED: 0.00
};

const VOLATILITY_FACTOR = 0.12 as const;
const OPERATING_RISK_PENALTY_RATE = 0.05;
const DISCOUNT_RATE = 0.08;
const YIELD_MISS_THRESHOLD_FOR_STRESS = 1;
const YIELD_MISS_THRESHOLD_FOR_DISTRESS = 2;
const YIELD_MISS_THRESHOLD_FOR_FAILURE = 3;

const reitRegistry: Map<string, REIT> = new Map();
const yieldRegistry: Map<string, YieldDistribution[]> = new Map();
const autopsyRegistry: Map<string, REITAutopsy> = new Map();
const charterRegistry: Map<string, REITCharter> = new Map();

export function resetREITRegistries(): void {
  reitRegistry.clear();
  yieldRegistry.clear();
  autopsyRegistry.clear();
  charterRegistry.clear();
}

export function createREITCharter(
  proposedBy: string,
  proposedByRole: string,
  reitData: Partial<REIT>,
  scope: REITCharter['scope'],
  governance: REITCharter['governance']
): { success: boolean; data?: REITCharter; error?: string } {
  const roleValidation = validateRoleForStructure(proposedByRole);
  if (!roleValidation.allowed) {
    return { success: false, error: `CROSS_PLANE_VIOLATION: ${proposedByRole} cannot create REIT charters` };
  }

  const charterId = `CHARTER-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const reitId = `REIT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const charter: REITCharter = {
    id: charterId,
    reitId,
    proposedBy,
    proposedByRole,
    scope,
    governance,
    status: 'DRAFT',
    createdAt: new Date()
  };

  charterRegistry.set(charterId, charter);

  record('REIT', 'REIT_IPO_PROPOSED', `Charter ${charterId}. REIT ${reitId}. Proposed by ${proposedBy} (${proposedByRole}).`);

  return { success: true, data: charter };
}

export function approveREITCharter(charterId: string, approverRole: string): { success: boolean; error?: string } {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: 'Charter not found' };
  }

  const roleValidation = validateRoleForStructure(approverRole);
  if (!roleValidation.allowed) {
    return { success: false, error: `CROSS_PLANE_VIOLATION: ${approverRole} cannot approve REIT charters` };
  }

  charter.status = 'PENDING_IPO';
  return { success: true };
}

export function createREIT(
  charterId: string,
  mandateId: string,
  reitData: Omit<REIT, 'id' | 'volatilityFactor' | 'nav' | 'lastNavUpdate' | 'ipoCompleted' | 'ipoMandateId' | 'createdAt' | 'quarterlyYieldHistory' | 'missedYieldCount' | 'failureReason' | 'autopsyId'>
): { success: boolean; data?: REIT; error?: string } {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: 'Charter not found - all REITs must have approved charter' };
  }
  if (charter.status !== 'PENDING_IPO') {
    return { success: false, error: 'Charter must be in PENDING_IPO status' };
  }

  const reit: REIT = {
    id: charter.reitId,
    ...reitData,
    volatilityFactor: VOLATILITY_FACTOR,
    nav: 0,
    lastNavUpdate: new Date(),
    ipoCompleted: false,
    ipoMandateId: mandateId,
    createdAt: new Date(),
    quarterlyYieldHistory: [],
    missedYieldCount: 0,
    failureReason: null,
    autopsyId: null
  };

  reit.nav = calculateNAV(reit);
  reitRegistry.set(reit.id, reit);
  yieldRegistry.set(reit.id, []);
  charter.status = 'APPROVED';

  return { success: true, data: reit };
}

export function completeREITIPO(reitId: string, mandateId: string): { success: boolean; error?: string } {
  const reit = reitRegistry.get(reitId);
  if (!reit) {
    return { success: false, error: 'REIT not found' };
  }
  if (reit.ipoCompleted) {
    return { success: false, error: 'REIT IPO already completed' };
  }

  reit.ipoCompleted = true;
  reit.ipoMandateId = mandateId;

  record('REIT', 'REIT_MANDATE_AWARDED', `REIT ${reitId}. Mandate ${mandateId}.`);

  return { success: true };
}

export function calculateAnnualCashFlow(reit: REIT): number {
  const eraMultiplier = ERA_MULTIPLIERS[reit.era];
  const canonMultiplier = CANON_MULTIPLIERS[reit.canon];
  const houseAlignmentFactor = 0.8 + (reit.houseAlignmentScore * 0.4);
  const governanceModifier = GOVERNANCE_STATE_MODIFIERS[reit.governanceState];

  return reit.baseCashFlow * eraMultiplier * canonMultiplier * houseAlignmentFactor * governanceModifier;
}

export function calculateNAV(reit: REIT): number {
  const annualCashFlow = calculateAnnualCashFlow(reit);
  
  if (reit.governanceState === 'FAILED') {
    return 0;
  }

  const years = 10;
  let pvCashFlows = 0;
  for (let t = 1; t <= years; t++) {
    pvCashFlows += annualCashFlow / Math.pow(1 + DISCOUNT_RATE, t);
  }

  const operatingRiskPenalty = pvCashFlows * OPERATING_RISK_PENALTY_RATE * (reit.missedYieldCount + 1);
  const nav = Math.max(0, pvCashFlows - operatingRiskPenalty);

  return Math.round(nav * 100) / 100;
}

export function updateREITNAV(reitId: string): { success: boolean; nav?: number; error?: string } {
  const reit = reitRegistry.get(reitId);
  if (!reit) {
    return { success: false, error: 'REIT not found' };
  }
  if (reit.governanceState === 'FAILED') {
    return { success: false, error: 'Cannot update NAV for FAILED REIT' };
  }

  reit.nav = calculateNAV(reit);
  reit.lastNavUpdate = new Date();

  return { success: true, nav: reit.nav };
}

export function distributeQuarterlyYield(
  reitId: string,
  quarter: string,
  executorRole: string
): { success: boolean; data?: YieldDistribution; error?: string } {
  const roleValidation = validateRoleForExecution(executorRole);
  if (!roleValidation.allowed) {
    return { success: false, error: `CROSS_PLANE_VIOLATION: ${executorRole} cannot distribute yield` };
  }

  const reit = reitRegistry.get(reitId);
  if (!reit) {
    return { success: false, error: 'REIT not found' };
  }
  if (!reit.ipoCompleted) {
    return { success: false, error: 'REIT must complete IPO before distributing yield' };
  }
  if (reit.governanceState === 'FAILED') {
    return { success: false, error: 'Cannot distribute yield for FAILED REIT' };
  }

  const annualCashFlow = calculateAnnualCashFlow(reit);
  const quarterlyYield = annualCashFlow / 4;

  if (quarterlyYield <= 0) {
    reit.missedYieldCount++;
    checkGovernanceDowngrade(reit);
    return { success: false, error: 'Insufficient cash flow for yield distribution' };
  }

  const distribution: YieldDistribution = {
    id: `YIELD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    reitId,
    quarter,
    amount: Math.round(quarterlyYield * 100) / 100,
    distributedAt: new Date(),
    governanceStateAtDistribution: reit.governanceState
  };

  reit.quarterlyYieldHistory.push(distribution);
  const yields = yieldRegistry.get(reitId) || [];
  yields.push(distribution);
  yieldRegistry.set(reitId, yields);

  record('REIT', 'REIT_YIELD_DISTRIBUTED', `REIT ${reitId}. Quarter ${quarter}. Amount: $${distribution.amount.toFixed(2)}. State: ${reit.governanceState}.`);

  return { success: true, data: distribution };
}

export function missYieldDistribution(reitId: string): { success: boolean; newState?: REITGovernanceState; error?: string } {
  const reit = reitRegistry.get(reitId);
  if (!reit) {
    return { success: false, error: 'REIT not found' };
  }
  if (reit.governanceState === 'FAILED') {
    return { success: false, error: 'REIT already failed' };
  }

  reit.missedYieldCount++;
  const downgraded = checkGovernanceDowngrade(reit);

  return { success: true, newState: reit.governanceState };
}

function checkGovernanceDowngrade(reit: REIT): boolean {
  const previousState = reit.governanceState;
  
  if (reit.missedYieldCount >= YIELD_MISS_THRESHOLD_FOR_FAILURE && reit.governanceState !== 'FAILED') {
    transitionGovernanceState(reit, 'FAILED', 'Exceeded maximum yield misses');
    return true;
  } else if (reit.missedYieldCount >= YIELD_MISS_THRESHOLD_FOR_DISTRESS && reit.governanceState === 'STRESSED') {
    transitionGovernanceState(reit, 'DISTRESSED', 'Continued yield misses while stressed');
    return true;
  } else if (reit.missedYieldCount >= YIELD_MISS_THRESHOLD_FOR_STRESS && reit.governanceState === 'ACTIVE') {
    transitionGovernanceState(reit, 'STRESSED', 'First yield miss');
    return true;
  }

  return false;
}

function transitionGovernanceState(reit: REIT, newState: REITGovernanceState, reason: string, isDistressTrigger: boolean = false): void {
  const previousState = reit.governanceState;
  reit.governanceState = newState;

  record('REIT', 'REIT_GOVERNANCE_DOWNGRADE', `REIT ${reit.id}. ${previousState} → ${newState}. Reason: ${reason}.`);

  if (isDistressTrigger) {
    record('REIT', 'REIT_DISTRESS_EVENT', `REIT ${reit.id}. Distress triggered: ${reason}. Missed yields: ${reit.missedYieldCount}.`);
  }

  if (newState === 'FAILED') {
    reit.nav = 0;
    reit.failureReason = reason;
    
    record('REIT', 'REIT_FAILURE_DECLARED', `REIT ${reit.id}. Reason: ${reason}.`);
  }
}

export function triggerDistressEvent(
  reitId: string,
  reason: string,
  executorRole: string
): { success: boolean; error?: string } {
  const roleValidation = validateRoleForStructure(executorRole);
  if (!roleValidation.allowed) {
    return { success: false, error: `CROSS_PLANE_VIOLATION: ${executorRole} cannot trigger distress events` };
  }

  const reit = reitRegistry.get(reitId);
  if (!reit) {
    return { success: false, error: 'REIT not found' };
  }

  if (reit.governanceState === 'ACTIVE') {
    transitionGovernanceState(reit, 'STRESSED', reason, true);
  } else if (reit.governanceState === 'STRESSED') {
    transitionGovernanceState(reit, 'DISTRESSED', reason, true);
  } else if (reit.governanceState === 'DISTRESSED') {
    transitionGovernanceState(reit, 'FAILED', reason, true);
  }

  return { success: true };
}

export function declareREITFailure(
  reitId: string,
  causeOfFailure: string,
  responsibleAgency: string,
  houseConflicts: string[],
  governanceWarningsIgnored: number,
  capitalLost: number,
  permanentReputationEffects: string[],
  executorRole: string
): { success: boolean; data?: REITAutopsy; error?: string } {
  const roleValidation = validateRoleForStructure(executorRole);
  if (!roleValidation.allowed) {
    return { success: false, error: `CROSS_PLANE_VIOLATION: ${executorRole} cannot declare REIT failure` };
  }

  const reit = reitRegistry.get(reitId);
  if (!reit) {
    return { success: false, error: 'REIT not found' };
  }

  reit.governanceState = 'FAILED';
  reit.nav = 0;
  reit.failureReason = causeOfFailure;

  const autopsy: REITAutopsy = {
    id: `AUTOPSY-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    reitId,
    causeOfFailure,
    responsibleAgency,
    houseConflicts,
    governanceWarningsIgnored,
    capitalLost,
    permanentReputationEffects,
    createdAt: new Date(),
    immutable: true
  };

  reit.autopsyId = autopsy.id;
  autopsyRegistry.set(autopsy.id, autopsy);

  record('REIT', 'REIT_FAILURE_DECLARED', `REIT ${reitId}. Cause: ${causeOfFailure}. Agency: ${responsibleAgency}.`);
  record('REIT', 'REIT_AUTOPSY_PUBLISHED', `Autopsy ${autopsy.id}. REIT ${reitId}. Capital lost: $${capitalLost.toFixed(2)}.`);

  return { success: true, data: autopsy };
}

export function getREIT(reitId: string): REIT | undefined {
  return reitRegistry.get(reitId);
}

export function getREITAutopsy(autopsyId: string): REITAutopsy | undefined {
  return autopsyRegistry.get(autopsyId);
}

export function getREITYieldHistory(reitId: string): YieldDistribution[] {
  return yieldRegistry.get(reitId) || [];
}

export function getAllREITs(): REIT[] {
  return Array.from(reitRegistry.values());
}

export function getAllFailedREITs(): REIT[] {
  return Array.from(reitRegistry.values()).filter(r => r.governanceState === 'FAILED');
}

export function getREITsByGovernanceState(state: REITGovernanceState): REIT[] {
  return Array.from(reitRegistry.values()).filter(r => r.governanceState === state);
}

export function requiresConsortium(reit: REIT): boolean {
  if (reit.era === 'GOLDEN') return true;
  if (reit.underlyingType === 'DISTRICT') return true;
  if (reit.baseCashFlow > 1000000) return true;
  return false;
}

export function validateREITStructuralIsolation(): {
  canAccessPricing: boolean;
  canAccessWAV: boolean;
  canAccessAVE: boolean;
  canAccessTAW: boolean;
} {
  return {
    canAccessPricing: false,
    canAccessWAV: false,
    canAccessAVE: false,
    canAccessTAW: false
  };
}

export function canWriteDerivativesOnREIT(): boolean {
  return false;
}

export function canUseREITAsCollateral(): boolean {
  return false;
}

export function canLeverageREIT(): boolean {
  return false;
}

export function canTradeREITIntraday(): boolean {
  return false;
}

export function getREITCharter(charterId: string): REITCharter | undefined {
  return charterRegistry.get(charterId);
}

export function getAllCharters(): REITCharter[] {
  return Array.from(charterRegistry.values());
}
