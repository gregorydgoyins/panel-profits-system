/**
 * VISIBILITY GATE SERVICE
 * 
 * The central filter layer between all engine outputs and the UI.
 * 
 * Markets are always mechanically real and continuous.
 * This service does NOT alter mechanics - it only filters visibility.
 * Caching is allowed, but engine mechanics must never be simplified.
 * 
 * If at any point full causality is exposed to a low-tier user, the gate has failed.
 */

import {
  VisibilityTier,
  CareerTier,
  getVisibilityTier,
  getVisibilityLevel,
  getEffectiveVisibility,
  VisibilityPermissions,
  MarketStressLevel,
  CrisisOpacityModifier
} from './visibilityTierService.js';

import {
  translateEngineEvent,
  getGenericDegradedMessage,
  sanitizeForDisplay,
  formatStressLevel,
  sanitizeMessage,
  InstitutionalPhrase
} from './institutionalLanguageService.js';

export interface EngineOutput {
  price?: number;
  slippage?: number;
  delay?: number;
  fillQuality?: number;
  confidenceState?: 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';
  deskId?: string;
  firmId?: string;
  liquiditySource?: string;
  brokerStress?: number;
  arbitrageEdge?: number;
  regulatoryFlag?: string;
  titanEligible?: boolean;
  stressValue?: number;
  rawMessages?: string[];
}

export interface FilteredOutput {
  price: number | null;
  slippage: number | null;
  delay: number | null;
  fillQuality: number | null;
  confidenceState: 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED' | null;
  deskDisplay: string | null;
  firmDisplay: string | null;
  liquidityDisplay: string | null;
  stressDisplay: string | null;
  arbitrageDisplay: string | null;
  regulatoryDisplay: string | null;
  titanDisplay: string | null;
  messages: InstitutionalPhrase[];
  isRestricted: boolean;
  restrictionReason: string | null;
  opacityLevel: 'NORMAL' | 'DEGRADED' | 'OPAQUE' | 'SEVERELY_OPAQUE';
}

export interface GateContext {
  careerTier: CareerTier;
  stressLevel: MarketStressLevel;
  isLiveEvent: boolean;
  eventType?: string;
}

export function filterEngineOutput(
  raw: EngineOutput,
  context: GateContext
): FilteredOutput {
  const { permissions, opacity, effectiveTier } = getEffectiveVisibility(
    context.careerTier,
    context.stressLevel
  );
  
  const opacityLevel = context.stressLevel === 'NORMAL' ? 'NORMAL' :
                        context.stressLevel === 'STRESS' ? 'DEGRADED' :
                        context.stressLevel === 'CRISIS' ? 'OPAQUE' : 'SEVERELY_OPAQUE';
  
  const filtered: FilteredOutput = {
    price: raw.price ?? null,
    slippage: raw.slippage ?? null,
    delay: raw.delay ?? null,
    fillQuality: raw.fillQuality ?? null,
    confidenceState: raw.confidenceState ?? null,
    deskDisplay: null,
    firmDisplay: null,
    liquidityDisplay: null,
    stressDisplay: null,
    arbitrageDisplay: null,
    regulatoryDisplay: null,
    titanDisplay: null,
    messages: [],
    isRestricted: false,
    restrictionReason: null,
    opacityLevel
  };
  
  if (raw.deskId != null) {
    filtered.deskDisplay = sanitizeForDisplay(
      raw.deskId,
      'DESK_ID',
      permissions.canSeeDeskIdentity
    );
  }
  
  if (raw.firmId != null) {
    filtered.firmDisplay = sanitizeForDisplay(
      raw.firmId,
      'FIRM_ID',
      permissions.canSeeFirmAllocation
    );
  }
  
  if (raw.liquiditySource != null) {
    filtered.liquidityDisplay = permissions.canSeeLiquiditySource
      ? raw.liquiditySource
      : '[Source Undisclosed]';
  }
  
  if (raw.brokerStress != null || raw.stressValue != null) {
    const stress = raw.stressValue ?? raw.brokerStress ?? 0;
    filtered.stressDisplay = formatStressLevel(stress, permissions.canSeeStressValues);
  }
  
  if (raw.arbitrageEdge != null) {
    filtered.arbitrageDisplay = sanitizeForDisplay(
      raw.arbitrageEdge,
      'ARBITRAGE_EDGE',
      permissions.canSeeArbitrageEdge
    );
  }
  
  if (raw.regulatoryFlag != null) {
    if (permissions.canSeeRegulatoryIntent) {
      filtered.regulatoryDisplay = raw.regulatoryFlag;
    } else {
      filtered.regulatoryDisplay = 'Regulatory conditions active';
    }
  }
  
  if (raw.titanEligible != null) {
    if (permissions.canSeeTitanEligibility) {
      filtered.titanDisplay = raw.titanEligible ? 'Titan Eligible' : 'Not Eligible';
    } else {
      filtered.titanDisplay = null;
    }
  }
  
  if (raw.rawMessages && raw.rawMessages.length > 0) {
    for (const msg of raw.rawMessages) {
      const sanitized = sanitizeMessage(msg);
      if (sanitized === getGenericDegradedMessage()) {
        filtered.messages.push({
          text: sanitized,
          severity: 'WARNING',
          category: 'EXECUTION'
        });
      } else {
        filtered.messages.push({
          text: sanitized,
          severity: 'INFO',
          category: 'EXECUTION'
        });
      }
    }
  }
  
  if (context.stressLevel !== 'NORMAL' && context.isLiveEvent) {
    const phrase = translateEngineEvent({
      eventType: (context.eventType as any) ?? 'STRESS_SPIKE',
      severity: context.stressLevel === 'TITAN_EPOCH' ? 1.0 :
                context.stressLevel === 'CRISIS' ? 0.8 :
                context.stressLevel === 'STRESS' ? 0.5 : 0.2,
      stressLevel: context.stressLevel === 'TITAN_EPOCH' ? 1.0 :
                   context.stressLevel === 'CRISIS' ? 0.7 :
                   context.stressLevel === 'STRESS' ? 0.4 : 0.1
    });
    filtered.messages.push(phrase);
  }
  
  return filtered;
}

export interface TradeEventData {
  orderId: string;
  assetId: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fillPrice?: number;
  slippage?: number;
  deskId?: string;
  firmId?: string;
  counterpartyDeskId?: string;
  counterpartyFirmId?: string;
  liquiditySource?: string;
  executionVenue?: string;
  timestamp: Date;
  engineCauses?: string[];
}

export interface FilteredTradeEvent {
  orderId: string;
  assetId: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fillPrice: number | null;
  slippage: number | null;
  yourDesk: string;
  yourFirm: string;
  counterparty: string;
  venue: string;
  timestamp: Date;
  explanation: string;
}

export function filterTradeEvent(
  event: TradeEventData,
  context: GateContext
): FilteredTradeEvent {
  const { permissions } = getEffectiveVisibility(context.careerTier, context.stressLevel);
  
  return {
    orderId: event.orderId,
    assetId: event.assetId,
    side: event.side,
    quantity: event.quantity,
    price: event.price,
    fillPrice: event.fillPrice ?? null,
    slippage: event.slippage ?? null,
    yourDesk: permissions.canSeeDeskIdentity && event.deskId
      ? event.deskId
      : '[Your Desk]',
    yourFirm: permissions.canSeeFirmAllocation && event.firmId
      ? event.firmId
      : '[Your Firm]',
    counterparty: permissions.canSeeDeskIdentity && event.counterpartyDeskId
      ? event.counterpartyDeskId
      : '[Counterparty]',
    venue: permissions.canSeeLiquiditySource && event.executionVenue
      ? event.executionVenue
      : '[Venue]',
    timestamp: event.timestamp,
    explanation: context.isLiveEvent ? '' : getExplanationIfAllowed(event, permissions)
  };
}

function getExplanationIfAllowed(
  event: TradeEventData,
  permissions: VisibilityPermissions
): string {
  if (!event.engineCauses || event.engineCauses.length === 0) {
    return '';
  }
  
  if (!permissions.canSeeBrokerPanic) {
    return '';
  }
  
  if (permissions.canSeeEpochCauses) {
    return event.engineCauses.join('; ');
  }
  
  if (permissions.canSeeFirmAllocation) {
    return event.engineCauses.slice(0, 2).join('; ');
  }
  
  if (permissions.canSeeDeskIdentity) {
    return event.engineCauses[0] ?? '';
  }
  
  return 'Market conditions contributed to outcome.';
}

export interface MarketStateData {
  assetId: string;
  bestBid: number;
  bestAsk: number;
  spread: number;
  depth: number;
  volume24h: number;
  confidenceState: 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';
  deskActivity?: Map<string, number>;
  firmExposure?: Map<string, number>;
  arbitrageOpportunities?: Array<{ edge: number; path: string[] }>;
  regulatoryStatus?: string;
  titanWatch?: boolean;
}

export interface FilteredMarketState {
  assetId: string;
  bestBid: number;
  bestAsk: number;
  spread: number;
  depthDisplay: string;
  volume24h: number;
  confidenceState: 'LIVE' | 'THIN' | 'INDICATIVE' | 'STALE' | 'CLOSED';
  deskActivityDisplay: string | null;
  firmExposureDisplay: string | null;
  arbitrageDisplay: string | null;
  regulatoryDisplay: string | null;
  titanDisplay: string | null;
}

export function filterMarketState(
  state: MarketStateData,
  context: GateContext
): FilteredMarketState {
  const { permissions } = getEffectiveVisibility(context.careerTier, context.stressLevel);
  
  let depthDisplay: string;
  if (state.depth > 10000) {
    depthDisplay = 'Deep';
  } else if (state.depth > 1000) {
    depthDisplay = 'Moderate';
  } else if (state.depth > 100) {
    depthDisplay = 'Thin';
  } else {
    depthDisplay = 'Very Thin';
  }
  
  let deskActivityDisplay: string | null = null;
  if (state.deskActivity && permissions.canSeeDeskIdentity) {
    const topDesks = Array.from(state.deskActivity.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    deskActivityDisplay = topDesks.map(([desk, vol]) => `${desk}: ${vol}`).join(', ');
  } else if (state.deskActivity) {
    deskActivityDisplay = `${state.deskActivity.size} desks active`;
  }
  
  let firmExposureDisplay: string | null = null;
  if (state.firmExposure && permissions.canSeeFirmAllocation) {
    const topFirms = Array.from(state.firmExposure.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    firmExposureDisplay = topFirms.map(([firm, exp]) => `${firm}: ${(exp * 100).toFixed(1)}%`).join(', ');
  } else if (state.firmExposure) {
    firmExposureDisplay = 'Firm exposure distributed';
  }
  
  let arbitrageDisplay: string | null = null;
  if (state.arbitrageOpportunities && state.arbitrageOpportunities.length > 0) {
    if (permissions.canSeeArbitrageEdge) {
      const best = state.arbitrageOpportunities[0];
      arbitrageDisplay = `${(best.edge * 100).toFixed(2)}% via ${best.path.join(' → ')}`;
    } else {
      arbitrageDisplay = '[Opportunities Exist]';
    }
  }
  
  let regulatoryDisplay: string | null = null;
  if (state.regulatoryStatus) {
    regulatoryDisplay = permissions.canSeeRegulatoryIntent
      ? state.regulatoryStatus
      : 'Regulatory oversight active';
  }
  
  let titanDisplay: string | null = null;
  if (state.titanWatch != null) {
    titanDisplay = permissions.canSeeTitanEligibility
      ? (state.titanWatch ? 'Titan watchlist' : 'Normal')
      : null;
  }
  
  return {
    assetId: state.assetId,
    bestBid: state.bestBid,
    bestAsk: state.bestAsk,
    spread: state.spread,
    depthDisplay,
    volume24h: state.volume24h,
    confidenceState: state.confidenceState,
    deskActivityDisplay,
    firmExposureDisplay,
    arbitrageDisplay,
    regulatoryDisplay,
    titanDisplay
  };
}

export function answerWhyDuringEvent(context: GateContext): string {
  if (context.isLiveEvent) {
    return getGenericDegradedMessage();
  }
  return 'Event analysis available in your autopsy log.';
}

export { VisibilityTier, CareerTier, MarketStressLevel };
