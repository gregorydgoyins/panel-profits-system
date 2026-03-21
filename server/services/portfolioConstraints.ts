/**
 * Portfolio Constraints Service
 * 
 * PURPOSE: Prevent users from turning bonds into leverage or hiding risk
 * 
 * This layer enforces:
 * - ≤50% bond exposure per portfolio
 * - Bond risk weighting in portfolio risk score
 * - Forced rebalance rules (sell bonds if cap breached)
 * - Coupon income handling (cash only, no auto-compounding)
 * 
 * LOCKED: No pricing logic here. This is pure governance.
 */

export interface PortfolioHolding {
  assetId: string;
  assetType: 'equity' | 'bond' | 'etf' | 'cash';
  quantity: number;
  currentValue: number;
  riskWeight: number;
}

export interface PortfolioState {
  portfolioId: string;
  userId: string;
  holdings: PortfolioHolding[];
  cashBalance: number;
  pendingCoupons: number;
  lastRebalanceCheck: Date;
}

export interface PortfolioMetrics {
  totalValue: number;
  bondValue: number;
  equityValue: number;
  cashValue: number;
  bondExposure: number;
  riskScore: number;
  rebalanceRequired: boolean;
  rebalanceReason?: string;
}

export interface CouponPayment {
  bondId: string;
  amount: number;
  paymentDate: Date;
  destination: 'cash';
}

export interface RebalanceAction {
  type: 'sell_bond' | 'warning';
  assetId: string;
  currentExposure: number;
  targetExposure: number;
  suggestedSaleAmount: number;
  reason: string;
}

export const PORTFOLIO_LIMITS = {
  MAX_BOND_EXPOSURE: 0.50,
  REBALANCE_THRESHOLD: 0.55,
  GRACE_PERIOD_DAYS: 3,
  BOND_BASE_RISK_WEIGHT: 0.3,
  EQUITY_BASE_RISK_WEIGHT: 1.0,
  CASH_RISK_WEIGHT: 0.0,
  ETF_BASE_RISK_WEIGHT: 0.7,
  COUPON_DESTINATION: 'cash' as const,
} as const;

export function calculatePortfolioMetrics(portfolio: PortfolioState): PortfolioMetrics {
  const bondHoldings = portfolio.holdings.filter(h => h.assetType === 'bond');
  const equityHoldings = portfolio.holdings.filter(h => h.assetType === 'equity');
  const etfHoldings = portfolio.holdings.filter(h => h.assetType === 'etf');
  
  const bondValue = bondHoldings.reduce((sum, h) => sum + h.currentValue, 0);
  const equityValue = equityHoldings.reduce((sum, h) => sum + h.currentValue, 0);
  const etfValue = etfHoldings.reduce((sum, h) => sum + h.currentValue, 0);
  const cashValue = portfolio.cashBalance + portfolio.pendingCoupons;
  
  const totalValue = bondValue + equityValue + etfValue + cashValue;
  const bondExposure = totalValue > 0 ? bondValue / totalValue : 0;
  
  const weightedBondRisk = bondHoldings.reduce((sum, h) => 
    sum + (h.currentValue * h.riskWeight * PORTFOLIO_LIMITS.BOND_BASE_RISK_WEIGHT), 0);
  const weightedEquityRisk = equityHoldings.reduce((sum, h) => 
    sum + (h.currentValue * h.riskWeight * PORTFOLIO_LIMITS.EQUITY_BASE_RISK_WEIGHT), 0);
  const weightedEtfRisk = etfHoldings.reduce((sum, h) => 
    sum + (h.currentValue * h.riskWeight * PORTFOLIO_LIMITS.ETF_BASE_RISK_WEIGHT), 0);
  
  const totalWeightedRisk = weightedBondRisk + weightedEquityRisk + weightedEtfRisk;
  const riskScore = totalValue > 0 ? totalWeightedRisk / totalValue : 0;
  
  const rebalanceRequired = bondExposure > PORTFOLIO_LIMITS.REBALANCE_THRESHOLD;
  
  return {
    totalValue,
    bondValue,
    equityValue,
    cashValue,
    bondExposure,
    riskScore,
    rebalanceRequired,
    rebalanceReason: rebalanceRequired 
      ? `Bond exposure ${(bondExposure * 100).toFixed(1)}% exceeds threshold ${(PORTFOLIO_LIMITS.REBALANCE_THRESHOLD * 100)}%`
      : undefined
  };
}

export function checkBondPurchaseAllowed(
  portfolio: PortfolioState,
  purchaseValue: number
): { allowed: boolean; reason: string; maxAllowedPurchase: number } {
  const metrics = calculatePortfolioMetrics(portfolio);
  const newTotalValue = metrics.totalValue + purchaseValue;
  const newBondValue = metrics.bondValue + purchaseValue;
  const projectedExposure = newBondValue / newTotalValue;
  
  if (projectedExposure > PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE) {
    const maxBondValue = newTotalValue * PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE;
    const maxAllowedPurchase = Math.max(0, maxBondValue - metrics.bondValue);
    
    return {
      allowed: false,
      reason: `Purchase would bring bond exposure to ${(projectedExposure * 100).toFixed(1)}%, exceeding ${(PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE * 100)}% limit`,
      maxAllowedPurchase
    };
  }
  
  return {
    allowed: true,
    reason: 'Purchase within portfolio limits',
    maxAllowedPurchase: purchaseValue
  };
}

export function getRebalanceActions(portfolio: PortfolioState): RebalanceAction[] {
  const metrics = calculatePortfolioMetrics(portfolio);
  
  if (!metrics.rebalanceRequired) {
    return [];
  }
  
  const actions: RebalanceAction[] = [];
  const targetBondValue = metrics.totalValue * PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE;
  const excessBondValue = metrics.bondValue - targetBondValue;
  
  const bondHoldings = portfolio.holdings
    .filter(h => h.assetType === 'bond')
    .sort((a, b) => b.riskWeight - a.riskWeight);
  
  let remainingExcess = excessBondValue;
  
  for (const holding of bondHoldings) {
    if (remainingExcess <= 0) break;
    
    const saleAmount = Math.min(holding.currentValue, remainingExcess);
    
    actions.push({
      type: 'sell_bond',
      assetId: holding.assetId,
      currentExposure: metrics.bondExposure,
      targetExposure: PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE,
      suggestedSaleAmount: saleAmount,
      reason: `Reduce bond exposure from ${(metrics.bondExposure * 100).toFixed(1)}% to ${(PORTFOLIO_LIMITS.MAX_BOND_EXPOSURE * 100)}%`
    });
    
    remainingExcess -= saleAmount;
  }
  
  return actions;
}

export function processCouponPayment(
  portfolio: PortfolioState,
  payment: CouponPayment
): PortfolioState {
  return {
    ...portfolio,
    cashBalance: portfolio.cashBalance + payment.amount,
    pendingCoupons: 0
  };
}

export function canAutoReinvestCoupons(): false {
  return false;
}

export function getBondRiskWeight(
  yearsToMaturity: number,
  yieldSpread: number,
  issuerShockCount: number
): number {
  let baseWeight = 1.0;
  
  if (yearsToMaturity <= 2) {
    baseWeight *= 0.7;
  } else if (yearsToMaturity <= 5) {
    baseWeight *= 0.85;
  } else if (yearsToMaturity > 10) {
    baseWeight *= 1.2;
  }
  
  if (yieldSpread > 0.05) {
    baseWeight *= 1.3;
  } else if (yieldSpread > 0.03) {
    baseWeight *= 1.15;
  }
  
  if (issuerShockCount >= 2) {
    baseWeight *= 1.5;
  } else if (issuerShockCount === 1) {
    baseWeight *= 1.2;
  }
  
  return Math.min(2.0, Math.max(0.3, baseWeight));
}

export function createEmptyPortfolio(portfolioId: string, userId: string): PortfolioState {
  return {
    portfolioId,
    userId,
    holdings: [],
    cashBalance: 0,
    pendingCoupons: 0,
    lastRebalanceCheck: new Date()
  };
}

export function addHolding(
  portfolio: PortfolioState,
  holding: PortfolioHolding
): PortfolioState {
  const existingIndex = portfolio.holdings.findIndex(h => h.assetId === holding.assetId);
  
  if (existingIndex >= 0) {
    const updated = [...portfolio.holdings];
    updated[existingIndex] = {
      ...updated[existingIndex],
      quantity: updated[existingIndex].quantity + holding.quantity,
      currentValue: updated[existingIndex].currentValue + holding.currentValue
    };
    return { ...portfolio, holdings: updated };
  }
  
  return {
    ...portfolio,
    holdings: [...portfolio.holdings, holding]
  };
}
