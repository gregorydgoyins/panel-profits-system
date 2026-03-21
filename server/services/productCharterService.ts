/**
 * PANEL PROFITS — PRODUCT CHARTER SYSTEM
 * Module: services/productCharter
 * 
 * This is NOT a trading system.
 * It is a legitimacy and intent registry.
 * 
 * Product Charters describe:
 * - What an instrument is
 * - What it is for
 * - What it is NOT allowed to do
 * 
 * NO CODE. NO PRICING. NO TRADING.
 * 
 * ABSOLUTE RULES:
 * - No Product Without a Charter
 * - No Charter Executes Code
 * - No Role May Cross Planes
 * - Charter Approval ≠ Implementation
 * - FORBIDDEN Means HARD FAIL
 */

import { record } from './observation/stenographer';
import {
  CLevelRole,
  isCLevelRole,
  getCLevelAllowedActions,
  RoleGovernanceError,
} from './roleGovernanceService';

// ========================================
// TYPES & ENUMS
// ========================================

export type CharterCategory = 
  | 'asset_class'
  | 'derivative'
  | 'fund'
  | 'index'
  | 'governance_layer';

export type CharterStatus = 
  | 'draft'
  | 'debated'
  | 'approved'
  | 'parked'
  | 'forbidden';

export type SettlementType = 
  | 'cash_only'
  | 'nav_only'
  | 'forbidden';

export type ContagionRisk = 'low' | 'medium' | 'high';

export type AssetType = 
  | 'equity'
  | 'bond'
  | 'commodity'
  | 'index'
  | 'option'
  | 'future'
  | 'exotic';

export type ForbiddenBehavior = 
  | 'affect_wav'
  | 'affect_ave'
  | 'affect_taw'
  | 'modify_prices'
  | 'execute_trades'
  | 'narrative_resolution'
  | 'predictive_settlement'
  | 'cross_plane_action';

export type HouseId = 
  | 'veidt'
  | 'blake'
  | 'dreiberg'
  | 'osterman'
  | 'jupiter'
  | 'kovacs';

// ========================================
// ERROR CODES (CANONICAL)
// ========================================

export const ProductCharterError = {
  CHARTER_NOT_FOUND: 'CHARTER_NOT_FOUND',
  INVALID_PROPOSER: 'INVALID_PROPOSER',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  CHARTER_ALREADY_FORBIDDEN: 'CHARTER_ALREADY_FORBIDDEN',
  CHARTER_ALREADY_APPROVED: 'CHARTER_ALREADY_APPROVED',
  INSUFFICIENT_APPROVALS: 'INSUFFICIENT_APPROVALS',
  MISSING_VETO_ROLE: 'MISSING_VETO_ROLE',
  EXECUTION_FORBIDDEN: 'EXECUTION_FORBIDDEN',
  PRICING_FORBIDDEN: 'PRICING_FORBIDDEN',
  TRADING_FORBIDDEN: 'TRADING_FORBIDDEN',
  NO_PRODUCT_WITHOUT_CHARTER: 'NO_PRODUCT_WITHOUT_CHARTER',
  CHARTER_CANNOT_EXECUTE: 'CHARTER_CANNOT_EXECUTE',
  FEATURE_FORBIDDEN_BY_GOVERNANCE: 'FEATURE_FORBIDDEN_BY_GOVERNANCE',
} as const;

export type ProductCharterErrorCode = typeof ProductCharterError[keyof typeof ProductCharterError];

// ========================================
// INTERFACES
// ========================================

export interface CharterScope {
  allowedUnderlyings: AssetType[];
  forbiddenBehaviors: ForbiddenBehavior[];
  settlementType: SettlementType;
}

export interface CharterGovernance {
  requiredRoles: CLevelRole[];
  vetoRoles: CLevelRole[];
  houseAlignment: HouseId[];
}

export interface CharterRiskProfile {
  maxExposure: number | null;
  eligibleRoles: string[];
  contagionRisk: ContagionRisk;
}

export interface CharterNarrativeIntent {
  philosophy: string;
  whatItRepresents: string;
  whatItMustNeverBecome: string;
}

export interface ProductCharter {
  id: string;
  name: string;
  proposedBy: CLevelRole;
  proposerId: string;
  category: CharterCategory;
  scope: CharterScope;
  governance: CharterGovernance;
  riskProfile: CharterRiskProfile;
  narrativeIntent: CharterNarrativeIntent;
  status: CharterStatus;
  createdAt: Date;
  updatedAt: Date;
  approvals: CLevelRole[];
  vetoes: CLevelRole[];
  debateHistory: DebateEntry[];
}

export interface DebateEntry {
  id: string;
  role: CLevelRole;
  roleId: string;
  action: 'comment' | 'approve' | 'veto' | 'revise';
  content: string;
  timestamp: Date;
}

export interface ProductCharterResult<T> {
  success: boolean;
  data?: T;
  error?: ProductCharterErrorCode;
}

export interface CreateCharterInput {
  name: string;
  proposedBy: CLevelRole;
  proposerId: string;
  category: CharterCategory;
  scope: CharterScope;
  governance: CharterGovernance;
  riskProfile: CharterRiskProfile;
  narrativeIntent: CharterNarrativeIntent;
}

// ========================================
// REGISTRY (IN-MEMORY)
// ========================================

const charterRegistry = new Map<string, ProductCharter>();
let charterCounter = 0;

// ========================================
// TEST UTILITIES
// ========================================

export function clearCharterRegistry(): void {
  charterRegistry.clear();
  charterCounter = 0;
}

// ========================================
// VALID TRANSITIONS (LOCKED)
// ========================================

const VALID_TRANSITIONS: Record<CharterStatus, CharterStatus[]> = {
  draft: ['debated', 'parked', 'forbidden'],
  debated: ['approved', 'parked', 'forbidden', 'draft'],
  approved: ['parked', 'forbidden'],
  parked: ['draft', 'forbidden'],
  forbidden: [],
};

export function isValidTransition(from: CharterStatus, to: CharterStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

// ========================================
// CHARTER CREATION (C-LEVEL ONLY)
// ========================================

export function createCharter(input: CreateCharterInput): ProductCharterResult<ProductCharter> {
  if (!isCLevelRole(input.proposedBy)) {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  
  const allowedActions = getCLevelAllowedActions(input.proposedBy);
  if (!allowedActions.includes('author_charter') && input.proposedBy !== 'cpo') {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  
  const now = new Date();
  const charter: ProductCharter = {
    id: `CHARTER-${++charterCounter}`,
    name: input.name,
    proposedBy: input.proposedBy,
    proposerId: input.proposerId,
    category: input.category,
    scope: input.scope,
    governance: input.governance,
    riskProfile: input.riskProfile,
    narrativeIntent: input.narrativeIntent,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    approvals: [],
    vetoes: [],
    debateHistory: [],
  };
  
  charterRegistry.set(charter.id, charter);
  
  record('GOVERNANCE' as any, 'CHARTER_CREATED' as any, JSON.stringify({
    charterId: charter.id,
    name: charter.name,
    proposedBy: input.proposedBy,
    category: input.category,
  }));
  
  return { success: true, data: charter };
}

// ========================================
// STATE TRANSITIONS
// ========================================

export function transitionCharter(
  charterId: string,
  newStatus: CharterStatus,
  byRole: CLevelRole,
  byRoleId: string
): ProductCharterResult<ProductCharter> {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: ProductCharterError.CHARTER_NOT_FOUND };
  }
  
  if (!isCLevelRole(byRole)) {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  
  if (!isValidTransition(charter.status, newStatus)) {
    return { success: false, error: ProductCharterError.INVALID_TRANSITION };
  }
  
  if (newStatus === 'forbidden' && byRole !== 'cgo') {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  
  if (newStatus === 'parked' && byRole !== 'cgo') {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  
  const oldStatus = charter.status;
  charter.status = newStatus;
  charter.updatedAt = new Date();
  
  charterRegistry.set(charterId, charter);
  
  record('GOVERNANCE' as any, 'CHARTER_TRANSITIONED' as any, JSON.stringify({
    charterId,
    from: oldStatus,
    to: newStatus,
    byRole,
  }));
  
  return { success: true, data: charter };
}

// ========================================
// DEBATE ACTIONS
// ========================================

export function submitToDebate(
  charterId: string,
  byRole: CLevelRole,
  byRoleId: string
): ProductCharterResult<ProductCharter> {
  return transitionCharter(charterId, 'debated', byRole, byRoleId);
}

export function addDebateEntry(
  charterId: string,
  role: CLevelRole,
  roleId: string,
  action: 'comment' | 'approve' | 'veto' | 'revise',
  content: string
): ProductCharterResult<ProductCharter> {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: ProductCharterError.CHARTER_NOT_FOUND };
  }
  
  if (!isCLevelRole(role)) {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  
  const entry: DebateEntry = {
    id: `DEBATE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    role,
    roleId,
    action,
    content,
    timestamp: new Date(),
  };
  
  charter.debateHistory.push(entry);
  charter.updatedAt = new Date();
  
  if (action === 'approve' && !charter.approvals.includes(role)) {
    charter.approvals.push(role);
  }
  
  if (action === 'veto' && !charter.vetoes.includes(role)) {
    if (charter.governance.vetoRoles.includes(role)) {
      charter.vetoes.push(role);
    }
  }
  
  charterRegistry.set(charterId, charter);
  
  return { success: true, data: charter };
}

// ========================================
// APPROVAL CHECKS
// ========================================

export function hasRequiredApprovals(charter: ProductCharter): boolean {
  const required = charter.governance.requiredRoles;
  return required.every(role => charter.approvals.includes(role));
}

export function hasActiveVeto(charter: ProductCharter): boolean {
  return charter.vetoes.length > 0;
}

export function approveCharter(
  charterId: string,
  byRole: CLevelRole,
  byRoleId: string
): ProductCharterResult<ProductCharter> {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: ProductCharterError.CHARTER_NOT_FOUND };
  }
  
  if (charter.status !== 'debated') {
    return { success: false, error: ProductCharterError.INVALID_TRANSITION };
  }
  
  addDebateEntry(charterId, byRole, byRoleId, 'approve', `Approved by ${byRole}`);
  
  const updated = charterRegistry.get(charterId)!;
  
  if (hasRequiredApprovals(updated) && !hasActiveVeto(updated)) {
    return transitionCharter(charterId, 'approved', byRole, byRoleId);
  }
  
  return { success: true, data: updated };
}

export function vetoCharter(
  charterId: string,
  byRole: CLevelRole,
  byRoleId: string,
  reason: string
): ProductCharterResult<ProductCharter> {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: ProductCharterError.CHARTER_NOT_FOUND };
  }
  
  if (!charter.governance.vetoRoles.includes(byRole)) {
    return { success: false, error: ProductCharterError.MISSING_VETO_ROLE };
  }
  
  return addDebateEntry(charterId, byRole, byRoleId, 'veto', reason);
}

// ========================================
// PARK & FORBID
// ========================================

export function parkCharter(
  charterId: string,
  byRole: CLevelRole,
  byRoleId: string
): ProductCharterResult<ProductCharter> {
  if (byRole !== 'cgo') {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  return transitionCharter(charterId, 'parked', byRole, byRoleId);
}

export function forbidCharter(
  charterId: string,
  byRole: CLevelRole,
  byRoleId: string
): ProductCharterResult<ProductCharter> {
  if (byRole !== 'cgo') {
    return { success: false, error: ProductCharterError.INVALID_PROPOSER };
  }
  return transitionCharter(charterId, 'forbidden', byRole, byRoleId);
}

export function returnToDraft(
  charterId: string,
  byRole: CLevelRole,
  byRoleId: string
): ProductCharterResult<ProductCharter> {
  const charter = charterRegistry.get(charterId);
  if (!charter) {
    return { success: false, error: ProductCharterError.CHARTER_NOT_FOUND };
  }
  
  if (charter.status === 'forbidden') {
    return { success: false, error: ProductCharterError.CHARTER_ALREADY_FORBIDDEN };
  }
  
  return transitionCharter(charterId, 'draft', byRole, byRoleId);
}

// ========================================
// STRUCTURAL ISOLATION (ALL FORBIDDEN)
// ========================================

export function charterCanExecute(): boolean { return false; }
export function charterCanTrade(): boolean { return false; }
export function charterCanPrice(): boolean { return false; }
export function charterCanAffectWAV(): boolean { return false; }
export function charterCanAffectAVE(): boolean { return false; }
export function charterCanAffectTAW(): boolean { return false; }
export function charterCanModifyLiveSystems(): boolean { return false; }
export function charterCanBypassTests(): boolean { return false; }
export function approvalEqualsImplementation(): boolean { return false; }

// ========================================
// EXECUTION GUARDS (HARD FAIL)
// ========================================

export function guardExecution(charterId: string): ProductCharterResult<never> {
  return { success: false, error: ProductCharterError.CHARTER_CANNOT_EXECUTE };
}

export function guardTrading(charterId: string): ProductCharterResult<never> {
  return { success: false, error: ProductCharterError.TRADING_FORBIDDEN };
}

export function guardPricing(charterId: string): ProductCharterResult<never> {
  return { success: false, error: ProductCharterError.PRICING_FORBIDDEN };
}

export function guardNarrativeResolution(): ProductCharterResult<never> {
  return { success: false, error: ProductCharterError.FEATURE_FORBIDDEN_BY_GOVERNANCE };
}

export function guardPredictiveSettlement(): ProductCharterResult<never> {
  return { success: false, error: ProductCharterError.FEATURE_FORBIDDEN_BY_GOVERNANCE };
}

// ========================================
// QUERY FUNCTIONS
// ========================================

export function getCharter(charterId: string): ProductCharter | undefined {
  return charterRegistry.get(charterId);
}

export function getAllCharters(): ProductCharter[] {
  return Array.from(charterRegistry.values());
}

export function getChartersByStatus(status: CharterStatus): ProductCharter[] {
  return getAllCharters().filter(c => c.status === status);
}

export function getChartersByCategory(category: CharterCategory): ProductCharter[] {
  return getAllCharters().filter(c => c.category === category);
}

export function getChartersByProposer(role: CLevelRole): ProductCharter[] {
  return getAllCharters().filter(c => c.proposedBy === role);
}

export function getDraftCharters(): ProductCharter[] {
  return getChartersByStatus('draft');
}

export function getDebatedCharters(): ProductCharter[] {
  return getChartersByStatus('debated');
}

export function getApprovedCharters(): ProductCharter[] {
  return getChartersByStatus('approved');
}

export function getParkedCharters(): ProductCharter[] {
  return getChartersByStatus('parked');
}

export function getForbiddenCharters(): ProductCharter[] {
  return getChartersByStatus('forbidden');
}

// ========================================
// CHARTER VALIDATION
// ========================================

export function validateCharterScope(scope: CharterScope): ProductCharterResult<boolean> {
  if (!scope.forbiddenBehaviors.includes('affect_wav')) {
    scope.forbiddenBehaviors.push('affect_wav');
  }
  if (!scope.forbiddenBehaviors.includes('affect_ave')) {
    scope.forbiddenBehaviors.push('affect_ave');
  }
  if (!scope.forbiddenBehaviors.includes('affect_taw')) {
    scope.forbiddenBehaviors.push('affect_taw');
  }
  
  return { success: true, data: true };
}

export function isProductAllowed(charterId: string): boolean {
  const charter = charterRegistry.get(charterId);
  if (!charter) return false;
  return charter.status === 'approved';
}

export function requiresCharter(productType: string): boolean {
  return true;
}
