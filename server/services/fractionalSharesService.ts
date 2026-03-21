import { record } from './observation/stenographer';

export type FractionalAssetType = 'EQUITY' | 'REIT' | 'ETF' | 'INDEX_FUND' | 'MUTUAL_FUND';

export interface FractionalPosition {
  id: string;
  underlyingAssetId: string;
  underlyingAssetType: FractionalAssetType;
  quantity: number;
  costBasis: number;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FractionalTradeResult {
  success: boolean;
  position?: FractionalPosition;
  error?: string;
  proceeds?: number;
}

export interface YieldDistributionResult {
  success: boolean;
  amount?: number;
  error?: string;
}

const MAX_PRECISION = 6;
const MIN_TRADABLE_UNIT = 0.000001;

const positionRegistry = new Map<string, FractionalPosition>();
const positionsByOwner = new Map<string, Set<string>>();
const positionsByAsset = new Map<string, Set<string>>();
const assetTotalSupply = new Map<string, number>();

export function resetFractionalSharesRegistry(): void {
  positionRegistry.clear();
  positionsByOwner.clear();
  positionsByAsset.clear();
  assetTotalSupply.clear();
}

export function bankersRound(value: number, decimals: number = MAX_PRECISION): number {
  const multiplier = Math.pow(10, decimals);
  const shifted = value * multiplier;
  const floored = Math.floor(shifted);
  const decimal = shifted - floored;
  
  const epsilon = 1e-9;
  const isHalf = Math.abs(decimal - 0.5) < epsilon;
  
  if (isHalf) {
    return (floored % 2 === 0 ? floored : floored + 1) / multiplier;
  }
  return Math.round(shifted) / multiplier;
}

export function validatePrecision(quantity: number): { valid: boolean; error?: string } {
  if (quantity < 0) {
    return { valid: false, error: 'Quantity cannot be negative' };
  }
  if (quantity < MIN_TRADABLE_UNIT && quantity !== 0) {
    return { valid: false, error: `Minimum tradable unit is ${MIN_TRADABLE_UNIT}` };
  }
  
  const decimalPlaces = (quantity.toString().split('.')[1] || '').length;
  if (decimalPlaces > MAX_PRECISION) {
    return { valid: false, error: `Maximum precision is ${MAX_PRECISION} decimal places` };
  }
  
  return { valid: true };
}

export function setAssetTotalSupply(assetId: string, totalSupply: number): void {
  assetTotalSupply.set(assetId, totalSupply);
}

export function getAssetTotalSupply(assetId: string): number {
  return assetTotalSupply.get(assetId) || 0;
}

export function getTotalFractionalOwnership(assetId: string): number {
  const positionIds = positionsByAsset.get(assetId);
  if (!positionIds) return 0;
  
  let total = 0;
  for (const posId of positionIds) {
    const pos = positionRegistry.get(posId);
    if (pos) {
      total += pos.quantity;
    }
  }
  return bankersRound(total);
}

export function validateOwnershipInvariant(assetId: string): { valid: boolean; error?: string } {
  const totalFractional = getTotalFractionalOwnership(assetId);
  const totalSupply = getAssetTotalSupply(assetId);
  
  if (totalSupply > 0 && totalFractional > totalSupply) {
    return { valid: false, error: `Fractional ownership (${totalFractional}) exceeds total supply (${totalSupply})` };
  }
  return { valid: true };
}

export function buyFractionalPosition(
  ownerId: string,
  underlyingAssetId: string,
  underlyingAssetType: FractionalAssetType,
  quantity: number,
  pricePerUnit: number
): FractionalTradeResult {
  const precisionCheck = validatePrecision(quantity);
  if (!precisionCheck.valid) {
    return { success: false, error: precisionCheck.error };
  }
  
  if (pricePerUnit <= 0) {
    return { success: false, error: 'Price per unit must be positive' };
  }
  
  const roundedQuantity = bankersRound(quantity);
  const totalCost = bankersRound(roundedQuantity * pricePerUnit, 2);
  
  const existingPositionId = findExistingPosition(ownerId, underlyingAssetId);
  
  if (existingPositionId) {
    const existing = positionRegistry.get(existingPositionId)!;
    const newQuantity = bankersRound(existing.quantity + roundedQuantity);
    const newCostBasis = bankersRound(existing.costBasis + totalCost, 2);
    
    const ownershipCheck = simulateOwnershipChange(underlyingAssetId, roundedQuantity);
    if (!ownershipCheck.valid) {
      return { success: false, error: ownershipCheck.error };
    }
    
    existing.quantity = newQuantity;
    existing.costBasis = newCostBasis;
    existing.updatedAt = new Date();
    
    record('FRACTIONAL', 'FRACTIONAL_POSITION_UPDATED', `Position ${existingPositionId}. Added ${roundedQuantity}. New total: ${newQuantity}.`);
    
    return { success: true, position: existing };
  }
  
  const ownershipCheck = simulateOwnershipChange(underlyingAssetId, roundedQuantity);
  if (!ownershipCheck.valid) {
    return { success: false, error: ownershipCheck.error };
  }
  
  const positionId = `FRAC-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const position: FractionalPosition = {
    id: positionId,
    underlyingAssetId,
    underlyingAssetType,
    quantity: roundedQuantity,
    costBasis: totalCost,
    ownerId,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  positionRegistry.set(positionId, position);
  
  if (!positionsByOwner.has(ownerId)) {
    positionsByOwner.set(ownerId, new Set());
  }
  positionsByOwner.get(ownerId)!.add(positionId);
  
  if (!positionsByAsset.has(underlyingAssetId)) {
    positionsByAsset.set(underlyingAssetId, new Set());
  }
  positionsByAsset.get(underlyingAssetId)!.add(positionId);
  
  record('FRACTIONAL', 'FRACTIONAL_POSITION_CREATED', `Position ${positionId}. Owner: ${ownerId}. Asset: ${underlyingAssetId}. Quantity: ${roundedQuantity}.`);
  
  return { success: true, position };
}

export function sellFractionalPosition(
  ownerId: string,
  underlyingAssetId: string,
  quantity: number,
  pricePerUnit: number
): FractionalTradeResult {
  const precisionCheck = validatePrecision(quantity);
  if (!precisionCheck.valid) {
    return { success: false, error: precisionCheck.error };
  }
  
  if (pricePerUnit <= 0) {
    return { success: false, error: 'Price per unit must be positive' };
  }
  
  const existingPositionId = findExistingPosition(ownerId, underlyingAssetId);
  if (!existingPositionId) {
    return { success: false, error: 'No position found for this asset' };
  }
  
  const existing = positionRegistry.get(existingPositionId)!;
  const roundedQuantity = bankersRound(quantity);
  
  if (roundedQuantity > existing.quantity) {
    return { success: false, error: `Insufficient quantity. Have: ${existing.quantity}, Want to sell: ${roundedQuantity}` };
  }
  
  const proceeds = bankersRound(roundedQuantity * pricePerUnit, 2);
  const costBasisReduction = bankersRound((roundedQuantity / existing.quantity) * existing.costBasis, 2);
  
  if (roundedQuantity === existing.quantity) {
    positionRegistry.delete(existingPositionId);
    positionsByOwner.get(ownerId)?.delete(existingPositionId);
    positionsByAsset.get(underlyingAssetId)?.delete(existingPositionId);
    
    record('FRACTIONAL', 'FRACTIONAL_POSITION_CLOSED', `Position ${existingPositionId}. Owner: ${ownerId}. Asset: ${underlyingAssetId}. Proceeds: ${proceeds}.`);
    
    return { success: true, proceeds };
  }
  
  existing.quantity = bankersRound(existing.quantity - roundedQuantity);
  existing.costBasis = bankersRound(existing.costBasis - costBasisReduction, 2);
  existing.updatedAt = new Date();
  
  record('FRACTIONAL', 'FRACTIONAL_POSITION_UPDATED', `Position ${existingPositionId}. Sold ${roundedQuantity}. Remaining: ${existing.quantity}.`);
  
  return { success: true, position: existing, proceeds };
}

export function distributeYieldToFractionalHolders(
  assetId: string,
  yieldPerShare: number
): { distributions: YieldDistributionResult[]; totalDistributed: number } {
  const positionIds = positionsByAsset.get(assetId);
  if (!positionIds || positionIds.size === 0) {
    return { distributions: [], totalDistributed: 0 };
  }
  
  const distributions: YieldDistributionResult[] = [];
  let totalDistributed = 0;
  
  for (const posId of positionIds) {
    const pos = positionRegistry.get(posId);
    if (pos) {
      const yieldAmount = bankersRound(pos.quantity * yieldPerShare, 2);
      distributions.push({ success: true, amount: yieldAmount });
      totalDistributed += yieldAmount;
    }
  }
  
  return { distributions, totalDistributed: bankersRound(totalDistributed, 2) };
}

export function applyStockSplit(
  assetId: string,
  splitRatio: number
): { success: boolean; positionsUpdated: number } {
  if (splitRatio <= 0) {
    return { success: false, positionsUpdated: 0 };
  }
  
  const positionIds = positionsByAsset.get(assetId);
  if (!positionIds) {
    return { success: true, positionsUpdated: 0 };
  }
  
  let updated = 0;
  for (const posId of positionIds) {
    const pos = positionRegistry.get(posId);
    if (pos) {
      pos.quantity = bankersRound(pos.quantity * splitRatio);
      pos.updatedAt = new Date();
      updated++;
    }
  }
  
  const currentSupply = assetTotalSupply.get(assetId) || 0;
  if (currentSupply > 0) {
    assetTotalSupply.set(assetId, currentSupply * splitRatio);
  }
  
  return { success: true, positionsUpdated: updated };
}

export function liquidatePositionsForFailedAsset(
  assetId: string
): { success: boolean; positionsLiquidated: number; totalLoss: number } {
  const positionIds = positionsByAsset.get(assetId);
  if (!positionIds) {
    return { success: true, positionsLiquidated: 0, totalLoss: 0 };
  }
  
  let liquidated = 0;
  let totalLoss = 0;
  
  const idsToRemove = Array.from(positionIds);
  for (const posId of idsToRemove) {
    const pos = positionRegistry.get(posId);
    if (pos) {
      totalLoss += pos.costBasis;
      
      positionRegistry.delete(posId);
      positionsByOwner.get(pos.ownerId)?.delete(posId);
      
      record('FRACTIONAL', 'FRACTIONAL_POSITION_CLOSED', `Position ${posId}. Owner: ${pos.ownerId}. Asset: ${assetId}. Liquidated due to asset failure. Loss: ${pos.costBasis}.`);
      
      liquidated++;
    }
  }
  
  positionsByAsset.delete(assetId);
  
  return { success: true, positionsLiquidated: liquidated, totalLoss: bankersRound(totalLoss, 2) };
}

export function getPosition(positionId: string): FractionalPosition | undefined {
  return positionRegistry.get(positionId);
}

export function getPositionsByOwner(ownerId: string): FractionalPosition[] {
  const positionIds = positionsByOwner.get(ownerId);
  if (!positionIds) return [];
  
  const positions: FractionalPosition[] = [];
  for (const posId of positionIds) {
    const pos = positionRegistry.get(posId);
    if (pos) positions.push(pos);
  }
  return positions;
}

export function getPositionsByAsset(assetId: string): FractionalPosition[] {
  const positionIds = positionsByAsset.get(assetId);
  if (!positionIds) return [];
  
  const positions: FractionalPosition[] = [];
  for (const posId of positionIds) {
    const pos = positionRegistry.get(posId);
    if (pos) positions.push(pos);
  }
  return positions;
}

export function calculatePositionValue(position: FractionalPosition, currentPricePerUnit: number): number {
  return bankersRound(position.quantity * currentPricePerUnit, 2);
}

export function calculateUnrealizedGain(position: FractionalPosition, currentPricePerUnit: number): number {
  const currentValue = calculatePositionValue(position, currentPricePerUnit);
  return bankersRound(currentValue - position.costBasis, 2);
}

export function validateStructuralIsolation(): {
  canAffectPricing: boolean;
  canAffectGovernance: boolean;
  canBeLeveraged: boolean;
  canBeMargined: boolean;
  canBeCollateralized: boolean;
  canBeShorted: boolean;
} {
  return {
    canAffectPricing: false,
    canAffectGovernance: false,
    canBeLeveraged: false,
    canBeMargined: false,
    canBeCollateralized: false,
    canBeShorted: false
  };
}

export function hasGovernanceRights(positionId: string): boolean {
  return false;
}

export function getVotingPower(positionId: string): number {
  return 0;
}

export function canParticipateInMandate(positionId: string): boolean {
  return false;
}

export function canInfluenceSyndicate(positionId: string): boolean {
  return false;
}

export function canAffectCharter(positionId: string): boolean {
  return false;
}

function findExistingPosition(ownerId: string, assetId: string): string | null {
  const ownerPositions = positionsByOwner.get(ownerId);
  if (!ownerPositions) return null;
  
  for (const posId of ownerPositions) {
    const pos = positionRegistry.get(posId);
    if (pos && pos.underlyingAssetId === assetId) {
      return posId;
    }
  }
  return null;
}

function simulateOwnershipChange(assetId: string, additionalQuantity: number): { valid: boolean; error?: string } {
  const totalSupply = getAssetTotalSupply(assetId);
  if (totalSupply === 0) {
    return { valid: true };
  }
  
  const currentTotal = getTotalFractionalOwnership(assetId);
  const newTotal = bankersRound(currentTotal + additionalQuantity);
  
  if (newTotal > totalSupply) {
    return { valid: false, error: `Purchase would exceed total supply. Current: ${currentTotal}, Adding: ${additionalQuantity}, Supply: ${totalSupply}` };
  }
  
  return { valid: true };
}

export function verifyNoRoundingLeakage(trades: { quantity: number; price: number }[]): { balanced: boolean; residual: number } {
  let totalValue = 0;
  let recalculatedValue = 0;
  
  for (const trade of trades) {
    const roundedQty = bankersRound(trade.quantity);
    const roundedPrice = bankersRound(trade.price, 2);
    totalValue += trade.quantity * trade.price;
    recalculatedValue += roundedQty * roundedPrice;
  }
  
  const residual = Math.abs(bankersRound(totalValue, 2) - bankersRound(recalculatedValue, 2));
  
  return {
    balanced: residual < 0.01,
    residual: bankersRound(residual, 6)
  };
}
