/**
 * PANEL PROFITS — THE STENOGRAPHER
 * Module: observation/log
 * 
 * Ground-truth event ledger. Canonical audit trail.
 * 
 * FORMAT (STRICT):
 * HH:MM:SS — SYSTEM — EVENT — DETAILS
 * 
 * RULES:
 * - No adjectives
 * - No summaries
 * - No AI paraphrasing
 * - Every narrative reference must cite this log
 * - This is canon. If there's a dispute, this wins.
 */

export type SystemSource = 
  | 'ABI-100'      // Bond index
  | 'ABND'         // Bond ETF
  | 'MEQT'         // Mainstream equity ETF
  | 'IEQT'         // Independent equity ETF
  | 'BLND-60'      // Balanced ETF
  | 'CONS-40'      // Conservative ETF
  | 'AGGR-80'      // Aggressive ETF
  | 'IBND'         // Bond Index Fund
  | 'IMEQ'         // Mainstream Equity Index Fund
  | 'IIND'         // Independent Equity Index Fund
  | 'IBAL'         // Blended Index Fund
  | 'MBND'         // Bond Mutual Fund
  | 'MEQF'         // Mainstream Equity Mutual Fund
  | 'MIND'         // Independent Equity Mutual Fund
  | 'MBAL'         // Balanced Mutual Fund
  | 'MCONS'        // Conservative Mutual Fund
  | 'BOND'         // Bond pricing
  | 'EQUITY'       // Equity pricing
  | 'GOVERNANCE'   // Governance events
  | 'CURRENCY'     // Currency Layer (context translation)
  | 'CRYPTO'       // Crypto assets (belief instruments)
  | 'JUNK_BOND'    // Junk/distressed bonds (high-risk debt)
  | 'LIQUIDITY_POOL' // AMM liquidity pools (crypto pairs)
  | 'OPTIONS'      // Derivatives (choice & asymmetry)
  | 'FUTURES'      // Derivatives (commitment & endurance)
  | 'COMMODITIES'  // Pure price abstraction (belief pressure)
  | 'EXOTICS_V2'  // Price-based structured derivatives
  | 'IPO'         // IPO Competition Layer
  | 'REIT'        // REIT Layer (narrative infrastructure)
  | 'FRACTIONAL' // Fractional Shares Layer (precision infrastructure)
  | 'PROVENANCE' // Provenance Token Layer (memory spine)
  | 'STRUCTURED' // Structured Products Layer (complexity without authority)
  | 'TREASURY' // Treasury Layer (yield spine)
  | 'CORPORATE_DEBT' // Corporate Debt Layer (credit risk)
  | 'MUNICIPAL_DEBT' // Municipal Debt Layer (political risk)
  | 'PRIVATE_EQUITY' // Private Equity Layer (illiquidity + control)
  | 'HEDGE_FUND' // Hedge Fund Layer (leverage + speed)
  | 'MARKET_MAKER' // Market Maker Layer (liquidity provision)
  | 'CLEARING' // Derivatives Clearing Layer (counterparty risk)
  | 'CRISIS_ENGINE'; // Systemic Crisis Engine (cross-layer contagion)

export type EventType =
  | 'REBALANCE_EXECUTED'
  | 'REBALANCE_SKIPPED'
  | 'RECONSTITUTION_COMPLETE'
  | 'WEIGHT_CAP_ENFORCED'
  | 'DRIFT_THRESHOLD_APPROACHED'
  | 'DRIFT_THRESHOLD_EXCEEDED'
  | 'TRACKING_ERROR_CALCULATED'
  | 'TRACKING_ERROR_BREACHED'
  | 'STRESS_TEST_EXECUTED'
  | 'STRESS_TEST_PASSED'
  | 'STRESS_TEST_FAILED'
  | 'NAV_CALCULATED'
  | 'EXPENSE_DRAG_APPLIED'
  | 'CONSTITUENT_ADDED'
  | 'CONSTITUENT_REMOVED'
  | 'PRICE_UPDATED'
  | 'YIELD_RECALCULATED'
  | 'SHARES_ISSUED'
  | 'SHARES_REDEEMED'
  | 'FUND_HALTED'
  | 'FUND_RESUMED'
  | 'INDEX_REBALANCE_MIRRORED'
  | 'TRACKING_ERROR_TELEMETRY'
  | 'CURRENCY_RATE_UPDATED'
  | 'CURRENCY_LENS_APPLIED'
  | 'SYSTEM_SHRUG' // Long period of inactivity
  // Crypto events (belief instruments)
  | 'CRYPTO_ASSET_CREATED'
  | 'CRYPTO_BELIEF_UPDATED'
  | 'CRYPTO_DECAY_APPLIED'
  | 'CRYPTO_REINFORCED'
  | 'CRYPTO_COLLAPSED'
  | 'CRYPTO_ABANDONED'
  // Junk bond events (high-risk debt)
  | 'JUNK_BOND_ISSUED'
  | 'JUNK_BOND_DEFAULTED'
  | 'JUNK_BOND_DISTRESSED'
  | 'JUNK_BOND_RECOVERED'
  // Liquidity pool events (AMM)
  | 'POOL_CREATED'
  | 'POOL_SWAP_EXECUTED'
  | 'POOL_LIQUIDITY_ADDED'
  | 'POOL_LIQUIDITY_REMOVED'
  | 'POOL_DRAINED'
  | 'POOL_COLLAPSED'
  // Options events (derivatives)
  | 'OPTION_CREATED'
  | 'OPTION_EXPIRED'
  | 'OPTION_EXERCISED'
  | 'OPTION_SETTLED'
  | 'OPTION_PREMIUM_PAID'
  | 'MARGIN_POSTED'
  | 'MARGIN_CALL_TRIGGERED'
  | 'MARGIN_CALL_RESOLVED'
  | 'FORCED_LIQUIDATION'
  | 'EXOTIC_CONSTRUCTED'
  | 'EVENT_OPTION_RESOLVED'
  | 'OPTION_EXPOSURE_UPDATED'
  // Futures events (commitment & endurance)
  | 'FUTURE_CREATED'
  | 'FUTURE_MARKED_TO_MARKET'
  | 'FUTURE_EXPIRED'
  | 'FUTURE_SETTLED'
  | 'FUTURE_ROLLED'
  | 'FUTURE_MARGIN_CALL'
  | 'FUTURE_LIQUIDATED'
  | 'FUTURE_EXPOSURE_UPDATED'
  // Commodity events (belief pressure)
  | 'COMMODITY_CREATED'
  | 'COMMODITY_SIGNAL_INGESTED'
  | 'COMMODITY_PRICE_UPDATED'
  | 'COMMODITY_DAMPING_CHANGED'
  | 'COMMODITY_HALTED'
  | 'COMMODITY_ACTIVATED'
  | 'COMMODITY_TRADE_EXECUTED'
  | 'COMMODITY_GOVERNANCE_HALT'
  | 'COMMODITY_GOVERNANCE_RESUMED'
  | 'COMMODITY_GOVERNANCE_DAMPING'
  // Exotics v2 events (price-based structured derivatives)
  | 'EXOTIC_CREATED'
  | 'EXOTIC_VALUED'
  | 'EXOTIC_MARGIN_CALL'
  | 'EXOTIC_LIQUIDATED'
  | 'EXOTIC_EXPIRED'
  // Product Charter events (governance-only)
  | 'CHARTER_CREATED'
  | 'CHARTER_TRANSITIONED'
  | 'CHARTER_APPROVED'
  | 'CHARTER_VETOED'
  | 'CHARTER_PARKED'
  | 'CHARTER_FORBIDDEN'
  // IPO Competition events (mandate market)
  | 'IPO_SCOUTING_INITIATED'
  | 'IPO_MANDATE_BID_SUBMITTED'
  | 'IPO_MANDATE_AWARDED'
  | 'IPO_MANDATE_LOST'
  | 'IPO_MANDATE_CHALLENGED'
  | 'IPO_SYNDICATE_FORMED'
  | 'IPO_SYNDICATE_DEFECTION'
  | 'IPO_CONSORTIUM_FORMED'
  | 'IPO_CONSORTIUM_PARALYZED'
  | 'IPO_CONSORTIUM_FAILURE_BLAMED'
  | 'IPO_CONSORTIUM_SUCCESS_REWARDED'
  | 'IPO_NPC_COMPETITION'
  | 'IPO_NPC_CONSORTIUM_FORMED'
  | 'IPO_NPC_MEMORY_RECORDED'
  | 'IPO_NPC_POACH_SUCCESS'
  | 'IPO_MARKET_INTERFERENCE'
  | 'IPO_HOSTILE_COUNTER_BID'
  | 'IPO_REPUTATION_IMPACT'
  | 'IPO_HOUSE_BIAS_DELTA'
  | 'IPO_AUTOPSY_RECORDED'
  // REIT events (narrative infrastructure)
  | 'REIT_IPO_PROPOSED'
  | 'REIT_MANDATE_AWARDED'
  | 'REIT_SYNDICATE_FORMED'
  | 'REIT_YIELD_DISTRIBUTED'
  | 'REIT_GOVERNANCE_DOWNGRADE'
  | 'REIT_DISTRESS_EVENT'
  | 'REIT_FAILURE_DECLARED'
  | 'REIT_AUTOPSY_PUBLISHED'
  // Fractional Shares events (minimal logging)
  | 'FRACTIONAL_POSITION_CREATED'
  | 'FRACTIONAL_POSITION_UPDATED'
  | 'FRACTIONAL_POSITION_CLOSED'
  // Provenance Token events (memory spine - legacy)
  | 'PROVENANCE_TOKEN_ISSUED'
  | 'PROVENANCE_LEGEND_TIER_CALCULATED'
  // Provenance Instruments v2 events (memory spine)
  | 'PROVENANCE_INSTRUMENT_MINTED'
  | 'PROVENANCE_CATEGORY_ASSIGNED'
  | 'PROVENANCE_LEGEND_TIER_UPDATED'
  // Treasury Layer events (yield spine)
  | 'TREASURY_ISSUED'
  | 'TREASURY_YIELD_UPDATED'
  | 'TREASURY_MATURED'
  | 'TREASURY_PURCHASED'
  | 'TREASURY_REDEEMED'
  // Corporate Debt Layer events (credit risk)
  | 'CORPORATE_DEBT_ISSUED'
  | 'COUPON_PAID'
  | 'COUPON_MISSED'
  | 'GOVERNANCE_DOWNGRADE'
  | 'DEFAULT_DECLARED'
  | 'RECOVERY_APPLIED'
  | 'AUTOPSY_PUBLISHED'
  // Municipal Debt Layer events (political risk)
  | 'MUNICIPAL_DEBT_ISSUED'
  | 'MUNICIPAL_COUPON_PAID'
  | 'MUNICIPAL_COUPON_MISSED'
  | 'HOUSE_ALIGNMENT_CHANGED'
  | 'MUNICIPAL_GOVERNANCE_DOWNGRADE'
  | 'MUNICIPAL_DEFAULT_DECLARED'
  | 'MUNICIPAL_RECOVERY_APPLIED'
  | 'MUNICIPAL_AUTOPSY_PUBLISHED'
  // Private Equity Layer events (illiquidity + control)
  | 'PE_DEAL_DRAFTED'
  | 'PE_DEAL_APPROVED'
  | 'PE_DEAL_VETOED'
  | 'PE_CAPITAL_CALLED'
  | 'PE_CAPITAL_MISSED'
  | 'PE_OWNERSHIP_DILUTED'
  | 'PE_GOVERNANCE_CHANGE'
  | 'PE_STATE_TRANSITION'
  | 'PE_STRESS_TEST_RUN'
  | 'PE_IPO_INITIATED'
  | 'PE_IPO_BLOCKED'
  | 'PE_IPO_COMPLETED'
  | 'PE_ACQUISITION_COMPLETED'
  | 'PE_EARLY_EXIT_ATTEMPTED'
  | 'PE_FAILURE_DECLARED'
  | 'PE_RECOVERY_APPLIED'
  | 'PE_REPLAY_ACCESSED'
  | 'REPUTATION_CONTAGION_TRIGGERED'
  | 'REPUTATION_RECOVERED'
  // Hedge Fund Layer events (leverage + speed)
  | 'HEDGE_FUND_CREATED'
  | 'HF_POSITION_OPENED'
  | 'HF_POSITION_CLOSED'
  | 'HF_NAV_CALCULATED'
  | 'HF_LEVERAGE_EXCEEDED'
  | 'HF_MARGIN_CALL'
  | 'HF_FORCED_DELEVERAGE'
  | 'HF_STATE_TRANSITION'
  | 'HF_FEE_ACCRUED'
  | 'HF_FAILURE_DECLARED'
  | 'HF_RECOVERY_APPLIED'
  // Market Maker Layer events (liquidity provision)
  | 'MM_ACTIVATED'
  | 'MM_QUOTE_UPDATED'
  | 'MM_INVENTORY_IMBALANCE'
  | 'MM_SPREAD_WIDENED'
  | 'MM_STATE_TRANSITION'
  | 'MM_LICENSE_REVOKED'
  | 'MM_FORCED_RELEASE'
  // Derivatives Clearing Layer events (counterparty risk)
  | 'TRADE_CLEARED'
  | 'MARGIN_POSTED'
  | 'MARGIN_CALL_ISSUED'
  | 'COLLATERAL_SEIZED'
  | 'COUNTERPARTY_DEFAULT'
  | 'DEFAULT_FUND_TAPPED'
  | 'POSITION_AUCTIONED'
  | 'CLEARING_STATE_TRANSITION'
  // Systemic Crisis Engine events (cross-layer contagion)
  | 'CRISIS_TRIGGERED'
  | 'CRISIS_STAGE_ESCALATED'
  | 'EMERGENCY_HALT_ACTIVATED'
  | 'FORCED_DELEVERAGE_CASCADE'
  | 'CONTAGION_PROPAGATED'
  | 'CRISIS_RESOLVED'
  | 'POST_CRISIS_SCARRING_APPLIED'
  // Structured Products events (complexity without authority)
  | 'STRUCTURED_PRODUCT_CREATED'
  | 'TRANCHE_DISTRIBUTION'
  | 'LOSS_CASCADE_TRIGGERED'
  | 'PROTECTION_BUFFER_BREACHED'
  | 'STRUCTURED_PRODUCT_FAILED'
  | 'STRUCTURED_AUTOPSY_PUBLISHED';

export interface StenographerEntry {
  id: string;
  timestamp: Date;
  system: SystemSource;
  event: EventType;
  details: string;
  readonly: true;
}

export interface StenographerLog {
  entries: StenographerEntry[];
  firstEntry: Date | null;
  lastEntry: Date | null;
  entryCount: number;
  readonly: true;
}

let logEntries: StenographerEntry[] = [];
let entryCounter = 0;

function formatTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

function generateEntryId(): string {
  entryCounter++;
  return `STENO-${Date.now()}-${entryCounter.toString().padStart(6, '0')}`;
}

export function record(
  system: SystemSource,
  event: EventType,
  details: string
): StenographerEntry {
  const entry: StenographerEntry = {
    id: generateEntryId(),
    timestamp: new Date(),
    system,
    event,
    details,
    readonly: true,
  };
  
  logEntries.push(entry);
  
  if (logEntries.length > 10000) {
    logEntries = logEntries.slice(-10000);
  }
  
  return entry;
}

export function recordWithTimestamp(
  system: SystemSource,
  event: EventType,
  details: string,
  timestamp: Date
): StenographerEntry {
  const entry: StenographerEntry = {
    id: generateEntryId(),
    timestamp,
    system,
    event,
    details,
    readonly: true,
  };
  
  logEntries.push(entry);
  
  if (logEntries.length > 10000) {
    logEntries = logEntries.slice(-10000);
  }
  
  return entry;
}

export function formatEntry(entry: StenographerEntry): string {
  return `${formatTime(entry.timestamp)} — ${entry.system} — ${entry.event} — ${entry.details}`;
}

export function getLog(options?: {
  system?: SystemSource;
  event?: EventType;
  since?: Date;
  limit?: number;
}): StenographerLog {
  let filtered = [...logEntries];
  
  if (options?.system) {
    filtered = filtered.filter(e => e.system === options.system);
  }
  
  if (options?.event) {
    filtered = filtered.filter(e => e.event === options.event);
  }
  
  if (options?.since) {
    filtered = filtered.filter(e => e.timestamp >= options.since);
  }
  
  if (options?.limit && options.limit > 0) {
    filtered = filtered.slice(-options.limit);
  }
  
  return {
    entries: filtered.map(e => ({ ...e })),
    firstEntry: filtered.length > 0 ? filtered[0].timestamp : null,
    lastEntry: filtered.length > 0 ? filtered[filtered.length - 1].timestamp : null,
    entryCount: filtered.length,
    readonly: true,
  };
}

export function getLatestEntries(count: number): StenographerEntry[] {
  return logEntries.slice(-count).map(e => ({ ...e, readonly: true }));
}

export function getFormattedLog(options?: {
  system?: SystemSource;
  event?: EventType;
  since?: Date;
  limit?: number;
}): string[] {
  const log = getLog(options);
  return log.entries.map(formatEntry);
}

export function getEntriesForSystem(system: SystemSource, limit: number = 100): StenographerEntry[] {
  return logEntries
    .filter(e => e.system === system)
    .slice(-limit)
    .map(e => ({ ...e, readonly: true }));
}

export function getEntriesSince(since: Date): StenographerEntry[] {
  return logEntries
    .filter(e => e.timestamp >= since)
    .map(e => ({ ...e, readonly: true }));
}

export function countEvents(event: EventType, since?: Date): number {
  let filtered = logEntries.filter(e => e.event === event);
  if (since) {
    filtered = filtered.filter(e => e.timestamp >= since);
  }
  return filtered.length;
}

export function getLastEventOfType(event: EventType, system?: SystemSource): StenographerEntry | null {
  const filtered = system 
    ? logEntries.filter(e => e.event === event && e.system === system)
    : logEntries.filter(e => e.event === event);
  
  if (filtered.length === 0) {
    return null;
  }
  
  const last = filtered[filtered.length - 1];
  return { ...last, readonly: true };
}

export function getTimeSinceLastEvent(event: EventType, system?: SystemSource): number | null {
  const lastEvent = getLastEventOfType(event, system);
  if (!lastEvent) {
    return null;
  }
  
  return Date.now() - lastEvent.timestamp.getTime();
}

export function clearLog(): void {
  logEntries = [];
  entryCounter = 0;
}

export function recordRebalance(
  system: SystemSource,
  executed: boolean,
  details: string
): StenographerEntry {
  return record(
    system,
    executed ? 'REBALANCE_EXECUTED' : 'REBALANCE_SKIPPED',
    details
  );
}

export function recordDrift(
  system: SystemSource,
  driftPercent: number,
  threshold: number
): StenographerEntry {
  const exceeded = driftPercent > threshold;
  const details = `Drift ${driftPercent.toFixed(2)}%. Threshold ${threshold.toFixed(2)}%.`;
  
  return record(
    system,
    exceeded ? 'DRIFT_THRESHOLD_EXCEEDED' : 'DRIFT_THRESHOLD_APPROACHED',
    details
  );
}

export function recordWeightCap(
  system: SystemSource,
  cappedEntity: string,
  originalWeight: number,
  cappedWeight: number
): StenographerEntry {
  const details = `${cappedEntity} capped. ${(originalWeight * 100).toFixed(2)}% → ${(cappedWeight * 100).toFixed(2)}%. Excess redistributed pro-rata.`;
  
  return record(system, 'WEIGHT_CAP_ENFORCED', details);
}

export function recordStressTest(
  system: SystemSource,
  scenario: string,
  passed: boolean,
  drawdown?: number
): StenographerEntry {
  const drawdownStr = drawdown !== undefined ? ` Drawdown ${(drawdown * 100).toFixed(1)}%.` : '';
  const details = `Scenario ${scenario}.${drawdownStr}`;
  
  return record(
    system,
    passed ? 'STRESS_TEST_PASSED' : 'STRESS_TEST_FAILED',
    details
  );
}

export function recordTrackingError(
  system: SystemSource,
  trackingError: number,
  limit: number
): StenographerEntry {
  const breached = trackingError > limit;
  const details = `Tracking error ${(trackingError * 100).toFixed(3)}%. Limit ${(limit * 100).toFixed(2)}%.`;
  
  return record(
    system,
    breached ? 'TRACKING_ERROR_BREACHED' : 'TRACKING_ERROR_CALCULATED',
    details
  );
}

export function recordNAV(
  system: SystemSource,
  nav: number,
  previousNav?: number
): StenographerEntry {
  const changeStr = previousNav !== undefined 
    ? ` Change ${((nav - previousNav) / previousNav * 100).toFixed(3)}%.`
    : '';
  const details = `NAV $${nav.toFixed(2)}.${changeStr}`;
  
  return record(system, 'NAV_CALCULATED', details);
}

export function recordExpenseDrag(
  system: SystemSource,
  drag: number,
  periodDays: number
): StenographerEntry {
  const details = `Expense drag $${drag.toFixed(4)} over ${periodDays} days.`;
  
  return record(system, 'EXPENSE_DRAG_APPLIED', details);
}

export function recordConstituent(
  system: SystemSource,
  action: 'added' | 'removed',
  constituentId: string,
  reason?: string
): StenographerEntry {
  const reasonStr = reason ? ` Reason: ${reason}` : '';
  const details = `${constituentId}.${reasonStr}`;
  
  return record(
    system,
    action === 'added' ? 'CONSTITUENT_ADDED' : 'CONSTITUENT_REMOVED',
    details
  );
}

export function recordShrug(system: SystemSource, daysSinceLastEvent: number): StenographerEntry {
  const details = `No significant activity for ${daysSinceLastEvent} days.`;
  
  return record(system, 'SYSTEM_SHRUG', details);
}

// ========================================
// HIGH-RISK INSTRUMENT RECORDING HELPERS
// ========================================

export function recordCryptoCreation(
  assetId: string,
  assetType: 'canon_coin' | 'meme_coin' | 'utility_token' | 'defi_experiment',
  stewardId: string,
  firmId?: string
): StenographerEntry {
  const firmStr = firmId ? ` Firm: ${firmId}.` : '';
  const details = `Asset ${assetId}. Type: ${assetType}. Steward: ${stewardId}.${firmStr}`;
  
  return record('CRYPTO', 'CRYPTO_ASSET_CREATED', details);
}

export function recordCryptoBeliefUpdate(
  assetId: string,
  beliefScore: number,
  observationCount: number
): StenographerEntry {
  const details = `Asset ${assetId}. Belief: ${beliefScore.toFixed(4)}. Observations: ${observationCount}.`;
  
  return record('CRYPTO', 'CRYPTO_BELIEF_UPDATED', details);
}

export function recordCryptoDecay(
  assetId: string,
  previousScore: number,
  newScore: number,
  daysSinceLastActivity: number
): StenographerEntry {
  const details = `Asset ${assetId}. Decay ${previousScore.toFixed(4)} → ${newScore.toFixed(4)}. Inactive ${daysSinceLastActivity} days.`;
  
  return record('CRYPTO', 'CRYPTO_DECAY_APPLIED', details);
}

export function recordCryptoReinforcement(
  assetId: string,
  reinforcementType: string,
  newBeliefScore: number
): StenographerEntry {
  const details = `Asset ${assetId}. Reinforcement: ${reinforcementType}. New belief: ${newBeliefScore.toFixed(4)}.`;
  
  return record('CRYPTO', 'CRYPTO_REINFORCED', details);
}

export function recordCryptoCollapse(
  assetId: string,
  finalBeliefScore: number,
  reason: string
): StenographerEntry {
  const details = `Asset ${assetId}. Final belief: ${finalBeliefScore.toFixed(4)}. Reason: ${reason}.`;
  
  return record('CRYPTO', 'CRYPTO_COLLAPSED', details);
}

export function recordCryptoAbandonment(
  assetId: string,
  daysSinceActivity: number
): StenographerEntry {
  const details = `Asset ${assetId}. Inactive ${daysSinceActivity} days. Marked abandoned.`;
  
  return record('CRYPTO', 'CRYPTO_ABANDONED', details);
}

export function recordJunkBondIssuance(
  bondId: string,
  issuerId: string,
  principal: number,
  isZeroCoupon: boolean
): StenographerEntry {
  const couponStr = isZeroCoupon ? 'Zero-coupon.' : 'Coupon-bearing.';
  const details = `Bond ${bondId}. Issuer: ${issuerId}. Principal: $${principal.toFixed(2)}. ${couponStr}`;
  
  return record('JUNK_BOND', 'JUNK_BOND_ISSUED', details);
}

export function recordJunkBondDefault(
  bondId: string,
  reason: string,
  recoveryRate: number
): StenographerEntry {
  const details = `Bond ${bondId}. Reason: ${reason}. Recovery: ${(recoveryRate * 100).toFixed(1)}%.`;
  
  return record('JUNK_BOND', 'JUNK_BOND_DEFAULTED', details);
}

export function recordJunkBondDistressed(
  bondId: string,
  distressIndicator: string
): StenographerEntry {
  const details = `Bond ${bondId}. Indicator: ${distressIndicator}.`;
  
  return record('JUNK_BOND', 'JUNK_BOND_DISTRESSED', details);
}

export function recordJunkBondRecovery(
  bondId: string,
  recoveryAmount: number
): StenographerEntry {
  const details = `Bond ${bondId}. Recovery: $${recoveryAmount.toFixed(2)}.`;
  
  return record('JUNK_BOND', 'JUNK_BOND_RECOVERED', details);
}

export function recordPoolCreation(
  poolId: string,
  asset1: string,
  asset2: string,
  stewardId: string
): StenographerEntry {
  const details = `Pool ${poolId}. Pair: ${asset1}/${asset2}. Steward: ${stewardId}.`;
  
  return record('LIQUIDITY_POOL', 'POOL_CREATED', details);
}

export function recordPoolSwap(
  poolId: string,
  assetIn: string,
  amountIn: number,
  assetOut: string,
  amountOut: number
): StenographerEntry {
  const details = `Pool ${poolId}. Swap ${amountIn.toFixed(4)} ${assetIn} → ${amountOut.toFixed(4)} ${assetOut}.`;
  
  return record('LIQUIDITY_POOL', 'POOL_SWAP_EXECUTED', details);
}

export function recordPoolLiquidity(
  poolId: string,
  action: 'added' | 'removed',
  amount1: number,
  asset1: string,
  amount2: number,
  asset2: string
): StenographerEntry {
  const details = `Pool ${poolId}. ${action === 'added' ? 'Added' : 'Removed'}: ${amount1.toFixed(4)} ${asset1}, ${amount2.toFixed(4)} ${asset2}.`;
  
  return record(
    'LIQUIDITY_POOL',
    action === 'added' ? 'POOL_LIQUIDITY_ADDED' : 'POOL_LIQUIDITY_REMOVED',
    details
  );
}

export function recordPoolDrained(
  poolId: string,
  remainingAsset: string,
  remainingAmount: number
): StenographerEntry {
  const details = `Pool ${poolId}. Drained. Remaining: ${remainingAmount.toFixed(4)} ${remainingAsset}.`;
  
  return record('LIQUIDITY_POOL', 'POOL_DRAINED', details);
}

export function recordPoolCollapse(
  poolId: string,
  reason: string
): StenographerEntry {
  const details = `Pool ${poolId}. Collapse. Reason: ${reason}.`;
  
  return record('LIQUIDITY_POOL', 'POOL_COLLAPSED', details);
}

// ========================================
// OPTIONS RECORDING HELPERS
// ========================================

export function recordOptionCreation(
  optionId: string,
  optionType: 'call' | 'put',
  underlyingId: string,
  strikePrice: number,
  expirationDays: number,
  premium: number,
  stewardId: string
): StenographerEntry {
  const details = `Option ${optionId}. Type: ${optionType.toUpperCase()}. Underlying: ${underlyingId}. Strike: $${strikePrice.toFixed(2)}. Expiry: ${expirationDays}d. Premium: $${premium.toFixed(2)}. Steward: ${stewardId}.`;
  
  return record('OPTIONS', 'OPTION_CREATED', details);
}

export function recordOptionExpiration(
  optionId: string,
  outcome: 'itm' | 'otm' | 'atm',
  finalValue: number
): StenographerEntry {
  const details = `Option ${optionId}. Outcome: ${outcome.toUpperCase()}. Final value: $${finalValue.toFixed(2)}.`;
  
  return record('OPTIONS', 'OPTION_EXPIRED', details);
}

export function recordOptionExercise(
  optionId: string,
  settlementAmount: number
): StenographerEntry {
  const details = `Option ${optionId}. Settlement: $${settlementAmount.toFixed(2)}.`;
  
  return record('OPTIONS', 'OPTION_EXERCISED', details);
}

export function recordOptionSettlement(
  optionId: string,
  pnl: number,
  isProfit: boolean
): StenographerEntry {
  const direction = isProfit ? 'Profit' : 'Loss';
  const details = `Option ${optionId}. ${direction}: $${Math.abs(pnl).toFixed(2)}.`;
  
  return record('OPTIONS', 'OPTION_SETTLED', details);
}

export function recordPremiumPayment(
  optionId: string,
  amount: number,
  payerId: string
): StenographerEntry {
  const details = `Option ${optionId}. Premium: $${amount.toFixed(2)}. Payer: ${payerId}.`;
  
  return record('OPTIONS', 'OPTION_PREMIUM_PAID', details);
}

export function recordMarginPosted(
  optionId: string,
  marginAmount: number,
  marginType: 'initial' | 'maintenance',
  stewardId: string
): StenographerEntry {
  const details = `Option ${optionId}. ${marginType.charAt(0).toUpperCase() + marginType.slice(1)} margin: $${marginAmount.toFixed(2)}. Steward: ${stewardId}.`;
  
  return record('OPTIONS', 'MARGIN_POSTED', details);
}

export function recordMarginCallTriggered(
  stewardId: string,
  shortfall: number,
  deadline: Date
): StenographerEntry {
  const details = `Steward ${stewardId}. Shortfall: $${shortfall.toFixed(2)}. Deadline: ${deadline.toISOString()}.`;
  
  return record('OPTIONS', 'MARGIN_CALL_TRIGGERED', details);
}

export function recordMarginCallResolved(
  stewardId: string,
  method: 'deposit' | 'close_positions'
): StenographerEntry {
  const details = `Steward ${stewardId}. Resolution: ${method.replace('_', ' ')}.`;
  
  return record('OPTIONS', 'MARGIN_CALL_RESOLVED', details);
}

export function recordForcedLiquidation(
  stewardId: string,
  positionsClosed: number,
  lossRealized: number
): StenographerEntry {
  const details = `Steward ${stewardId}. Positions closed: ${positionsClosed}. Loss: $${lossRealized.toFixed(2)}.`;
  
  return record('OPTIONS', 'FORCED_LIQUIDATION', details);
}

export function recordExoticConstructed(
  exoticId: string,
  exoticType: 'straddle' | 'strangle' | 'vertical_spread' | 'calendar_spread' | 'butterfly',
  legCount: number,
  totalPremium: number
): StenographerEntry {
  const details = `Exotic ${exoticId}. Type: ${exoticType.replace('_', ' ')}. Legs: ${legCount}. Total premium: $${totalPremium.toFixed(2)}.`;
  
  return record('OPTIONS', 'EXOTIC_CONSTRUCTED', details);
}

export function recordEventOptionResolved(
  optionId: string,
  eventId: string,
  eventOutcome: string,
  payout: number
): StenographerEntry {
  const details = `Option ${optionId}. Event: ${eventId}. Outcome: ${eventOutcome}. Payout: $${payout.toFixed(2)}.`;
  
  return record('OPTIONS', 'EVENT_OPTION_RESOLVED', details);
}

export function recordExposureUpdate(
  stewardId: string,
  totalExposure: number,
  maxExposure: number
): StenographerEntry {
  const pct = ((totalExposure / maxExposure) * 100).toFixed(1);
  const details = `Steward ${stewardId}. Exposure: $${totalExposure.toFixed(2)} of $${maxExposure.toFixed(2)} (${pct}%).`;
  
  return record('OPTIONS', 'OPTION_EXPOSURE_UPDATED', details);
}
