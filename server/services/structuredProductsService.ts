/**
 * STRUCTURED PRODUCTS LAYER — PANEL PROFITS
 * 
 * "Complexity without Authority"
 * 
 * Engineered financial instruments that recombine existing risk
 * with deterministic tranche loss cascades.
 * 
 * Hard Rules:
 * - No new risk creation (only recombine existing exposures)
 * - No narrative authority (cannot resolve events or belief)
 * - No governance power (cannot vote or alter legitimacy)
 * - Failure is structural, not random
 * - Opacity is a feature, not a bug
 */

import { v4 as uuidv4 } from 'uuid';

export type AllowedUnderlying = 'EQUITY' | 'ETF' | 'INDEX_FUND' | 'MUTUAL_FUND' | 'REIT' | 'FUTURE' | 'OPTION';
export type ForbiddenUnderlying = 'PROVENANCE_TOKEN' | 'CURRENCY' | 'COMMODITY' | 'CRYPTO' | 'JUNK_BOND' | 'LIQUIDITY_POOL' | 'NARRATIVE_EVENT' | 'CANON_OUTCOME';

export type ProductType = 'TRANCHED_NOTE' | 'PRINCIPAL_PROTECTED_NOTE' | 'YIELD_ENHANCED_NOTE';
export type ProductStatus = 'DRAFT' | 'APPROVED' | 'ACTIVE' | 'MATURED' | 'FAILED';
export type TrancheStatus = 'ACTIVE' | 'IMPAIRED' | 'WIPED';

export type ExecutivePlaneRole = 'cpo' | 'cro' | 'clo' | 'cgo';
export type ExecutionPlaneRole = 'senior_partner' | 'agency_owner';

export interface AssetRef {
  assetId: string;
  assetType: AllowedUnderlying;
  weight: number;
  currentValue: number;
}

export interface Tranche {
  trancheId: string;
  name: string;
  priority: number;
  allocationPercent: number;
  yieldRate: number;
  status: TrancheStatus;
  currentValue: number;
  lossAbsorbed: number;
}

export interface ProtectionBuffer {
  bufferPercent: number;
  breached: boolean;
  currentBufferValue: number;
}

export interface StructuredProduct {
  id: string;
  name: string;
  productType: ProductType;
  underlyingBasket: AssetRef[];
  notional: number;
  tranches: Tranche[];
  protectionBuffer?: ProtectionBuffer;
  maturityDate: string;
  status: ProductStatus;
  createdBy: string;
  approvedBy?: string;
  riskCapSet?: number;
  houseAssignment?: string;
  agencyApproval?: { agencyId: string; approved: boolean };
  createdAt: string;
}

export interface StructuredProductAutopsy {
  id: string;
  productId: string;
  productName: string;
  failureCause: string;
  trancheOutcomes: { trancheId: string; name: string; finalValue: number; lossPercent: number }[];
  responsibleExecutives: string[];
  agencyInvolved: string[];
  houseConflicts: string[];
  totalLoss: number;
  timestamp: string;
}

export interface CashFlowDistribution {
  trancheId: string;
  name: string;
  amountReceived: number;
  priority: number;
}

export interface LossCascadeResult {
  originalLoss: number;
  trancheImpacts: {
    trancheId: string;
    name: string;
    priority: number;
    lossAbsorbed: number;
    remainingValue: number;
    status: TrancheStatus;
  }[];
  totalAbsorbed: number;
  unabsorbedLoss: number;
}

const productRegistry: Map<string, StructuredProduct> = new Map();
const autopsyRegistry: Map<string, StructuredProductAutopsy> = new Map();

let observationCallback: ((event: string, data: any) => void) | null = null;

const ALLOWED_UNDERLYINGS: Set<string> = new Set(['EQUITY', 'ETF', 'INDEX_FUND', 'MUTUAL_FUND', 'REIT', 'FUTURE', 'OPTION']);
const FORBIDDEN_UNDERLYINGS: Set<string> = new Set(['PROVENANCE_TOKEN', 'CURRENCY', 'COMMODITY', 'CRYPTO', 'JUNK_BOND', 'LIQUIDITY_POOL', 'NARRATIVE_EVENT', 'CANON_OUTCOME']);
const STRUCTURE_PLANE_ROLES: Set<string> = new Set(['cpo', 'cro', 'clo', 'cgo']);
const EXECUTION_PLANE_ROLES: Set<string> = new Set(['senior_partner', 'agency_owner']);
const FIRM_EXPOSURE_CAP = 500000;

export function setObservationCallback(cb: (event: string, data: any) => void): void {
  observationCallback = cb;
}

export function resetAll(): void {
  productRegistry.clear();
  autopsyRegistry.clear();
}

function emitObservation(event: string, data: any): void {
  if (observationCallback) {
    observationCallback(event, data);
  }
}

export function validateUnderlying(assetType: string): { valid: boolean; error?: string } {
  if (FORBIDDEN_UNDERLYINGS.has(assetType)) {
    return { valid: false, error: `Asset type '${assetType}' is forbidden in structured products` };
  }
  if (!ALLOWED_UNDERLYINGS.has(assetType)) {
    return { valid: false, error: `Asset type '${assetType}' is not in the allowed whitelist` };
  }
  return { valid: true };
}

export function validateUnderlyingBasket(basket: AssetRef[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!basket || basket.length === 0) {
    errors.push('Underlying basket cannot be empty');
    return { valid: false, errors };
  }
  
  let totalWeight = 0;
  for (const asset of basket) {
    const validation = validateUnderlying(asset.assetType);
    if (!validation.valid) {
      errors.push(validation.error!);
    }
    if (asset.weight <= 0) {
      errors.push(`Asset ${asset.assetId} has invalid weight: ${asset.weight}`);
    }
    totalWeight += asset.weight;
  }
  
  if (Math.abs(totalWeight - 100) > 0.01) {
    errors.push(`Basket weights must sum to 100, got ${totalWeight}`);
  }
  
  return { valid: errors.length === 0, errors };
}

export function validateTranches(tranches: Tranche[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!tranches || tranches.length < 2) {
    errors.push('Structured products must have at least 2 tranches');
    return { valid: false, errors };
  }
  
  let totalAllocation = 0;
  const priorities = new Set<number>();
  
  for (const tranche of tranches) {
    if (priorities.has(tranche.priority)) {
      errors.push(`Duplicate priority ${tranche.priority} found`);
    }
    priorities.add(tranche.priority);
    
    if (tranche.allocationPercent <= 0) {
      errors.push(`Tranche ${tranche.name} has invalid allocation: ${tranche.allocationPercent}`);
    }
    totalAllocation += tranche.allocationPercent;
    
    if (tranche.yieldRate < 0) {
      errors.push(`Tranche ${tranche.name} has negative yield rate`);
    }
  }
  
  if (Math.abs(totalAllocation - 100) > 0.01) {
    errors.push(`Tranche allocations must sum to 100, got ${totalAllocation}`);
  }
  
  return { valid: errors.length === 0, errors };
}

export function canCreateProduct(role: string): { allowed: boolean; error?: string } {
  if (!STRUCTURE_PLANE_ROLES.has(role)) {
    return { allowed: false, error: `Role '${role}' cannot create structured products. Only C-Level executives (cpo, cro, clo, cgo) may design structures.` };
  }
  return { allowed: true };
}

export function canApproveProduct(role: string): { allowed: boolean; error?: string } {
  if (!STRUCTURE_PLANE_ROLES.has(role)) {
    return { allowed: false, error: `Role '${role}' cannot approve structured products` };
  }
  return { allowed: true };
}

export function canVetoProduct(role: string): { allowed: boolean; error?: string } {
  if (role !== 'cgo') {
    return { allowed: false, error: `Only CGO can veto structured products` };
  }
  return { allowed: true };
}

export function canApproveAgencyParticipation(role: string): { allowed: boolean; error?: string } {
  if (role !== 'agency_owner') {
    return { allowed: false, error: `Only Agency Owner can approve firm participation` };
  }
  return { allowed: true };
}

export function canExecuteTrade(role: string, product: StructuredProduct): { allowed: boolean; error?: string } {
  if (role !== 'senior_partner') {
    return { allowed: false, error: `Only Senior Partner can execute trades` };
  }
  if (product.status !== 'ACTIVE') {
    return { allowed: false, error: `Product is not active (status: ${product.status})` };
  }
  if (!product.agencyApproval?.approved) {
    return { allowed: false, error: `Agency has not approved participation` };
  }
  return { allowed: true };
}

export function createProduct(
  role: string,
  name: string,
  productType: ProductType,
  underlyingBasket: AssetRef[],
  notional: number,
  tranches: Omit<Tranche, 'trancheId' | 'status' | 'currentValue' | 'lossAbsorbed'>[],
  maturityDate: string,
  protectionBuffer?: { bufferPercent: number }
): { success: boolean; product?: StructuredProduct; error?: string } {
  
  const roleCheck = canCreateProduct(role);
  if (!roleCheck.allowed) {
    return { success: false, error: roleCheck.error };
  }
  
  const basketValidation = validateUnderlyingBasket(underlyingBasket);
  if (!basketValidation.valid) {
    return { success: false, error: basketValidation.errors.join('; ') };
  }
  
  const fullTranches: Tranche[] = tranches.map(t => ({
    ...t,
    trancheId: uuidv4(),
    status: 'ACTIVE' as TrancheStatus,
    currentValue: (notional * t.allocationPercent) / 100,
    lossAbsorbed: 0
  }));
  
  const trancheValidation = validateTranches(fullTranches);
  if (!trancheValidation.valid) {
    return { success: false, error: trancheValidation.errors.join('; ') };
  }
  
  const product: StructuredProduct = {
    id: uuidv4(),
    name,
    productType,
    underlyingBasket,
    notional,
    tranches: fullTranches.sort((a, b) => a.priority - b.priority),
    maturityDate,
    status: 'DRAFT',
    createdBy: role,
    createdAt: new Date().toISOString()
  };
  
  if (protectionBuffer && productType === 'PRINCIPAL_PROTECTED_NOTE') {
    product.protectionBuffer = {
      bufferPercent: protectionBuffer.bufferPercent,
      breached: false,
      currentBufferValue: (notional * protectionBuffer.bufferPercent) / 100
    };
  }
  
  productRegistry.set(product.id, product);
  
  emitObservation('STRUCTURED_PRODUCT_CREATED', {
    productId: product.id,
    name: product.name,
    productType: product.productType,
    notional: product.notional,
    trancheCount: product.tranches.length,
    createdBy: role
  });
  
  return { success: true, product };
}

export function setRiskCap(productId: string, role: string, cap: number): { success: boolean; error?: string } {
  if (role !== 'cro') {
    return { success: false, error: 'Only CRO can set risk caps' };
  }
  
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (cap > FIRM_EXPOSURE_CAP) {
    return { success: false, error: `Cap exceeds firm exposure limit of $${FIRM_EXPOSURE_CAP}` };
  }
  
  product.riskCapSet = cap;
  return { success: true };
}

export function assignHouse(productId: string, role: string, houseId: string): { success: boolean; error?: string } {
  if (role !== 'clo') {
    return { success: false, error: 'Only CLO can assign houses' };
  }
  
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  product.houseAssignment = houseId;
  return { success: true };
}

export function vetoProduct(productId: string, role: string): { success: boolean; error?: string } {
  const vetoCheck = canVetoProduct(role);
  if (!vetoCheck.allowed) {
    return { success: false, error: vetoCheck.error };
  }
  
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.status !== 'DRAFT') {
    return { success: false, error: 'Can only veto draft products' };
  }
  
  product.status = 'FAILED';
  return { success: true };
}

export function approveProduct(productId: string, role: string): { success: boolean; error?: string } {
  const approveCheck = canApproveProduct(role);
  if (!approveCheck.allowed) {
    return { success: false, error: approveCheck.error };
  }
  
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.status !== 'DRAFT') {
    return { success: false, error: 'Can only approve draft products' };
  }
  
  product.status = 'APPROVED';
  product.approvedBy = role;
  return { success: true };
}

export function activateProduct(productId: string): { success: boolean; error?: string } {
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.status !== 'APPROVED') {
    return { success: false, error: 'Product must be approved before activation' };
  }
  
  product.status = 'ACTIVE';
  return { success: true };
}

export function approveAgencyParticipation(productId: string, role: string, agencyId: string): { success: boolean; error?: string } {
  const check = canApproveAgencyParticipation(role);
  if (!check.allowed) {
    return { success: false, error: check.error };
  }
  
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  product.agencyApproval = { agencyId, approved: true };
  return { success: true };
}

export function withdrawAgencyParticipation(productId: string, role: string, agencyId: string): { success: boolean; error?: string } {
  const check = canApproveAgencyParticipation(role);
  if (!check.allowed) {
    return { success: false, error: check.error };
  }
  
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.agencyApproval?.agencyId === agencyId) {
    product.agencyApproval.approved = false;
  }
  return { success: true };
}

export function distributeCashFlow(productId: string, totalCashFlow: number): { success: boolean; distributions?: CashFlowDistribution[]; error?: string } {
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.status !== 'ACTIVE') {
    return { success: false, error: 'Product is not active' };
  }
  
  const sortedTranches = [...product.tranches].sort((a, b) => a.priority - b.priority);
  const distributions: CashFlowDistribution[] = [];
  let remainingCashFlow = totalCashFlow;
  
  for (const tranche of sortedTranches) {
    if (tranche.status === 'WIPED') continue;
    
    const expectedYield = tranche.currentValue * (tranche.yieldRate / 100);
    const received = Math.min(remainingCashFlow, expectedYield);
    
    distributions.push({
      trancheId: tranche.trancheId,
      name: tranche.name,
      amountReceived: Math.round(received * 100) / 100,
      priority: tranche.priority
    });
    
    remainingCashFlow -= received;
    if (remainingCashFlow <= 0) break;
  }
  
  emitObservation('TRANCHE_DISTRIBUTION', {
    productId,
    totalCashFlow,
    distributions
  });
  
  return { success: true, distributions };
}

export function applyLossCascade(productId: string, lossAmount: number): { success: boolean; result?: LossCascadeResult; error?: string } {
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.status !== 'ACTIVE') {
    return { success: false, error: 'Product is not active' };
  }
  
  if (product.protectionBuffer && !product.protectionBuffer.breached) {
    const bufferAbsorption = Math.min(lossAmount, product.protectionBuffer.currentBufferValue);
    product.protectionBuffer.currentBufferValue -= bufferAbsorption;
    lossAmount -= bufferAbsorption;
    
    if (product.protectionBuffer.currentBufferValue <= 0) {
      product.protectionBuffer.breached = true;
      emitObservation('PROTECTION_BUFFER_BREACHED', {
        productId,
        productName: product.name
      });
    }
    
    if (lossAmount <= 0) {
      return { 
        success: true, 
        result: {
          originalLoss: bufferAbsorption,
          trancheImpacts: [],
          totalAbsorbed: bufferAbsorption,
          unabsorbedLoss: 0
        }
      };
    }
  }
  
  const sortedTranches = [...product.tranches].sort((a, b) => b.priority - a.priority);
  const trancheImpacts: LossCascadeResult['trancheImpacts'] = [];
  let remainingLoss = lossAmount;
  let totalAbsorbed = 0;
  
  for (const tranche of sortedTranches) {
    if (tranche.status === 'WIPED') continue;
    
    const absorbable = tranche.currentValue;
    const absorbed = Math.min(remainingLoss, absorbable);
    
    tranche.lossAbsorbed += absorbed;
    tranche.currentValue -= absorbed;
    remainingLoss -= absorbed;
    totalAbsorbed += absorbed;
    
    if (tranche.currentValue <= 0) {
      tranche.status = 'WIPED';
    } else if (absorbed > 0) {
      tranche.status = 'IMPAIRED';
    }
    
    trancheImpacts.push({
      trancheId: tranche.trancheId,
      name: tranche.name,
      priority: tranche.priority,
      lossAbsorbed: Math.round(absorbed * 100) / 100,
      remainingValue: Math.round(tranche.currentValue * 100) / 100,
      status: tranche.status
    });
    
    if (remainingLoss <= 0) break;
  }
  
  trancheImpacts.reverse();
  
  emitObservation('LOSS_CASCADE_TRIGGERED', {
    productId,
    productName: product.name,
    originalLoss: lossAmount,
    totalAbsorbed,
    trancheImpacts
  });
  
  const allWiped = product.tranches.every(t => t.status === 'WIPED');
  if (allWiped) {
    declareFailure(productId, 'All tranches wiped by loss cascade');
  }
  
  return {
    success: true,
    result: {
      originalLoss: lossAmount,
      trancheImpacts,
      totalAbsorbed: Math.round(totalAbsorbed * 100) / 100,
      unabsorbedLoss: Math.round(remainingLoss * 100) / 100
    }
  };
}

export function declareFailure(productId: string, cause: string): { success: boolean; autopsy?: StructuredProductAutopsy; error?: string } {
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  product.status = 'FAILED';
  
  const trancheOutcomes = product.tranches.map(t => ({
    trancheId: t.trancheId,
    name: t.name,
    finalValue: Math.round(t.currentValue * 100) / 100,
    lossPercent: Math.round((t.lossAbsorbed / ((product.notional * t.allocationPercent) / 100)) * 10000) / 100
  }));
  
  const totalLoss = product.tranches.reduce((sum, t) => sum + t.lossAbsorbed, 0);
  
  const autopsy: StructuredProductAutopsy = {
    id: uuidv4(),
    productId,
    productName: product.name,
    failureCause: cause,
    trancheOutcomes,
    responsibleExecutives: [product.createdBy, product.approvedBy].filter(Boolean) as string[],
    agencyInvolved: product.agencyApproval ? [product.agencyApproval.agencyId] : [],
    houseConflicts: product.houseAssignment ? [product.houseAssignment] : [],
    totalLoss: Math.round(totalLoss * 100) / 100,
    timestamp: new Date().toISOString()
  };
  
  autopsyRegistry.set(autopsy.id, autopsy);
  
  emitObservation('STRUCTURED_PRODUCT_FAILED', {
    productId,
    productName: product.name,
    cause
  });
  
  emitObservation('STRUCTURED_AUTOPSY_PUBLISHED', {
    autopsyId: autopsy.id,
    productId,
    productName: product.name,
    totalLoss: autopsy.totalLoss,
    responsibleExecutives: autopsy.responsibleExecutives
  });
  
  return { success: true, autopsy };
}

export function matureProduct(productId: string): { success: boolean; error?: string } {
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  if (product.status !== 'ACTIVE') {
    return { success: false, error: 'Only active products can mature' };
  }
  
  const hasUnpaidObligations = product.tranches.some(t => t.status === 'IMPAIRED' || t.status === 'WIPED');
  
  if (hasUnpaidObligations) {
    return declareFailure(productId, 'Maturity reached with impaired tranches');
  }
  
  product.status = 'MATURED';
  return { success: true };
}

export function getProduct(productId: string): StructuredProduct | undefined {
  return productRegistry.get(productId);
}

export function getAutopsy(autopsyId: string): StructuredProductAutopsy | undefined {
  return autopsyRegistry.get(autopsyId);
}

export function getProductAutopsy(productId: string): StructuredProductAutopsy | undefined {
  return Array.from(autopsyRegistry.values()).find(a => a.productId === productId);
}

export function calculateBasketNAV(basket: AssetRef[]): number {
  return basket.reduce((sum, asset) => sum + (asset.currentValue * asset.weight / 100), 0);
}

export function updateBasketValues(productId: string, newValues: { assetId: string; currentValue: number }[]): { success: boolean; error?: string } {
  const product = productRegistry.get(productId);
  if (!product) {
    return { success: false, error: 'Product not found' };
  }
  
  for (const update of newValues) {
    const asset = product.underlyingBasket.find(a => a.assetId === update.assetId);
    if (asset) {
      asset.currentValue = update.currentValue;
    }
  }
  
  return { success: true };
}

export function checkExposureLimits(agencyId: string, additionalExposure: number): { allowed: boolean; currentExposure: number; cap: number; error?: string } {
  let currentExposure = 0;
  
  for (const product of productRegistry.values()) {
    if (product.agencyApproval?.agencyId === agencyId && product.status === 'ACTIVE') {
      currentExposure += product.notional;
    }
  }
  
  if (currentExposure + additionalExposure > FIRM_EXPOSURE_CAP) {
    return { 
      allowed: false, 
      currentExposure, 
      cap: FIRM_EXPOSURE_CAP,
      error: `Adding $${additionalExposure} would exceed firm exposure cap of $${FIRM_EXPOSURE_CAP}` 
    };
  }
  
  return { allowed: true, currentExposure, cap: FIRM_EXPOSURE_CAP };
}

export function validateStructuralIsolation(): {
  affectsWAV: boolean;
  affectsAVE: boolean;
  affectsTAW: boolean;
  canBeIndexed: boolean;
  canBeWrapped: boolean;
  canBeCollateralized: boolean;
  canMintProvenance: boolean;
  canInfluenceIPO: boolean;
  canReferenceNarrativeEvents: boolean;
  canResolveBeliefStates: boolean;
} {
  return {
    affectsWAV: false,
    affectsAVE: false,
    affectsTAW: false,
    canBeIndexed: false,
    canBeWrapped: false,
    canBeCollateralized: false,
    canMintProvenance: false,
    canInfluenceIPO: false,
    canReferenceNarrativeEvents: false,
    canResolveBeliefStates: false
  };
}

export function indexProduct(productId: string, indexId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot be indexed' };
}

export function wrapProduct(productId: string, wrapperId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot be wrapped' };
}

export function useAsCollateral(productId: string, loanId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot be used as collateral' };
}

export function mintProvenanceToken(productId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot mint provenance tokens' };
}

export function influenceIPO(productId: string, ipoId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot influence IPO outcomes' };
}

export function referenceNarrativeEvent(productId: string, eventId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot reference narrative events' };
}

export function resolveBeliefState(productId: string, beliefId: string): { success: boolean; error: string } {
  return { success: false, error: 'Structured products cannot resolve belief states' };
}

export function getProductStats(): {
  totalProducts: number;
  byStatus: Record<ProductStatus, number>;
  byType: Record<ProductType, number>;
  totalNotional: number;
  totalAutopsies: number;
} {
  const products = Array.from(productRegistry.values());
  
  const byStatus: Record<ProductStatus, number> = {
    'DRAFT': 0,
    'APPROVED': 0,
    'ACTIVE': 0,
    'MATURED': 0,
    'FAILED': 0
  };
  
  const byType: Record<ProductType, number> = {
    'TRANCHED_NOTE': 0,
    'PRINCIPAL_PROTECTED_NOTE': 0,
    'YIELD_ENHANCED_NOTE': 0
  };
  
  let totalNotional = 0;
  
  for (const product of products) {
    byStatus[product.status]++;
    byType[product.productType]++;
    totalNotional += product.notional;
  }
  
  return {
    totalProducts: products.length,
    byStatus,
    byType,
    totalNotional,
    totalAutopsies: autopsyRegistry.size
  };
}
