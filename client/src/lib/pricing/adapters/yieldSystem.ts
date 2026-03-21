export interface YieldContext {
  assetId: string;
  assetType: string;
  tickerVelocity: number;
  appearanceRate: number;
  franchiseStrength: number;
  currentPrice: number;
  sharesHeld: number;
}

export interface YieldResult {
  annualYield: number;
  quarterlyDividend: number;
  yieldPercentage: number;
  breakdown: {
    velocityContribution: number;
    appearanceContribution: number;
    franchiseContribution: number;
  };
}

const BASE_YIELD_RATE = 0.02;
const VELOCITY_WEIGHT = 0.4;
const APPEARANCE_WEIGHT = 0.35;
const FRANCHISE_WEIGHT = 0.25;

export function calculateYield(ctx: YieldContext): YieldResult {
  const velocityFactor = Math.min(ctx.tickerVelocity / 100, 1.0);
  const appearanceFactor = Math.min(ctx.appearanceRate / 50, 1.0);
  const franchiseFactor = Math.min(ctx.franchiseStrength / 100, 1.0);
  
  const velocityContribution = velocityFactor * VELOCITY_WEIGHT;
  const appearanceContribution = appearanceFactor * APPEARANCE_WEIGHT;
  const franchiseContribution = franchiseFactor * FRANCHISE_WEIGHT;
  
  const compositeYieldFactor = velocityContribution + appearanceContribution + franchiseContribution;
  
  const yieldPercentage = BASE_YIELD_RATE * (1 + compositeYieldFactor * 3);
  
  const positionValue = ctx.currentPrice * ctx.sharesHeld;
  const annualYield = positionValue * yieldPercentage;
  const quarterlyDividend = annualYield / 4;
  
  return {
    annualYield: Math.round(annualYield * 100) / 100,
    quarterlyDividend: Math.round(quarterlyDividend * 100) / 100,
    yieldPercentage: Math.round(yieldPercentage * 10000) / 100,
    breakdown: {
      velocityContribution: Math.round(velocityContribution * 1000) / 1000,
      appearanceContribution: Math.round(appearanceContribution * 1000) / 1000,
      franchiseContribution: Math.round(franchiseContribution * 1000) / 1000,
    },
  };
}

export interface DividendSchedule {
  assetId: string;
  exDividendDate: Date;
  paymentDate: Date;
  dividendAmount: number;
  yieldAtDeclaration: number;
}

export function generateDividendSchedule(
  ctx: YieldContext,
  quarters: number = 4
): DividendSchedule[] {
  const yieldResult = calculateYield(ctx);
  const schedules: DividendSchedule[] = [];
  
  const now = new Date();
  
  for (let i = 0; i < quarters; i++) {
    const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + i * 3, 1);
    const exDividendDate = new Date(quarterStart);
    exDividendDate.setDate(15);
    
    const paymentDate = new Date(quarterStart);
    paymentDate.setMonth(paymentDate.getMonth() + 1);
    paymentDate.setDate(1);
    
    schedules.push({
      assetId: ctx.assetId,
      exDividendDate,
      paymentDate,
      dividendAmount: yieldResult.quarterlyDividend,
      yieldAtDeclaration: yieldResult.yieldPercentage,
    });
  }
  
  return schedules;
}

export function calculateDividendPerShare(
  quarterlyDividend: number,
  sharesOutstanding: number
): number {
  if (sharesOutstanding <= 0) return 0;
  return Math.round((quarterlyDividend / sharesOutstanding) * 10000) / 10000;
}
