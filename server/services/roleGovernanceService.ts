/**
 * PANEL PROFITS — ROLE GOVERNANCE v2
 * Module: services/roleGovernance
 * 
 * Three-Plane Governance Model:
 * - Execution Plane: "Can this trade happen?" → Senior Partner
 * - Structure Plane: "Can this instrument exist?" → C-Level Executive
 * - Legitimacy Plane: "Should this exist in this world?" → Product Charter System
 * 
 * ABSOLUTE RULES:
 * - No role may operate in more than one plane at a time
 * - No pricing logic
 * - No trading logic
 * - No WAV/AVE/TAW access
 */

// ========================================
// TYPES & ENUMS
// ========================================

export type GovernancePlane = 'execution' | 'structure' | 'legitimacy';

export type ExecutionRole = 
  | 'senior_partner';

export type OversightRole = 
  | 'agency_owner';

export type CLevelRole = 
  | 'cpo'   // Chief Product Officer
  | 'clo'   // Chief Legitimacy Officer
  | 'cro'   // Chief Risk Officer
  | 'cgo';  // Chief Governance Officer

export type StewardTier = 
  | 'player'
  | 'junior_broker'
  | 'senior_broker'
  | 'senior_partner'
  | 'agency_owner';

export type Role = StewardTier | CLevelRole;

export type ExecutionAction = 
  | 'trade_options'
  | 'trade_futures'
  | 'trade_exotics'
  | 'trade_commodities'
  | 'operate_junk_bonds'
  | 'operate_liquidity_pools'
  | 'operate_crypto'
  | 'carry_margin'
  | 'face_liquidation';

export type StructureAction = 
  | 'author_charter'
  | 'define_scope'
  | 'define_constraints'
  | 'define_exposure_ceilings'
  | 'specify_eligibility_gates'
  | 'assign_house_alignment'
  | 'determine_narrative_fit'
  | 'veto_product'
  | 'park_system'
  | 'hard_ban_feature';

export type OversightAction = 
  | 'approve_firm_participation'
  | 'allocate_capital'
  | 'set_internal_rules';

export type Action = ExecutionAction | StructureAction | OversightAction;

// ========================================
// ERROR CODES (CANONICAL)
// ========================================

export const RoleGovernanceError = {
  CROSS_PLANE_VIOLATION: 'CROSS_PLANE_VIOLATION',
  ROLE_INSUFFICIENT: 'ROLE_INSUFFICIENT',
  ACTION_FORBIDDEN: 'ACTION_FORBIDDEN',
  PLANE_MISMATCH: 'PLANE_MISMATCH',
  CLEVEL_CANNOT_TRADE: 'CLEVEL_CANNOT_TRADE',
  CLEVEL_CANNOT_PRICE: 'CLEVEL_CANNOT_PRICE',
  SENIOR_PARTNER_CANNOT_CREATE: 'SENIOR_PARTNER_CANNOT_CREATE',
  AGENCY_OWNER_CANNOT_EXECUTE: 'AGENCY_OWNER_CANNOT_EXECUTE',
  FEATURE_FORBIDDEN_BY_GOVERNANCE: 'FEATURE_FORBIDDEN_BY_GOVERNANCE',
} as const;

export type RoleGovernanceErrorCode = typeof RoleGovernanceError[keyof typeof RoleGovernanceError];

// ========================================
// INTERFACES
// ========================================

export interface RoleGovernanceResult<T> {
  success: boolean;
  data?: T;
  error?: RoleGovernanceErrorCode;
}

export interface RoleCapabilities {
  role: Role;
  plane: GovernancePlane | 'oversight';
  allowedActions: Action[];
  forbiddenActions: Action[];
}

export interface PlaneEnforcementResult {
  allowed: boolean;
  currentPlane: GovernancePlane | 'oversight';
  requiredPlane: GovernancePlane | 'oversight';
  error?: RoleGovernanceErrorCode;
}

// ========================================
// PLANE MAPPINGS (LOCKED)
// ========================================

export const EXECUTION_PLANE_ROLES: readonly Role[] = ['senior_partner'] as const;
export const STRUCTURE_PLANE_ROLES: readonly Role[] = ['cpo', 'clo', 'cro', 'cgo'] as const;
export const OVERSIGHT_PLANE_ROLES: readonly Role[] = ['agency_owner'] as const;

export const EXECUTION_ACTIONS: readonly ExecutionAction[] = [
  'trade_options',
  'trade_futures',
  'trade_exotics',
  'trade_commodities',
  'operate_junk_bonds',
  'operate_liquidity_pools',
  'operate_crypto',
  'carry_margin',
  'face_liquidation',
] as const;

export const STRUCTURE_ACTIONS: readonly StructureAction[] = [
  'author_charter',
  'define_scope',
  'define_constraints',
  'define_exposure_ceilings',
  'specify_eligibility_gates',
  'assign_house_alignment',
  'determine_narrative_fit',
  'veto_product',
  'park_system',
  'hard_ban_feature',
] as const;

export const OVERSIGHT_ACTIONS: readonly OversightAction[] = [
  'approve_firm_participation',
  'allocate_capital',
  'set_internal_rules',
] as const;

// ========================================
// C-LEVEL SPECIFIC PERMISSIONS
// ========================================

export const CPO_ACTIONS: readonly StructureAction[] = [
  'author_charter',
  'define_scope',
  'define_constraints',
] as const;

export const CLO_ACTIONS: readonly StructureAction[] = [
  'assign_house_alignment',
  'determine_narrative_fit',
  'veto_product',
] as const;

export const CRO_ACTIONS: readonly StructureAction[] = [
  'define_exposure_ceilings',
  'specify_eligibility_gates',
] as const;

export const CGO_ACTIONS: readonly StructureAction[] = [
  'hard_ban_feature',
  'park_system',
] as const;

// ========================================
// PLANE RESOLUTION
// ========================================

export function getRolePlane(role: Role): GovernancePlane | 'oversight' {
  if (EXECUTION_PLANE_ROLES.includes(role as any)) return 'execution';
  if (STRUCTURE_PLANE_ROLES.includes(role as any)) return 'structure';
  if (OVERSIGHT_PLANE_ROLES.includes(role as any)) return 'oversight';
  return 'execution';
}

export function getActionPlane(action: Action): GovernancePlane | 'oversight' {
  if (EXECUTION_ACTIONS.includes(action as ExecutionAction)) return 'execution';
  if (STRUCTURE_ACTIONS.includes(action as StructureAction)) return 'structure';
  if (OVERSIGHT_ACTIONS.includes(action as OversightAction)) return 'oversight';
  return 'execution';
}

export function isExecutionRole(role: Role): boolean {
  return EXECUTION_PLANE_ROLES.includes(role as any);
}

export function isStructureRole(role: Role): boolean {
  return STRUCTURE_PLANE_ROLES.includes(role as any);
}

export function isOversightRole(role: Role): boolean {
  return OVERSIGHT_PLANE_ROLES.includes(role as any);
}

export function isCLevelRole(role: Role): role is CLevelRole {
  return STRUCTURE_PLANE_ROLES.includes(role as any);
}

// ========================================
// PLANE ENFORCEMENT
// ========================================

export function enforcePlane(role: Role, action: Action): PlaneEnforcementResult {
  const rolePlane = getRolePlane(role);
  const actionPlane = getActionPlane(action);
  
  if (rolePlane !== actionPlane) {
    return {
      allowed: false,
      currentPlane: rolePlane,
      requiredPlane: actionPlane,
      error: RoleGovernanceError.CROSS_PLANE_VIOLATION,
    };
  }
  
  return {
    allowed: true,
    currentPlane: rolePlane,
    requiredPlane: actionPlane,
  };
}

// ========================================
// ROLE PERMISSION CHECKS
// ========================================

export function canPerformAction(role: Role, action: Action): RoleGovernanceResult<boolean> {
  const planeCheck = enforcePlane(role, action);
  if (!planeCheck.allowed) {
    return { success: false, error: planeCheck.error };
  }
  
  if (isCLevelRole(role)) {
    const allowed = getCLevelAllowedActions(role);
    if (!allowed.includes(action as StructureAction)) {
      return { success: false, error: RoleGovernanceError.ROLE_INSUFFICIENT };
    }
  }
  
  return { success: true, data: true };
}

export function getCLevelAllowedActions(role: CLevelRole): readonly StructureAction[] {
  switch (role) {
    case 'cpo': return CPO_ACTIONS;
    case 'clo': return CLO_ACTIONS;
    case 'cro': return CRO_ACTIONS;
    case 'cgo': return CGO_ACTIONS;
    default: return [];
  }
}

export function getRoleCapabilities(role: Role): RoleCapabilities {
  const plane = getRolePlane(role);
  let allowedActions: Action[] = [];
  let forbiddenActions: Action[] = [];
  
  if (isExecutionRole(role)) {
    allowedActions = [...EXECUTION_ACTIONS];
    forbiddenActions = [...STRUCTURE_ACTIONS, ...OVERSIGHT_ACTIONS];
  } else if (isStructureRole(role)) {
    allowedActions = [...getCLevelAllowedActions(role as CLevelRole)];
    forbiddenActions = [...EXECUTION_ACTIONS, ...OVERSIGHT_ACTIONS];
  } else if (isOversightRole(role)) {
    allowedActions = [...OVERSIGHT_ACTIONS];
    forbiddenActions = [...EXECUTION_ACTIONS, ...STRUCTURE_ACTIONS];
  }
  
  return {
    role,
    plane,
    allowedActions,
    forbiddenActions,
  };
}

// ========================================
// HARD GOVERNANCE RULES (ABSOLUTE)
// ========================================

export function cLevelCannotTrade(role: Role, action: Action): RoleGovernanceResult<boolean> {
  if (isCLevelRole(role) && EXECUTION_ACTIONS.includes(action as ExecutionAction)) {
    return { success: false, error: RoleGovernanceError.CLEVEL_CANNOT_TRADE };
  }
  return { success: true, data: true };
}

export function cLevelCannotPrice(): boolean {
  return true;
}

export function cLevelCannotTouchWAV(): boolean {
  return true;
}

export function cLevelCannotTouchAVE(): boolean {
  return true;
}

export function cLevelCannotTouchTAW(): boolean {
  return true;
}

export function cLevelCannotOverrideTests(): boolean {
  return true;
}

export function seniorPartnerCannotCreate(role: Role, action: Action): RoleGovernanceResult<boolean> {
  if (role === 'senior_partner' && STRUCTURE_ACTIONS.includes(action as StructureAction)) {
    return { success: false, error: RoleGovernanceError.SENIOR_PARTNER_CANNOT_CREATE };
  }
  return { success: true, data: true };
}

export function agencyOwnerCannotExecute(role: Role, action: Action): RoleGovernanceResult<boolean> {
  if (role === 'agency_owner' && EXECUTION_ACTIONS.includes(action as ExecutionAction)) {
    return { success: false, error: RoleGovernanceError.AGENCY_OWNER_CANNOT_EXECUTE };
  }
  return { success: true, data: true };
}

// ========================================
// STRUCTURAL ISOLATION CHECKS
// ========================================

export function canAccessPricing(): boolean { return false; }
export function canAccessTrading(): boolean { return false; }
export function canAccessWAV(): boolean { return false; }
export function canAccessAVE(): boolean { return false; }
export function canAccessTAW(): boolean { return false; }
export function canAccessMargin(): boolean { return false; }
export function canModifyPrices(): boolean { return false; }
export function canExecuteTrades(): boolean { return false; }

// ========================================
// VALIDATION HELPERS
// ========================================

export function validateRoleForAction(role: Role, action: Action): RoleGovernanceResult<boolean> {
  const tradeCheck = cLevelCannotTrade(role, action);
  if (!tradeCheck.success) return tradeCheck;
  
  const createCheck = seniorPartnerCannotCreate(role, action);
  if (!createCheck.success) return createCheck;
  
  const executeCheck = agencyOwnerCannotExecute(role, action);
  if (!executeCheck.success) return executeCheck;
  
  return canPerformAction(role, action);
}

export function isActionAllowed(role: Role, action: Action): boolean {
  const result = validateRoleForAction(role, action);
  return result.success === true;
}

// ========================================
// TIER PROGRESSION CHECKS
// ========================================

export function canProgressToRole(currentTier: StewardTier, targetRole: Role): boolean {
  const tierOrder: StewardTier[] = ['player', 'junior_broker', 'senior_broker', 'senior_partner', 'agency_owner'];
  
  if (isCLevelRole(targetRole)) {
    return false;
  }
  
  const currentIndex = tierOrder.indexOf(currentTier);
  const targetIndex = tierOrder.indexOf(targetRole as StewardTier);
  
  return targetIndex === currentIndex + 1;
}

export function isCLevelAppointment(role: Role): boolean {
  return isCLevelRole(role);
}

// ========================================
// ROLE DESCRIPTION GETTERS
// ========================================

export function getRoleDescription(role: Role): string {
  switch (role) {
    case 'player': return 'Entry-level participant with limited access';
    case 'junior_broker': return 'Learning broker with supervised trading';
    case 'senior_broker': return 'Experienced broker with full basic trading';
    case 'senior_partner': return 'Risk executor with access to dangerous instruments';
    case 'agency_owner': return 'Firm owner with oversight and approval authority';
    case 'cpo': return 'Chief Product Officer — authors product charters';
    case 'clo': return 'Chief Legitimacy Officer — assigns houses and narrative fit';
    case 'cro': return 'Chief Risk Officer — defines exposure ceilings';
    case 'cgo': return 'Chief Governance Officer — controls forbidden features';
    default: return 'Unknown role';
  }
}

export function getPlaneDescription(plane: GovernancePlane | 'oversight'): string {
  switch (plane) {
    case 'execution': return 'Can this trade happen?';
    case 'structure': return 'Can this instrument exist?';
    case 'legitimacy': return 'Should this exist in this world?';
    case 'oversight': return 'Should this firm participate?';
    default: return 'Unknown plane';
  }
}
