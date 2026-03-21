/**
 * COMPETENCY DEBT LEDGER SERVICE
 * 
 * Tracks sectors the player neglects. Accumulated debt affects autopsy clarity
 * when events hit those sectors.
 * 
 * TONAL COVENANT COMPLIANCE:
 * - Debt is not punishment - it's research gaps
 * - Autopsies with high debt say "Multiple contributing factors obscured by research gaps"
 * - NOT: "You should have studied this sector"
 * - The market operated with or without your attention
 * 
 * DEBT MECHANICS:
 * - Each sector accumulates debt over time if not researched
 * - Research activity reduces debt
 * - When a crisis hits, debt determines autopsy clarity
 * - High debt = multiple plausible causes, low certainty
 * - Low debt = clean cause-and-effect, high certainty
 * 
 * DEBT LEVELS (per sector):
 * - 0.0-0.2: CURRENT - Clear autopsies, full causal chain visible
 * - 0.2-0.4: STALE - Mostly clear, some contributing factors unnamed
 * - 0.4-0.6: NEGLECTED - Multiple plausible causes, probabilities shown
 * - 0.6-0.8: DISTANT - "Factors obscured by research gaps"
 * - 0.8-1.0: UNKNOWN - "Causation unclear. Consider sector research."
 */

import { AssetClass, ASSET_CLASSES } from '../../data/canonicalFirms.js';

export type DebtLevel = 'CURRENT' | 'STALE' | 'NEGLECTED' | 'DISTANT' | 'UNKNOWN';

export interface SectorDebt {
  assetClass: AssetClass;
  debtValue: number;
  debtLevel: DebtLevel;
  lastResearchedAt: Date | null;
  daysSinceResearch: number;
  researchCount: number;
}

export interface DebtLedger {
  brokerId: string;
  sectors: Map<AssetClass, SectorDebt>;
  totalDebt: number;
  averageDebt: number;
  lastUpdatedAt: Date;
}

export interface AutopsyClarity {
  sector: AssetClass;
  clarityLevel: 'FULL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'MINIMAL';
  visibleCauses: number;
  hiddenCauses: number;
  message: string;
}

export interface ResearchActivity {
  brokerId: string;
  assetClass: AssetClass;
  activityType: 'ARTICLE_READ' | 'TRADE_EXECUTED' | 'ANALYSIS_VIEWED' | 'ALERT_SET' | 'POSITION_HELD';
  debtReduction: number;
  timestamp: Date;
}

const DEBT_LEVEL_THRESHOLDS: Record<DebtLevel, [number, number]> = {
  'CURRENT': [0, 0.2],
  'STALE': [0.2, 0.4],
  'NEGLECTED': [0.4, 0.6],
  'DISTANT': [0.6, 0.8],
  'UNKNOWN': [0.8, 1.0]
};

const CLARITY_BY_DEBT: Record<DebtLevel, AutopsyClarity['clarityLevel']> = {
  'CURRENT': 'FULL',
  'STALE': 'HIGH',
  'NEGLECTED': 'MEDIUM',
  'DISTANT': 'LOW',
  'UNKNOWN': 'MINIMAL'
};

const AUTOPSY_MESSAGES: Record<DebtLevel, string> = {
  'CURRENT': 'Full causal chain visible. Primary factors identified.',
  'STALE': 'Primary causes identified. Some contributing factors may be unnamed.',
  'NEGLECTED': 'Multiple plausible causes identified. Probabilities shown.',
  'DISTANT': 'Multiple contributing factors obscured by research gaps.',
  'UNKNOWN': 'Causation unclear. Consider sector research to improve future clarity.'
};

const DEBT_ACCUMULATION_RATE = 0.005;

const RESEARCH_REDUCTION: Record<ResearchActivity['activityType'], number> = {
  'ARTICLE_READ': 0.03,
  'TRADE_EXECUTED': 0.08,
  'ANALYSIS_VIEWED': 0.05,
  'ALERT_SET': 0.02,
  'POSITION_HELD': 0.01
};

class CompetencyDebtLedgerService {
  private ledgers: Map<string, DebtLedger> = new Map();
  private researchHistory: ResearchActivity[] = [];
  
  public getOrCreateLedger(brokerId: string): DebtLedger {
    if (!this.ledgers.has(brokerId)) {
      const sectors = new Map<AssetClass, SectorDebt>();
      
      for (const assetClass of ASSET_CLASSES) {
        sectors.set(assetClass, {
          assetClass,
          debtValue: 0.5,
          debtLevel: 'NEGLECTED',
          lastResearchedAt: null,
          daysSinceResearch: Infinity,
          researchCount: 0
        });
      }
      
      this.ledgers.set(brokerId, {
        brokerId,
        sectors,
        totalDebt: ASSET_CLASSES.length * 0.5,
        averageDebt: 0.5,
        lastUpdatedAt: new Date()
      });
    }
    
    return this.ledgers.get(brokerId)!;
  }
  
  public getSectorDebt(brokerId: string, assetClass: AssetClass): SectorDebt {
    const ledger = this.getOrCreateLedger(brokerId);
    return ledger.sectors.get(assetClass) || {
      assetClass,
      debtValue: 1.0,
      debtLevel: 'UNKNOWN',
      lastResearchedAt: null,
      daysSinceResearch: Infinity,
      researchCount: 0
    };
  }
  
  public recordResearch(activity: ResearchActivity): SectorDebt {
    const ledger = this.getOrCreateLedger(activity.brokerId);
    const sector = ledger.sectors.get(activity.assetClass);
    
    if (!sector) {
      throw new Error(`Unknown asset class: ${activity.assetClass}`);
    }
    
    const reduction = RESEARCH_REDUCTION[activity.activityType] || 0.02;
    sector.debtValue = Math.max(0, sector.debtValue - reduction);
    sector.debtLevel = this.calculateDebtLevel(sector.debtValue);
    sector.lastResearchedAt = activity.timestamp;
    sector.daysSinceResearch = 0;
    sector.researchCount++;
    
    this.recalculateLedgerTotals(ledger);
    
    this.researchHistory.push(activity);
    if (this.researchHistory.length > 10000) {
      this.researchHistory = this.researchHistory.slice(-5000);
    }
    
    return sector;
  }
  
  public accumulateDebt(brokerId: string, daysPassed: number = 1): void {
    const ledger = this.getOrCreateLedger(brokerId);
    
    for (const [assetClass, sector] of ledger.sectors) {
      const accumulation = DEBT_ACCUMULATION_RATE * daysPassed;
      sector.debtValue = Math.min(1.0, sector.debtValue + accumulation);
      sector.debtLevel = this.calculateDebtLevel(sector.debtValue);
      sector.daysSinceResearch += daysPassed;
    }
    
    this.recalculateLedgerTotals(ledger);
    ledger.lastUpdatedAt = new Date();
  }
  
  private calculateDebtLevel(value: number): DebtLevel {
    if (value <= DEBT_LEVEL_THRESHOLDS['CURRENT'][1]) return 'CURRENT';
    if (value <= DEBT_LEVEL_THRESHOLDS['STALE'][1]) return 'STALE';
    if (value <= DEBT_LEVEL_THRESHOLDS['NEGLECTED'][1]) return 'NEGLECTED';
    if (value <= DEBT_LEVEL_THRESHOLDS['DISTANT'][1]) return 'DISTANT';
    return 'UNKNOWN';
  }
  
  private recalculateLedgerTotals(ledger: DebtLedger): void {
    let total = 0;
    for (const sector of ledger.sectors.values()) {
      total += sector.debtValue;
    }
    ledger.totalDebt = total;
    ledger.averageDebt = total / ledger.sectors.size;
  }
  
  public getAutopsyClarity(brokerId: string, assetClass: AssetClass, totalCauses: number): AutopsyClarity {
    const sector = this.getSectorDebt(brokerId, assetClass);
    const clarityLevel = CLARITY_BY_DEBT[sector.debtLevel];
    
    const visibilityRatios: Record<AutopsyClarity['clarityLevel'], number> = {
      'FULL': 1.0,
      'HIGH': 0.85,
      'MEDIUM': 0.6,
      'LOW': 0.35,
      'MINIMAL': 0.15
    };
    
    const ratio = visibilityRatios[clarityLevel];
    const visibleCauses = Math.max(1, Math.round(totalCauses * ratio));
    const hiddenCauses = totalCauses - visibleCauses;
    
    return {
      sector: assetClass,
      clarityLevel,
      visibleCauses,
      hiddenCauses,
      message: AUTOPSY_MESSAGES[sector.debtLevel]
    };
  }
  
  public formatAutopsyForTier(
    brokerId: string,
    assetClass: AssetClass,
    causes: string[],
    careerTier: number
  ): { visibleCauses: string[]; summary: string } {
    const clarity = this.getAutopsyClarity(brokerId, assetClass, causes.length);
    
    const sortedCauses = [...causes];
    const visibleCauses = sortedCauses.slice(0, clarity.visibleCauses);
    
    let summary: string;
    
    if (clarity.clarityLevel === 'FULL') {
      summary = `Analysis complete. ${causes.length} contributing factor${causes.length > 1 ? 's' : ''} identified.`;
    } else if (clarity.clarityLevel === 'HIGH') {
      summary = `Primary causes identified. ${clarity.hiddenCauses > 0 ? `${clarity.hiddenCauses} additional factor${clarity.hiddenCauses > 1 ? 's' : ''} may have contributed.` : ''}`;
    } else if (clarity.clarityLevel === 'MEDIUM') {
      summary = `Multiple factors identified. Probability weights shown. ${clarity.hiddenCauses} contributing factors remain unnamed.`;
    } else if (clarity.clarityLevel === 'LOW') {
      summary = clarity.message;
    } else {
      summary = clarity.message;
    }
    
    if (careerTier >= 7 && clarity.hiddenCauses > 0) {
      summary += ` [${clarity.hiddenCauses} additional causes available with sector research]`;
    }
    
    return { visibleCauses, summary };
  }
  
  public getMostNeglectedSectors(brokerId: string, count: number = 5): SectorDebt[] {
    const ledger = this.getOrCreateLedger(brokerId);
    const sectors = Array.from(ledger.sectors.values());
    
    return sectors
      .sort((a, b) => b.debtValue - a.debtValue)
      .slice(0, count);
  }
  
  public getMostResearchedSectors(brokerId: string, count: number = 5): SectorDebt[] {
    const ledger = this.getOrCreateLedger(brokerId);
    const sectors = Array.from(ledger.sectors.values());
    
    return sectors
      .sort((a, b) => a.debtValue - b.debtValue)
      .slice(0, count);
  }
  
  public getLedgerSummary(brokerId: string): {
    averageDebt: number;
    sectorCount: number;
    neglectedCount: number;
    currentCount: number;
    worstSector: AssetClass | null;
    bestSector: AssetClass | null;
  } {
    const ledger = this.getOrCreateLedger(brokerId);
    
    let neglectedCount = 0;
    let currentCount = 0;
    let worstSector: AssetClass | null = null;
    let bestSector: AssetClass | null = null;
    let worstValue = -1;
    let bestValue = 2;
    
    for (const [assetClass, sector] of ledger.sectors) {
      if (sector.debtLevel === 'NEGLECTED' || sector.debtLevel === 'DISTANT' || sector.debtLevel === 'UNKNOWN') {
        neglectedCount++;
      }
      if (sector.debtLevel === 'CURRENT') {
        currentCount++;
      }
      if (sector.debtValue > worstValue) {
        worstValue = sector.debtValue;
        worstSector = assetClass;
      }
      if (sector.debtValue < bestValue) {
        bestValue = sector.debtValue;
        bestSector = assetClass;
      }
    }
    
    return {
      averageDebt: ledger.averageDebt,
      sectorCount: ledger.sectors.size,
      neglectedCount,
      currentCount,
      worstSector,
      bestSector
    };
  }
  
  public getResearchRecommendation(brokerId: string): string {
    const summary = this.getLedgerSummary(brokerId);
    
    if (summary.averageDebt < 0.25) {
      return 'Research coverage is strong across sectors.';
    } else if (summary.averageDebt < 0.5) {
      return `Consider reviewing ${summary.worstSector?.replace(/_/g, ' ').toLowerCase() || 'neglected sectors'} to improve autopsy clarity.`;
    } else if (summary.averageDebt < 0.75) {
      return `Multiple sectors show research gaps. Recent events in ${summary.worstSector?.replace(/_/g, ' ').toLowerCase() || 'these areas'} may be harder to interpret.`;
    } else {
      return 'Significant research gaps detected across sectors. Future autopsies may show limited causation visibility.';
    }
  }
}

export const competencyDebtLedger = new CompetencyDebtLedgerService();

export {
  CompetencyDebtLedgerService,
  DEBT_LEVEL_THRESHOLDS,
  AUTOPSY_MESSAGES,
  RESEARCH_REDUCTION
};
