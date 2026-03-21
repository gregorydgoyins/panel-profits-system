/**
 * PHASE 18 — EXIT / CLOSURE
 * 
 * This phase defines how games end.
 * This is the phase that prevents addiction.
 * 
 * Adds:
 * - Retirement
 * - Capital extraction
 * - System exit
 * - Historical archiving
 * - No-reset finality
 * 
 * It answers: "When is it over?"
 * Most systems never do this.
 */

export const PHASE_18_ENABLED = true;

// ═══════════════════════════════════════════════════════════════════════════
// EXIT TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type ExitType = 
  | 'GRACEFUL_RETIREMENT'   // Player chooses to exit at peak
  | 'FORCED_EXIT'           // System forces exit (blowup, inactivity)
  | 'CAPITAL_EXTRACTION'    // Partial exit, take profits
  | 'LEGACY_TRANSFER'       // Transfer to another player
  | 'ARCHIVE_ONLY';         // No value extraction, just record

export type ExitStatus = 
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'CANCELLED';

// ═══════════════════════════════════════════════════════════════════════════
// EXIT PARAMETERS
// ═══════════════════════════════════════════════════════════════════════════

export const EXIT_PARAMS = {
  GRACEFUL_EXIT_MIN_TICKS: 100,
  GRACEFUL_EXIT_BONUS: 5,
  
  EXTRACTION_TAX_RATE: 2,
  EXTRACTION_MIN_AMOUNT: 1000,
  EXTRACTION_COOLDOWN_TICKS: 20,
  
  INACTIVITY_WARNING_TICKS: 50,
  INACTIVITY_FORCE_EXIT_TICKS: 100,
  
  LEGACY_TRANSFER_TAX: 10,
  LEGACY_MIN_REPUTATION: 70,
  
  ARCHIVE_RETENTION_DAYS: 365
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// EXIT REQUEST
// ═══════════════════════════════════════════════════════════════════════════

export interface ExitRequest {
  id: string;
  playerId: string;
  type: ExitType;
  requestedAt: Date;
  amount: number | null;
  recipientId: string | null;
  reason: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXIT RESULT
// ═══════════════════════════════════════════════════════════════════════════

export interface ExitResult {
  requestId: string;
  status: ExitStatus;
  type: ExitType;
  
  grossValue: number;
  taxesPaid: number;
  bonusEarned: number;
  netValue: number;
  
  finalStats: FinalStats;
  legacyRecord: LegacyRecord | null;
  
  completedAt: Date | null;
  error: string | null;
}

export interface FinalStats {
  ticksPlayed: number;
  totalTrades: number;
  lifetimePnL: number;
  peakValue: number;
  finalValue: number;
  winRate: number;
  maxDrawdown: number;
  scarsReceived: number;
  liquidationsForced: number;
  achievementsEarned: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// LEGACY RECORD (Historical Archive)
// ═══════════════════════════════════════════════════════════════════════════

export interface LegacyRecord {
  id: string;
  playerId: string;
  displayName: string;
  
  activeFrom: Date;
  activeTo: Date;
  
  exitType: ExitType;
  exitReason: string;
  
  finalStats: FinalStats;
  
  memorableTradesCount: number;
  biggestWin: number;
  biggestLoss: number;
  
  legacyTier: 'FORGOTTEN' | 'REMEMBERED' | 'NOTABLE' | 'LEGENDARY' | 'IMMORTAL';
  
  epitaph: string;
  
  archivedAt: Date;
  expiresAt: Date | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATE EXIT
// ═══════════════════════════════════════════════════════════════════════════

export interface ExitValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
  estimatedNetValue: number;
}

export function validateExit(
  request: ExitRequest,
  currentValue: number,
  ticksActive: number,
  reputation: number,
  lastExtractionTick: number | null,
  currentTick: number
): ExitValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  let estimatedNetValue = currentValue;
  
  switch (request.type) {
    case 'GRACEFUL_RETIREMENT':
      if (ticksActive < EXIT_PARAMS.GRACEFUL_EXIT_MIN_TICKS) {
        errors.push(`Graceful exit requires ${EXIT_PARAMS.GRACEFUL_EXIT_MIN_TICKS} ticks (have ${ticksActive})`);
      } else {
        const bonus = currentValue * (EXIT_PARAMS.GRACEFUL_EXIT_BONUS / 100);
        estimatedNetValue = currentValue + bonus;
      }
      break;
      
    case 'CAPITAL_EXTRACTION':
      if (!request.amount) {
        errors.push('Extraction amount required');
      } else if (request.amount < EXIT_PARAMS.EXTRACTION_MIN_AMOUNT) {
        errors.push(`Minimum extraction: ${EXIT_PARAMS.EXTRACTION_MIN_AMOUNT}`);
      } else if (request.amount > currentValue * 0.5) {
        warnings.push('Extracting >50% may trigger liquidation pressure');
      }
      
      if (lastExtractionTick !== null) {
        const ticksSinceExtraction = currentTick - lastExtractionTick;
        if (ticksSinceExtraction < EXIT_PARAMS.EXTRACTION_COOLDOWN_TICKS) {
          errors.push(`Extraction cooldown: ${EXIT_PARAMS.EXTRACTION_COOLDOWN_TICKS - ticksSinceExtraction} ticks remaining`);
        }
      }
      
      if (request.amount) {
        const tax = request.amount * (EXIT_PARAMS.EXTRACTION_TAX_RATE / 100);
        estimatedNetValue = request.amount - tax;
      }
      break;
      
    case 'LEGACY_TRANSFER':
      if (!request.recipientId) {
        errors.push('Recipient required for legacy transfer');
      }
      if (reputation < EXIT_PARAMS.LEGACY_MIN_REPUTATION) {
        errors.push(`Legacy transfer requires ${EXIT_PARAMS.LEGACY_MIN_REPUTATION} reputation (have ${reputation})`);
      }
      const transferTax = currentValue * (EXIT_PARAMS.LEGACY_TRANSFER_TAX / 100);
      estimatedNetValue = currentValue - transferTax;
      warnings.push(`${EXIT_PARAMS.LEGACY_TRANSFER_TAX}% transfer tax applies`);
      break;
      
    case 'FORCED_EXIT':
      warnings.push('Forced exit: no bonus, standard taxes apply');
      const forcedTax = currentValue * (EXIT_PARAMS.EXTRACTION_TAX_RATE / 100);
      estimatedNetValue = currentValue - forcedTax;
      break;
      
    case 'ARCHIVE_ONLY':
      estimatedNetValue = 0;
      warnings.push('Archive-only exit: no capital returned');
      break;
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    estimatedNetValue
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// PROCESS EXIT
// ═══════════════════════════════════════════════════════════════════════════

export function processExit(
  request: ExitRequest,
  currentValue: number,
  ticksActive: number,
  stats: FinalStats
): ExitResult {
  const validation = validateExit(
    request,
    currentValue,
    ticksActive,
    50,
    null,
    ticksActive
  );
  
  if (!validation.valid) {
    return {
      requestId: request.id,
      status: 'CANCELLED',
      type: request.type,
      grossValue: 0,
      taxesPaid: 0,
      bonusEarned: 0,
      netValue: 0,
      finalStats: stats,
      legacyRecord: null,
      completedAt: null,
      error: validation.errors.join('; ')
    };
  }
  
  let grossValue = currentValue;
  let taxesPaid = 0;
  let bonusEarned = 0;
  
  switch (request.type) {
    case 'GRACEFUL_RETIREMENT':
      bonusEarned = currentValue * (EXIT_PARAMS.GRACEFUL_EXIT_BONUS / 100);
      break;
      
    case 'CAPITAL_EXTRACTION':
      grossValue = request.amount || 0;
      taxesPaid = grossValue * (EXIT_PARAMS.EXTRACTION_TAX_RATE / 100);
      break;
      
    case 'LEGACY_TRANSFER':
      taxesPaid = grossValue * (EXIT_PARAMS.LEGACY_TRANSFER_TAX / 100);
      break;
      
    case 'FORCED_EXIT':
      taxesPaid = grossValue * (EXIT_PARAMS.EXTRACTION_TAX_RATE / 100);
      break;
      
    case 'ARCHIVE_ONLY':
      grossValue = 0;
      break;
  }
  
  const netValue = grossValue + bonusEarned - taxesPaid;
  
  const legacyRecord = createLegacyRecord(request, stats);
  
  return {
    requestId: request.id,
    status: 'COMPLETED',
    type: request.type,
    grossValue,
    taxesPaid,
    bonusEarned,
    netValue,
    finalStats: stats,
    legacyRecord,
    completedAt: new Date(),
    error: null
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CREATE LEGACY RECORD
// ═══════════════════════════════════════════════════════════════════════════

function createLegacyRecord(
  request: ExitRequest,
  stats: FinalStats
): LegacyRecord {
  const legacyTier = calculateLegacyTier(stats);
  const epitaph = generateEpitaph(stats, request.type, legacyTier);
  
  const now = new Date();
  const expiresAt = legacyTier === 'IMMORTAL' ? null : 
    new Date(now.getTime() + EXIT_PARAMS.ARCHIVE_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  
  return {
    id: `LEGACY-${request.playerId}-${now.getTime()}`,
    playerId: request.playerId,
    displayName: request.playerId,
    activeFrom: new Date(now.getTime() - stats.ticksPlayed * 1000),
    activeTo: now,
    exitType: request.type,
    exitReason: request.reason,
    finalStats: stats,
    memorableTradesCount: Math.floor(stats.totalTrades * 0.1),
    biggestWin: stats.peakValue - stats.finalValue > 0 ? stats.peakValue * 0.1 : 0,
    biggestLoss: stats.maxDrawdown > 0 ? stats.peakValue * (stats.maxDrawdown / 100) : 0,
    legacyTier,
    epitaph,
    archivedAt: now,
    expiresAt
  };
}

function calculateLegacyTier(stats: FinalStats): 'FORGOTTEN' | 'REMEMBERED' | 'NOTABLE' | 'LEGENDARY' | 'IMMORTAL' {
  const score = 
    (stats.ticksPlayed / 100) +
    (stats.lifetimePnL / 10000) +
    (stats.winRate * 50) +
    (stats.achievementsEarned * 5) -
    (stats.scarsReceived * 10) -
    (stats.liquidationsForced * 5);
  
  if (score >= 100) return 'IMMORTAL';
  if (score >= 50) return 'LEGENDARY';
  if (score >= 20) return 'NOTABLE';
  if (score >= 5) return 'REMEMBERED';
  return 'FORGOTTEN';
}

function generateEpitaph(
  stats: FinalStats,
  exitType: ExitType,
  tier: string
): string {
  if (exitType === 'FORCED_EXIT' && stats.maxDrawdown > 40) {
    return "Flew too close to the sun.";
  }
  
  if (exitType === 'GRACEFUL_RETIREMENT' && stats.winRate > 0.6) {
    return "Knew when to walk away.";
  }
  
  if (tier === 'IMMORTAL') {
    return "Their trades became legend.";
  }
  
  if (tier === 'LEGENDARY') {
    return "A name that echoes in the halls.";
  }
  
  if (stats.liquidationsForced > 3) {
    return "The market took its toll.";
  }
  
  if (stats.scarsReceived > 2) {
    return "Scarred but not forgotten.";
  }
  
  if (stats.ticksPlayed < 50) {
    return "A brief chapter in market history.";
  }
  
  return "They played the game.";
}

// ═══════════════════════════════════════════════════════════════════════════
// ARCHIVE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

export interface Archive {
  records: LegacyRecord[];
  totalPlayersArchived: number;
  immortalCount: number;
  legendaryCount: number;
  oldestRecord: Date | null;
}

export function createArchive(): Archive {
  return {
    records: [],
    totalPlayersArchived: 0,
    immortalCount: 0,
    legendaryCount: 0,
    oldestRecord: null
  };
}

export function addToArchive(archive: Archive, record: LegacyRecord): Archive {
  archive.records.push(record);
  archive.totalPlayersArchived++;
  
  if (record.legacyTier === 'IMMORTAL') archive.immortalCount++;
  if (record.legacyTier === 'LEGENDARY') archive.legendaryCount++;
  
  if (!archive.oldestRecord || record.activeFrom < archive.oldestRecord) {
    archive.oldestRecord = record.activeFrom;
  }
  
  return archive;
}

export function pruneExpiredRecords(archive: Archive): Archive {
  const now = new Date();
  archive.records = archive.records.filter(r => 
    r.expiresAt === null || r.expiresAt > now
  );
  return archive;
}

// ═══════════════════════════════════════════════════════════════════════════
// FINALITY CHECK
// ═══════════════════════════════════════════════════════════════════════════

export interface FinalityCheck {
  canReset: false;
  canUndo: false;
  reason: string;
}

export function checkFinality(exitResult: ExitResult): FinalityCheck {
  return {
    canReset: false,
    canUndo: false,
    reason: `Exit completed at ${exitResult.completedAt}. This action is permanent. No resets. No undos. The record stands.`
  };
}
