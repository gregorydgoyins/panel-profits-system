import { 
  calculateRate as calculateRFORERate, 
  getCurrentOutput as getRFOREOutput,
  RFOREState 
} from '../rfore/riskFreeOvernightRateService';

export type IRSState = 'ACTIVE' | 'RATE_VOLATILITY_RISING' | 'MARGIN_STRESSED' | 'COUNTERPARTY_DEFAULT' | 'RESOLUTION_COMPLETE';

export type ParticipantType = 'HEDGE_FUND' | 'MARKET_MAKER' | 'BANK' | 'CLEARING_MEMBER' | 'INSTITUTIONAL_POOL';
export type PaymentFrequency = 'DAILY' | 'MONTHLY' | 'QUARTERLY';

export interface Participant {
  id: string;
  name: string;
  type: ParticipantType;
  careerLevel: number;
  reputationScore: number;
  isRetail?: boolean;
  isNarrative?: boolean;
  isPrivateEquity?: boolean;
}

export interface IRSContract {
  id: string;
  fixedPayerId: string;
  floatingPayerId: string;
  notional: number;
  fixedRate: number;
  tenorDays: number;
  paymentFrequency: PaymentFrequency;
  state: IRSState;
  createdAt: number;
  initialMargin: number;
  variationMargin: number;
  paymentsSettled: number;
  totalFixedPaid: number;
  totalFloatingPaid: number;
  lastPaymentDate: number;
  lastFloatingRate: number;
  pvFixed: number;
  pvFloating: number;
  counterpartyDefaulted: boolean;
  resolutionDetails?: string;
}

export interface IRSPricingResult {
  fixedRate: number;
  floatingRateAtInception: number;
  pvFixed: number;
  pvFloating: number;
  shortCurveAdjustment: number;
  discountFactors: number[];
}

export interface IRSIssuanceResult {
  success: boolean;
  contract?: IRSContract;
  error?: string;
}

export interface IRSPaymentResult {
  success: boolean;
  netPayment?: number;
  fixedPayerPays?: boolean;
  floatingRate?: number;
  error?: string;
}

export interface IRSEventLog {
  id: string;
  timestamp: number;
  contractId: string;
  eventType: 'ISSUED' | 'PAYMENT_SETTLED' | 'STATE_CHANGE' | 'MARGIN_CALL' | 'COUNTERPARTY_DEFAULT' | 'RATE_SHOCK' | 'RESOLUTION';
  details: Record<string, unknown>;
}

const ELIGIBLE_PARTICIPANT_TYPES: ParticipantType[] = ['HEDGE_FUND', 'MARKET_MAKER', 'BANK', 'CLEARING_MEMBER', 'INSTITUTIONAL_POOL'];

const INITIAL_MARGIN_BASE = 0.05;
const INITIAL_MARGIN_MAX = 0.10;
const CRISIS_MARGIN_MULTIPLIER = 1.5;
const RATE_SHOCK_THRESHOLD_BPS = 50;

let activeContracts: Map<string, IRSContract> = new Map();
let eventLog: IRSEventLog[] = [];
let counterpartyExposures: Map<string, number> = new Map();
let rateVolatilityHistory: number[] = [];
let systemState: IRSState = 'ACTIVE';

const VOLATILITY_THRESHOLD_RISING = 0.005;
const VOLATILITY_THRESHOLD_STRESSED = 0.015;

export function resetEngine(): void {
  activeContracts = new Map();
  eventLog = [];
  counterpartyExposures = new Map();
  rateVolatilityHistory = [];
  systemState = 'ACTIVE';
}

export function getSystemState(): IRSState {
  return systemState;
}

function updateSystemState(): void {
  const volatility = getRateVolatility();
  const rforeOutput = getRFOREOutput();
  const rforeState = rforeOutput?.state || 'CALM';
  
  const previousState = systemState;
  
  if (rforeState === 'CRISIS' || volatility >= VOLATILITY_THRESHOLD_STRESSED) {
    if (systemState !== 'COUNTERPARTY_DEFAULT' && systemState !== 'RESOLUTION_COMPLETE') {
      systemState = 'MARGIN_STRESSED';
    }
  } else if (rforeState === 'STRESSED' || volatility >= VOLATILITY_THRESHOLD_RISING) {
    if (systemState === 'ACTIVE') {
      systemState = 'RATE_VOLATILITY_RISING';
    }
  } else if (rforeState === 'CALM' || rforeState === 'TIGHTENING') {
    if (systemState === 'RATE_VOLATILITY_RISING') {
      systemState = 'ACTIVE';
    }
  }
  
  if (previousState !== systemState) {
    logEvent('SYSTEM', 'STATE_CHANGE', { from: previousState, to: systemState, volatility, rforeState });
  }
}

function getSystemMarginMultiplier(): number {
  switch (systemState) {
    case 'MARGIN_STRESSED':
      return CRISIS_MARGIN_MULTIPLIER;
    case 'RATE_VOLATILITY_RISING':
      return 1.25;
    default:
      return 1.0;
  }
}

function logEvent(contractId: string, eventType: IRSEventLog['eventType'], details: Record<string, unknown>): void {
  eventLog.push({
    id: `irs_event_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    timestamp: Date.now(),
    contractId,
    eventType,
    details
  });
}

function getShortCurveAdjustment(tenorDays: number): number {
  const rforeOutput = getRFOREOutput();
  if (!rforeOutput || !rforeOutput.forwardCurve) return 0;
  
  const curve = rforeOutput.forwardCurve;
  if (tenorDays <= 1) return 0;
  
  if (tenorDays <= 30) {
    const curvePoint = curve.get(tenorDays) || curve.get(30) || rforeOutput.overnightRate;
    return Math.max(0, curvePoint - rforeOutput.overnightRate);
  }
  
  const thirtyDayRate = curve.get(30) || rforeOutput.overnightRate;
  const baseAdjustment = thirtyDayRate - rforeOutput.overnightRate;
  const extrapolationFactor = Math.log(tenorDays / 30) * 0.001;
  
  return Math.max(0, baseAdjustment + extrapolationFactor);
}

export function getFloatingRate(tenorDays: number = 1): number {
  const rforeOutput = getRFOREOutput();
  if (!rforeOutput) return 0.05;
  
  const baseRate = rforeOutput.overnightRate;
  const curveAdjustment = getShortCurveAdjustment(tenorDays);
  
  return baseRate + curveAdjustment;
}

export function getCompoundedFloatingRate(startDay: number, endDay: number): number {
  const rforeOutput = getRFOREOutput();
  if (!rforeOutput) return 0.05;
  
  const startDayInt = Math.floor(startDay);
  const endDayInt = Math.ceil(endDay);
  const periodDays = endDay - startDay;
  
  if (periodDays <= 1) return getFloatingRate(1);
  
  let compoundedRate = 0;
  const forwardCurve = rforeOutput.forwardCurve;
  
  for (let day = startDayInt; day < endDayInt; day++) {
    const absoluteDay = day + 1;
    const dailyRate = absoluteDay <= 30 
      ? (forwardCurve?.get(absoluteDay) || rforeOutput.overnightRate)
      : getFloatingRate(absoluteDay);
    compoundedRate += dailyRate / 365;
  }
  
  return compoundedRate * (365 / periodDays);
}

function getDiscountFactors(tenorDays: number, paymentFrequency: PaymentFrequency): number[] {
  const rforeOutput = getRFOREOutput();
  if (!rforeOutput) return [1];
  
  const discountFactors: number[] = [];
  const periodsPerYear = paymentFrequency === 'DAILY' ? 365 : paymentFrequency === 'MONTHLY' ? 12 : 4;
  const daysPerPeriod = 365 / periodsPerYear;
  const numPayments = Math.ceil(tenorDays / daysPerPeriod);
  
  for (let i = 1; i <= numPayments; i++) {
    const daysToPeriod = Math.min(i * daysPerPeriod, tenorDays);
    const rate = getFloatingRate(daysToPeriod);
    const df = 1 / Math.pow(1 + rate, daysToPeriod / 365);
    discountFactors.push(df);
  }
  
  return discountFactors;
}

export function calculateFixedRate(
  notional: number,
  tenorDays: number,
  paymentFrequency: PaymentFrequency
): IRSPricingResult {
  const floatingRateAtInception = getFloatingRate(1);
  const shortCurveAdjustment = getShortCurveAdjustment(tenorDays);
  const discountFactors = getDiscountFactors(tenorDays, paymentFrequency);
  
  const periodsPerYear = paymentFrequency === 'DAILY' ? 365 : paymentFrequency === 'MONTHLY' ? 12 : 4;
  const daysPerPeriod = 365 / periodsPerYear;
  const numPayments = discountFactors.length;
  
  let pvFloatingNumerator = 0;
  let pvFixedDenominator = 0;
  
  for (let i = 0; i < numPayments; i++) {
    const startDay = i * daysPerPeriod;
    const endDay = Math.min((i + 1) * daysPerPeriod, tenorDays);
    const actualPeriodDays = endDay - startDay;
    const expectedFloatingRate = paymentFrequency === 'DAILY' 
      ? getFloatingRate(1) 
      : getCompoundedFloatingRate(startDay, endDay);
    const periodFraction = actualPeriodDays / 365;
    
    pvFloatingNumerator += expectedFloatingRate * periodFraction * discountFactors[i];
    pvFixedDenominator += periodFraction * discountFactors[i];
  }
  
  const fixedRate = pvFixedDenominator > 0 ? pvFloatingNumerator / pvFixedDenominator : floatingRateAtInception;
  
  const pvFixed = notional * fixedRate * pvFixedDenominator;
  const pvFloating = notional * pvFloatingNumerator;
  
  return {
    fixedRate,
    floatingRateAtInception,
    pvFixed,
    pvFloating,
    shortCurveAdjustment,
    discountFactors
  };
}

export function isParticipantEligible(participant: Participant): { eligible: boolean; reason?: string } {
  if (participant.isRetail) {
    return { eligible: false, reason: 'Retail actors not allowed in IRS market' };
  }
  
  if (participant.isNarrative) {
    return { eligible: false, reason: 'Narrative/thematic assets cannot participate in IRS' };
  }
  
  if (participant.isPrivateEquity) {
    return { eligible: false, reason: 'Private equity positions cannot directly participate in IRS' };
  }
  
  if (!ELIGIBLE_PARTICIPANT_TYPES.includes(participant.type)) {
    return { eligible: false, reason: `Participant type ${participant.type} not eligible for IRS` };
  }
  
  return { eligible: true };
}

function calculateInitialMargin(notional: number, tenorDays: number, paymentFrequency: PaymentFrequency): number {
  let marginRate = INITIAL_MARGIN_BASE;
  
  marginRate += (tenorDays / 365) * 0.02;
  
  if (paymentFrequency === 'QUARTERLY') marginRate += 0.01;
  if (paymentFrequency === 'MONTHLY') marginRate += 0.005;
  
  marginRate = Math.min(marginRate, INITIAL_MARGIN_MAX);
  
  marginRate *= getSystemMarginMultiplier();
  
  const rforeOutput = getRFOREOutput();
  const rforeState = rforeOutput?.state || 'CALM';
  if (rforeState === 'CRISIS' || rforeState === 'STRESSED') {
    marginRate *= CRISIS_MARGIN_MULTIPLIER;
  }
  
  return notional * marginRate;
}

export function issueIRS(
  fixedPayer: Participant,
  floatingPayer: Participant,
  notional: number,
  tenorDays: number,
  paymentFrequency: PaymentFrequency = 'DAILY'
): IRSIssuanceResult {
  const fixedEligibility = isParticipantEligible(fixedPayer);
  if (!fixedEligibility.eligible) {
    return { success: false, error: `Fixed payer: ${fixedEligibility.reason}` };
  }
  
  const floatingEligibility = isParticipantEligible(floatingPayer);
  if (!floatingEligibility.eligible) {
    return { success: false, error: `Floating payer: ${floatingEligibility.reason}` };
  }
  
  if (notional <= 0) {
    return { success: false, error: 'Notional must be positive' };
  }
  
  if (tenorDays <= 0 || tenorDays > 3650) {
    return { success: false, error: 'Tenor must be between 1 and 3650 days (10 years)' };
  }
  
  if (fixedPayer.id === floatingPayer.id) {
    return { success: false, error: 'Fixed and floating payers cannot be the same entity' };
  }
  
  if (paymentFrequency !== 'DAILY' && fixedPayer.careerLevel < 6) {
    return { success: false, error: 'Non-daily payment frequency requires career level 6 or higher' };
  }
  
  const pricing = calculateFixedRate(notional, tenorDays, paymentFrequency);
  const initialMargin = calculateInitialMargin(notional, tenorDays, paymentFrequency);
  
  const contract: IRSContract = {
    id: `irs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    fixedPayerId: fixedPayer.id,
    floatingPayerId: floatingPayer.id,
    notional,
    fixedRate: pricing.fixedRate,
    tenorDays,
    paymentFrequency,
    state: 'ACTIVE',
    createdAt: Date.now(),
    initialMargin,
    variationMargin: 0,
    paymentsSettled: 0,
    totalFixedPaid: 0,
    totalFloatingPaid: 0,
    lastPaymentDate: Date.now(),
    lastFloatingRate: pricing.floatingRateAtInception,
    pvFixed: pricing.pvFixed,
    pvFloating: pricing.pvFloating,
    counterpartyDefaulted: false
  };
  
  activeContracts.set(contract.id, contract);
  
  const fixedExposure = counterpartyExposures.get(fixedPayer.id) || 0;
  counterpartyExposures.set(fixedPayer.id, fixedExposure + notional);
  const floatingExposure = counterpartyExposures.get(floatingPayer.id) || 0;
  counterpartyExposures.set(floatingPayer.id, floatingExposure + notional);
  
  logEvent(contract.id, 'ISSUED', {
    fixedPayerId: fixedPayer.id,
    floatingPayerId: floatingPayer.id,
    notional,
    fixedRate: pricing.fixedRate,
    tenorDays
  });
  
  return { success: true, contract };
}

export function settlePayment(contractId: string): IRSPaymentResult {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, error: 'Contract already resolved' };
  }
  
  if (contract.counterpartyDefaulted) {
    return { success: false, error: 'Counterparty has defaulted' };
  }
  
  const periodsPerYear = contract.paymentFrequency === 'DAILY' ? 365 : contract.paymentFrequency === 'MONTHLY' ? 12 : 4;
  const daysPerPeriod = 365 / periodsPerYear;
  
  const accruedDays = contract.paymentsSettled * daysPerPeriod;
  
  if (accruedDays >= contract.tenorDays) {
    return { success: false, error: 'All payments already settled' };
  }
  
  const periodStart = accruedDays;
  const periodEnd = Math.min(accruedDays + daysPerPeriod, contract.tenorDays);
  const actualPeriodDays = periodEnd - periodStart;
  const periodFraction = actualPeriodDays / 365;
  
  const currentFloatingRate = contract.paymentFrequency === 'DAILY' 
    ? getFloatingRate(1) 
    : getCompoundedFloatingRate(periodStart, periodEnd);
  
  const fixedPayment = contract.notional * contract.fixedRate * periodFraction;
  const floatingPayment = contract.notional * currentFloatingRate * periodFraction;
  const netPayment = fixedPayment - floatingPayment;
  
  const fixedPayerPays = netPayment > 0;
  
  contract.paymentsSettled++;
  contract.lastPaymentDate = Date.now();
  contract.lastFloatingRate = currentFloatingRate;
  
  if (fixedPayerPays) {
    contract.totalFixedPaid += Math.abs(netPayment);
  } else {
    contract.totalFloatingPaid += Math.abs(netPayment);
  }
  
  logEvent(contractId, 'PAYMENT_SETTLED', {
    netPayment: Math.abs(netPayment),
    fixedPayerPays,
    floatingRate: currentFloatingRate,
    fixedRate: contract.fixedRate
  });
  
  return {
    success: true,
    netPayment: Math.abs(netPayment),
    fixedPayerPays,
    floatingRate: currentFloatingRate
  };
}

export function updateVariationMargin(contractId: string): { marginCall: number; success: boolean } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { marginCall: 0, success: false };
  }
  
  const currentFloatingRate = getFloatingRate(1);
  const rateChange = currentFloatingRate - contract.lastFloatingRate;
  const rateSensitivity = contract.notional * (contract.tenorDays / 365) * 0.01;
  const marginChange = Math.abs(rateChange) * rateSensitivity;
  
  contract.variationMargin += marginChange;
  
  if (marginChange > 0) {
    logEvent(contractId, 'MARGIN_CALL', { amount: marginChange, newTotal: contract.variationMargin });
  }
  
  return { marginCall: marginChange, success: true };
}

export function transitionState(contractId: string, newState: IRSState): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  const validTransitions: Record<IRSState, IRSState[]> = {
    'ACTIVE': ['RATE_VOLATILITY_RISING', 'MARGIN_STRESSED', 'COUNTERPARTY_DEFAULT', 'RESOLUTION_COMPLETE'],
    'RATE_VOLATILITY_RISING': ['ACTIVE', 'MARGIN_STRESSED', 'COUNTERPARTY_DEFAULT', 'RESOLUTION_COMPLETE'],
    'MARGIN_STRESSED': ['RATE_VOLATILITY_RISING', 'COUNTERPARTY_DEFAULT', 'RESOLUTION_COMPLETE'],
    'COUNTERPARTY_DEFAULT': ['RESOLUTION_COMPLETE'],
    'RESOLUTION_COMPLETE': []
  };
  
  if (!validTransitions[contract.state].includes(newState)) {
    return { success: false, error: `Invalid transition from ${contract.state} to ${newState}` };
  }
  
  const oldState = contract.state;
  contract.state = newState;
  
  logEvent(contractId, 'STATE_CHANGE', { from: oldState, to: newState });
  
  return { success: true };
}

export function handleCounterpartyDefault(partyId: string): { contractsAffected: number; totalExposure: number } {
  let contractsAffected = 0;
  let totalExposure = 0;
  
  for (const [id, contract] of activeContracts) {
    if ((contract.fixedPayerId === partyId || contract.floatingPayerId === partyId) && 
        contract.state !== 'RESOLUTION_COMPLETE') {
      contract.state = 'COUNTERPARTY_DEFAULT';
      contract.counterpartyDefaulted = true;
      contractsAffected++;
      totalExposure += contract.notional;
      
      logEvent(id, 'COUNTERPARTY_DEFAULT', { partyId });
    }
  }
  
  return { contractsAffected, totalExposure };
}

export function seizeMargin(contractId: string): { seized: number; success: boolean } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { seized: 0, success: false };
  }
  
  const totalMargin = contract.initialMargin + contract.variationMargin;
  contract.initialMargin = 0;
  contract.variationMargin = 0;
  
  return { seized: totalMargin, success: true };
}

export function resolveContract(contractId: string, details: string): { success: boolean; error?: string } {
  const contract = activeContracts.get(contractId);
  if (!contract) {
    return { success: false, error: 'Contract not found' };
  }
  
  if (contract.state === 'RESOLUTION_COMPLETE') {
    return { success: false, error: 'Contract already resolved' };
  }
  
  contract.state = 'RESOLUTION_COMPLETE';
  contract.resolutionDetails = details;
  
  const fixedExposure = counterpartyExposures.get(contract.fixedPayerId) || 0;
  counterpartyExposures.set(contract.fixedPayerId, Math.max(0, fixedExposure - contract.notional));
  const floatingExposure = counterpartyExposures.get(contract.floatingPayerId) || 0;
  counterpartyExposures.set(contract.floatingPayerId, Math.max(0, floatingExposure - contract.notional));
  
  logEvent(contractId, 'RESOLUTION', { details });
  
  return { success: true };
}

export function checkRateShock(previousRate: number, currentRate: number): boolean {
  const changeBps = Math.abs(currentRate - previousRate) * 10000;
  return changeBps >= RATE_SHOCK_THRESHOLD_BPS;
}

export function recordRateVolatility(rate: number): void {
  rateVolatilityHistory.push(rate);
  if (rateVolatilityHistory.length > 30) {
    rateVolatilityHistory.shift();
  }
  updateSystemState();
}

export function getRateVolatility(): number {
  if (rateVolatilityHistory.length < 2) return 0;
  
  const mean = rateVolatilityHistory.reduce((a, b) => a + b, 0) / rateVolatilityHistory.length;
  const variance = rateVolatilityHistory.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / rateVolatilityHistory.length;
  
  return Math.sqrt(variance);
}

export function getIRSCurveExposure(participantId: string): { totalNotional: number; netDuration: number; contracts: number } {
  let totalNotional = 0;
  let netDuration = 0;
  let contracts = 0;
  
  for (const contract of activeContracts.values()) {
    if (contract.state === 'RESOLUTION_COMPLETE') continue;
    
    const isFixedPayer = contract.fixedPayerId === participantId;
    const isFloatingPayer = contract.floatingPayerId === participantId;
    
    if (isFixedPayer || isFloatingPayer) {
      totalNotional += contract.notional;
      contracts++;
      
      const duration = contract.tenorDays / 365;
      if (isFixedPayer) {
        netDuration -= duration * contract.notional;
      } else {
        netDuration += duration * contract.notional;
      }
    }
  }
  
  return { totalNotional, netDuration, contracts };
}

export function getIRSInventoryHedge(marketMakerId: string): { hedgedNotional: number; unhedgedExposure: number } {
  const exposure = getIRSCurveExposure(marketMakerId);
  const hedgedNotional = exposure.totalNotional;
  const unhedgedExposure = Math.abs(exposure.netDuration);
  
  return { hedgedNotional, unhedgedExposure };
}

export function notifyIRSStressEvent(contractId: string): void {
  const contract = activeContracts.get(contractId);
  if (contract && contract.state === 'MARGIN_STRESSED') {
    logEvent(contractId, 'MARGIN_CALL', { 
      notified: true, 
      state: contract.state,
      variationMargin: contract.variationMargin
    });
  }
}

export function notifyIRSRateShock(): void {
  if (rateVolatilityHistory.length >= 2) {
    const latest = rateVolatilityHistory[rateVolatilityHistory.length - 1];
    const previous = rateVolatilityHistory[rateVolatilityHistory.length - 2];
    if (checkRateShock(previous, latest)) {
      logEvent('SYSTEM', 'RATE_SHOCK', { 
        previousRate: previous, 
        currentRate: latest,
        changeBps: Math.abs(latest - previous) * 10000
      });
    }
  }
}

export function getActiveContracts(): IRSContract[] {
  return Array.from(activeContracts.values());
}

export function getContractById(contractId: string): IRSContract | undefined {
  return activeContracts.get(contractId);
}

export function getCounterpartyExposure(partyId: string): number {
  return counterpartyExposures.get(partyId) || 0;
}

export function getEventLog(): IRSEventLog[] {
  return [...eventLog];
}

export function getSystemStats(): {
  systemState: IRSState;
  activeContractCount: number;
  totalNotional: number;
  averageFixedRate: number;
  rateVolatility: number;
} {
  let totalNotional = 0;
  let totalFixedRate = 0;
  let activeCount = 0;
  
  for (const contract of activeContracts.values()) {
    if (contract.state !== 'RESOLUTION_COMPLETE') {
      totalNotional += contract.notional;
      totalFixedRate += contract.fixedRate;
      activeCount++;
    }
  }
  
  return {
    systemState,
    activeContractCount: activeCount,
    totalNotional,
    averageFixedRate: activeCount > 0 ? totalFixedRate / activeCount : 0,
    rateVolatility: getRateVolatility()
  };
}

export function simulateRisingRates(): { floatingPayerLoss: number; fixedPayerGain: number } {
  let floatingPayerLoss = 0;
  let fixedPayerGain = 0;
  
  const rateIncrease = 0.01;
  
  for (const contract of activeContracts.values()) {
    if (contract.state === 'RESOLUTION_COMPLETE') continue;
    
    const durationSensitivity = (contract.tenorDays / 365) * contract.notional;
    const impact = durationSensitivity * rateIncrease;
    
    floatingPayerLoss += impact;
    fixedPayerGain += impact;
  }
  
  return { floatingPayerLoss, fixedPayerGain };
}

export function simulateFallingRates(): { fixedPayerLoss: number; floatingPayerGain: number } {
  let fixedPayerLoss = 0;
  let floatingPayerGain = 0;
  
  const rateDecrease = 0.01;
  
  for (const contract of activeContracts.values()) {
    if (contract.state === 'RESOLUTION_COMPLETE') continue;
    
    const durationSensitivity = (contract.tenorDays / 365) * contract.notional;
    const impact = durationSensitivity * rateDecrease;
    
    fixedPayerLoss += impact;
    floatingPayerGain += impact;
  }
  
  return { fixedPayerLoss, floatingPayerGain };
}

export function dailyReset(): void {
  recordRateVolatility(getFloatingRate(1));
  updateSystemState();
}

export { getRFOREOutput as getCurrentRFOREOutput };
