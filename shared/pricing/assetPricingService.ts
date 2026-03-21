import pricingConfig from './pricing_config.json';
import { 
  calculateClassADerivativeIndex, 
  calculateTeamDerivativeIndex,
  calculateCreatorIndex
} from './thematicDerivativeEngine.js';
import {
  calculateETFNav,
  calculateMutualFundNav,
  calculateIndexFundNav,
  calculateREITValue
} from './pooledVehicleEngine.js';
import {
  calculateBondPrice,
  calculateTreasuryPrice
} from './debtInstrumentEngine.js';
import {
  calculateOptionPrice,
  calculateFuturePrice
} from './optionsFuturesEngine.js';
import {
  calculateCommodityPrice,
  calculateCurrencyRate,
  calculateCryptoPrice,
  calculateNFTPrice,
  calculatePrivateEquityNAV,
  calculateHedgeFundNAV
} from './alternativesEngine.js';
import {
  getPublisherTFVMultiplier
} from './anchorDerivation.js';

export type AssetClass = 
  | 'equity'
  | 'derivative_character'
  | 'derivative_team'
  | 'derivative_location'
  | 'derivative_gadget'
  | 'derivative_creator'
  | 'bond'
  | 'treasury'
  | 'corporate'
  | 'municipal'
  | 'etf'
  | 'mutual_fund'
  | 'index_fund'
  | 'reit'
  | 'option'
  | 'future'
  | 'swap'
  | 'structured'
  | 'commodity'
  | 'currency'
  | 'crypto'
  | 'nft'
  | 'private_equity'
  | 'hedge_fund';

export interface PricingRequest {
  assetClass: AssetClass;
  assetId: string;
  params: Record<string, any>;
}

export interface PricingResult {
  assetId: string;
  assetClass: AssetClass;
  price: number;
  priceType: 'tsp' | 'nav' | 'index' | 'pv' | 'premium' | 'mark';
  settlementType: 'shares' | 'cash' | 'cash_pnl';
  breakdown?: Record<string, any>;
  timestamp: number;
  confidence: 'live' | 'indicative' | 'stale' | 'closed';
}

export interface EquityPricingParams {
  tfv: number;
  publisher: string;
  gradingCompany?: 'cgc' | 'pgx' | 'cbcs' | null;
  gradeState?: 'universal' | 'modified' | 'qualified' | 'signature' | null;
  gradeValue?: number;
  signatureMultipliers?: number[];
  isKey?: boolean;
}

const GRADING_CONFIG = {
  companies: (pricingConfig as any).grading_companies,
  grade_states: {
    universal: { multiplier: 1.0 },
    qualified: { multiplier: 0.6 },
    modified: { multiplier: 0.4 },
    signature: { multiplier: 1.0 }
  },
  grading_premium: (pricingConfig as any).grading?.grading_premium || 25.00,
  signature_premium: (pricingConfig as any).grading?.signature_grading_premium || 25.00,
  signature_multiplier_cap: 5.0
};
const SHARES_PER_EQUITY = (pricingConfig as any).shares?.total_shares_per_issue || 100;

if (!GRADING_CONFIG.companies) {
  throw new Error('CONSERVATION VIOLATION: Missing grading_companies in pricing_config.json');
}

export function priceEquity(params: EquityPricingParams): PricingResult {
  const {
    tfv,
    publisher,
    gradingCompany,
    gradeState,
    gradeValue = 9.8,
    signatureMultipliers = [],
    isKey = false
  } = params;

  if (tfv <= 0) {
    throw new Error('CONSERVATION VIOLATION: TFV must be positive');
  }

  const publisherMultiplier = getPublisherTFVMultiplier(publisher);
  const adjustedTFV = tfv * publisherMultiplier;

  let tsp: number;
  let breakdown: Record<string, any> = {
    baseTFV: tfv,
    publisherMultiplier,
    adjustedTFV
  };

  if (!gradingCompany || !gradeState) {
    tsp = adjustedTFV / SHARES_PER_EQUITY;
    breakdown.variant = 'raw';
    breakdown.shares = SHARES_PER_EQUITY;
  } else {
    const companyWeight = GRADING_CONFIG.companies[gradingCompany]?.weight;
    if (companyWeight === undefined) {
      throw new Error(`CONSERVATION VIOLATION: Unknown grading company: ${gradingCompany}`);
    }

    const stateMultiplier = GRADING_CONFIG.grade_states[gradeState]?.multiplier;
    if (stateMultiplier === undefined) {
      throw new Error(`CONSERVATION VIOLATION: Unknown grade state: ${gradeState}`);
    }

    const gradingPremium = GRADING_CONFIG.grading_premium || 25.00;
    const signaturePremium = signatureMultipliers.length > 0 ? (GRADING_CONFIG.signature_premium || 25.00) : 0;

    let sigMultiplier = 1.0;
    for (const mult of signatureMultipliers) {
      sigMultiplier *= mult;
    }
    sigMultiplier = Math.min(sigMultiplier, GRADING_CONFIG.signature_multiplier_cap || 5.0);

    const gradedValue = (adjustedTFV * stateMultiplier * companyWeight * sigMultiplier) / SHARES_PER_EQUITY;
    tsp = gradedValue + gradingPremium + signaturePremium;

    breakdown.variant = 'graded';
    breakdown.gradingCompany = gradingCompany;
    breakdown.gradeState = gradeState;
    breakdown.companyWeight = companyWeight;
    breakdown.stateMultiplier = stateMultiplier;
    breakdown.signatureMultiplier = sigMultiplier;
    breakdown.gradingPremium = gradingPremium;
    breakdown.signaturePremium = signaturePremium;
    breakdown.shares = SHARES_PER_EQUITY;
  }

  return {
    assetId: `equity-${publisher}-${gradingCompany || 'raw'}`,
    assetClass: 'equity',
    price: Math.max(tsp, 0.01),
    priceType: 'tsp',
    settlementType: 'shares',
    breakdown,
    timestamp: Date.now(),
    confidence: 'live'
  };
}

export function priceAsset(request: PricingRequest): PricingResult {
  const { assetClass, assetId, params } = request;

  switch (assetClass) {
    case 'equity':
      return priceEquity(params as EquityPricingParams);

    case 'derivative_character': {
      const result = calculateClassADerivativeIndex({
        ...params,
        derivativeType: 'character'
      } as any);
      return {
        assetId,
        assetClass,
        price: result.indexValue,
        priceType: 'index',
        settlementType: 'cash_pnl',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: result.relevance > 0.5 ? 'live' : result.relevance > 0.2 ? 'indicative' : 'stale'
      };
    }

    case 'derivative_team': {
      const result = calculateTeamDerivativeIndex(params as any);
      return {
        assetId,
        assetClass,
        price: result.indexValue,
        priceType: 'index',
        settlementType: 'cash_pnl',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: result.relevance > 0.5 ? 'live' : result.relevance > 0.2 ? 'indicative' : 'stale'
      };
    }

    case 'derivative_location': {
      const result = calculateClassADerivativeIndex({
        ...params,
        derivativeType: 'location'
      } as any);
      return {
        assetId,
        assetClass,
        price: result.indexValue,
        priceType: 'index',
        settlementType: 'cash_pnl',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: result.relevance > 0.5 ? 'live' : result.relevance > 0.2 ? 'indicative' : 'stale'
      };
    }

    case 'derivative_gadget': {
      const result = calculateClassADerivativeIndex({
        ...params,
        derivativeType: 'gadget'
      } as any);
      return {
        assetId,
        assetClass,
        price: result.indexValue,
        priceType: 'index',
        settlementType: 'cash_pnl',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: result.relevance > 0.5 ? 'live' : result.relevance > 0.2 ? 'indicative' : 'stale'
      };
    }

    case 'derivative_creator': {
      const creatorResult = calculateCreatorIndex(params as any);
      return {
        assetId,
        assetClass,
        price: creatorResult.indexValue,
        priceType: 'index',
        settlementType: 'cash_pnl',
        breakdown: creatorResult.breakdown,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'etf': {
      const result = calculateETFNav(params as any);
      return {
        assetId,
        assetClass,
        price: result.navPerShare,
        priceType: 'nav',
        settlementType: 'shares',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'mutual_fund': {
      const result = calculateMutualFundNav(params as any);
      return {
        assetId,
        assetClass,
        price: result.navPerShare,
        priceType: 'nav',
        settlementType: 'cash',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'index_fund': {
      const result = calculateIndexFundNav(params as any);
      return {
        assetId,
        assetClass,
        price: result.navPerShare,
        priceType: 'nav',
        settlementType: 'shares',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'reit': {
      const result = calculateREITValue(params as any);
      return {
        assetId,
        assetClass,
        price: result.navPerShare,
        priceType: 'nav',
        settlementType: 'cash',
        breakdown: result.breakdown,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'bond':
    case 'corporate':
    case 'municipal': {
      const result = calculateBondPrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'pv',
        settlementType: 'cash',
        breakdown: {
          price: result.price,
          yield: result.yield,
          duration: result.duration,
          annualCoupon: result.annualCoupon
        },
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'treasury': {
      const result = calculateTreasuryPrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'pv',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'option': {
      const result = calculateOptionPrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'premium',
        settlementType: 'cash',
        breakdown: {
          price: result.price,
          delta: result.delta,
          gamma: result.gamma,
          theta: result.theta,
          vega: result.vega,
          intrinsicValue: result.intrinsicValue,
          timeValue: result.timeValue
        },
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'future': {
      const result = calculateFuturePrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'mark',
        settlementType: 'cash',
        breakdown: {
          price: result.price,
          basis: result.basis,
          basisPercent: result.basisPercent,
          contractValue: result.contractValue
        },
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'swap':
    case 'structured': {
      return {
        assetId,
        assetClass,
        price: 0,
        priceType: 'mark',
        settlementType: 'cash',
        breakdown: { note: 'Swap/Structured pricing requires custom modeling' },
        timestamp: Date.now(),
        confidence: 'indicative'
      };
    }

    case 'commodity': {
      const result = calculateCommodityPrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'mark',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'currency': {
      const result = calculateCurrencyRate(params as any);
      return {
        assetId,
        assetClass,
        price: result.exchangeRate,
        priceType: 'mark',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    case 'crypto': {
      const result = calculateCryptoPrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'mark',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'indicative'
      };
    }

    case 'nft': {
      const result = calculateNFTPrice(params as any);
      return {
        assetId,
        assetClass,
        price: result.price,
        priceType: 'mark',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'indicative'
      };
    }

    case 'private_equity': {
      const result = calculatePrivateEquityNAV(params as any);
      return {
        assetId,
        assetClass,
        price: result.nav,
        priceType: 'nav',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'indicative'
      };
    }

    case 'hedge_fund': {
      const result = calculateHedgeFundNAV(params as any);
      return {
        assetId,
        assetClass,
        price: result.nav,
        priceType: 'nav',
        settlementType: 'cash',
        breakdown: result,
        timestamp: Date.now(),
        confidence: 'live'
      };
    }

    default:
      throw new Error(`CONSERVATION VIOLATION: Unknown asset class: ${assetClass}`);
  }
}

export function batchPriceAssets(requests: PricingRequest[]): PricingResult[] {
  return requests.map(request => priceAsset(request));
}

export function getAssetClassMetadata(assetClass: AssetClass): {
  settlementType: 'shares' | 'cash' | 'cash_pnl';
  priceType: 'tsp' | 'nav' | 'index' | 'pv' | 'premium' | 'mark';
  careerTierRequired: number;
  riskLabel: string;
} {
  const metadata: Record<AssetClass, any> = {
    equity: { settlementType: 'shares', priceType: 'tsp', careerTierRequired: 1, riskLabel: 'equity_risk' },
    derivative_character: { settlementType: 'cash_pnl', priceType: 'index', careerTierRequired: 5, riskLabel: 'narrative_volatility' },
    derivative_team: { settlementType: 'cash_pnl', priceType: 'index', careerTierRequired: 5, riskLabel: 'narrative_volatility' },
    derivative_location: { settlementType: 'cash_pnl', priceType: 'index', careerTierRequired: 5, riskLabel: 'narrative_volatility' },
    derivative_gadget: { settlementType: 'cash_pnl', priceType: 'index', careerTierRequired: 5, riskLabel: 'narrative_volatility' },
    derivative_creator: { settlementType: 'cash_pnl', priceType: 'index', careerTierRequired: 6, riskLabel: 'creator_career_risk' },
    bond: { settlementType: 'cash', priceType: 'pv', careerTierRequired: 3, riskLabel: 'credit_risk' },
    treasury: { settlementType: 'cash', priceType: 'pv', careerTierRequired: 2, riskLabel: 'interest_rate_risk' },
    corporate: { settlementType: 'cash', priceType: 'pv', careerTierRequired: 4, riskLabel: 'credit_risk' },
    municipal: { settlementType: 'cash', priceType: 'pv', careerTierRequired: 4, riskLabel: 'credit_risk' },
    etf: { settlementType: 'shares', priceType: 'nav', careerTierRequired: 3, riskLabel: 'market_risk' },
    mutual_fund: { settlementType: 'cash', priceType: 'nav', careerTierRequired: 4, riskLabel: 'market_risk' },
    index_fund: { settlementType: 'shares', priceType: 'nav', careerTierRequired: 2, riskLabel: 'market_risk' },
    reit: { settlementType: 'cash', priceType: 'nav', careerTierRequired: 5, riskLabel: 'real_estate_risk' },
    option: { settlementType: 'cash', priceType: 'premium', careerTierRequired: 5, riskLabel: 'leverage_risk' },
    future: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 5, riskLabel: 'leverage_risk' },
    swap: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 6, riskLabel: 'counterparty_risk' },
    structured: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 7, riskLabel: 'complex_risk' },
    commodity: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 4, riskLabel: 'commodity_risk' },
    currency: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 3, riskLabel: 'fx_risk' },
    crypto: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 5, riskLabel: 'crypto_risk' },
    nft: { settlementType: 'cash', priceType: 'mark', careerTierRequired: 6, riskLabel: 'illiquidity_risk' },
    private_equity: { settlementType: 'cash', priceType: 'nav', careerTierRequired: 7, riskLabel: 'illiquidity_risk' },
    hedge_fund: { settlementType: 'cash', priceType: 'nav', careerTierRequired: 7, riskLabel: 'strategy_risk' }
  };

  const result = metadata[assetClass];
  if (!result) {
    throw new Error(`CONSERVATION VIOLATION: Unknown asset class: ${assetClass}`);
  }
  return result;
}

export function getAvailableAssetClasses(careerTier: number): AssetClass[] {
  const allClasses: AssetClass[] = [
    'equity', 'derivative_character', 'derivative_team', 'derivative_location',
    'derivative_gadget', 'derivative_creator', 'bond', 'treasury', 'corporate',
    'municipal', 'etf', 'mutual_fund', 'index_fund', 'reit', 'option', 'future',
    'swap', 'structured', 'commodity', 'currency', 'crypto', 'nft',
    'private_equity', 'hedge_fund'
  ];

  return allClasses.filter(ac => {
    const metadata = getAssetClassMetadata(ac);
    return metadata.careerTierRequired <= careerTier;
  });
}
