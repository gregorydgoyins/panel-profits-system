/**
 * DESK REGISTRY (Phase B2)
 * 
 * In-memory registry of all desks across all firms.
 * Desks are initialized based on firm competencies from canonicalFirms.
 * 
 * Each firm gets desks corresponding to their asset class competencies.
 * ELITE/STRONG → larger desks, WEAK/AVOID → smaller/no desks.
 * 
 * This is the single source of truth for desk state.
 */

import { 
  CANONICAL_FIRMS, 
  getFirmById,
  AssetClass, 
  ASSET_CLASSES,
  CompetencyRating 
} from '../../data/canonicalFirms.js';
import { 
  Desk, 
  DeskState, 
  DeskStateTransition,
  FirmContagionState,
  FirmState,
  FirmStateTransition,
  canTransitionDeskState,
  canTransitionFirmState,
  getDeskStateForStress,
  getFirmStateForHSI,
  DESK_STATE_ORDER,
  FIRM_STATE_ORDER
} from './deskModel.js';

const COMPETENCY_DESK_CAPITAL: Record<CompetencyRating, number> = {
  'ELITE': 500_000_000,
  'STRONG': 200_000_000,
  'PASSABLE': 75_000_000,
  'WEAK': 25_000_000,
  'AVOID': 0
};

const COMPETENCY_DESK_FLOW: Record<CompetencyRating, number> = {
  'ELITE': 50_000_000,
  'STRONG': 25_000_000,
  'PASSABLE': 10_000_000,
  'WEAK': 3_000_000,
  'AVOID': 0
};

const SIZE_TIER_MULTIPLIER: Record<string, number> = {
  'GIANT': 3.0,
  'LARGE': 2.0,
  'MID': 1.0,
  'SMALL': 0.6,
  'BOUTIQUE': 0.3
};

class DeskRegistry {
  private desks: Map<string, Desk> = new Map();
  private firmContagion: Map<string, FirmContagionState> = new Map();
  private desksByFirm: Map<string, string[]> = new Map();
  private desksByAsset: Map<AssetClass, string[]> = new Map();
  private initialized: boolean = false;

  initialize(): void {
    if (this.initialized) return;
    
    console.log('📊 Initializing Desk Registry...');
    
    for (const assetClass of ASSET_CLASSES) {
      this.desksByAsset.set(assetClass, []);
    }
    
    const activeFirms = CANONICAL_FIRMS.filter(f => !f.id.startsWith('disruptor_'));
    
    for (const firm of activeFirms) {
      const firmDesks: string[] = [];
      const sizeMultiplier = SIZE_TIER_MULTIPLIER[firm.sizeTier] || 1.0;
      
      for (const [assetClass, rating] of Object.entries(firm.competencies)) {
        if (rating === 'AVOID') continue;
        
        const baseCap = COMPETENCY_DESK_CAPITAL[rating as CompetencyRating];
        const baseFlow = COMPETENCY_DESK_FLOW[rating as CompetencyRating];
        
        if (baseCap === 0) continue;
        
        const deskId = `${firm.id}_desk_${assetClass}`;
        
        const desk: Desk = {
          id: deskId,
          firmId: firm.id,
          name: `${firm.name} ${assetClass.replace(/_/g, ' ')} Desk`,
          assetFocus: [assetClass as AssetClass],
          capitalBase: baseCap * sizeMultiplier,
          marginCapacity: baseCap * sizeMultiplier * 0.25,
          liquidityBuffer: baseCap * sizeMultiplier * 0.10,
          inventoryExposure: 0,
          fundingCost: 0.02 + (rating === 'WEAK' ? 0.01 : 0),
          reputationScore: this.getReputationFromRating(rating as CompetencyRating),
          state: 'ACTIVE',
          stateHistory: [],
          currentFlow: 0,
          maxFlowCapacity: baseFlow * sizeMultiplier
        };
        
        this.desks.set(deskId, desk);
        firmDesks.push(deskId);
        
        const assetDesks = this.desksByAsset.get(assetClass as AssetClass) || [];
        assetDesks.push(deskId);
        this.desksByAsset.set(assetClass as AssetClass, assetDesks);
      }
      
      this.desksByFirm.set(firm.id, firmDesks);
      
      this.firmContagion.set(firm.id, {
        firmId: firm.id,
        state: 'NORMAL',
        houseStressIndex: 0,
        deskStates: Object.fromEntries(firmDesks.map(id => [id, 'ACTIVE'])),
        activeDesks: firmDesks.length,
        failedDesks: 0,
        liquidityExposure: 0,
        fundingStress: 0,
        stateHistory: []
      });
    }
    
    this.initialized = true;
    console.log(`✅ Desk Registry initialized: ${this.desks.size} desks across ${this.firmContagion.size} firms`);
  }
  
  private getReputationFromRating(rating: CompetencyRating): number {
    switch (rating) {
      case 'ELITE': return 0.95;
      case 'STRONG': return 0.80;
      case 'PASSABLE': return 0.60;
      case 'WEAK': return 0.40;
      case 'AVOID': return 0.20;
    }
  }

  getDesk(deskId: string): Desk | undefined {
    return this.desks.get(deskId);
  }

  getAllDesks(): Desk[] {
    return Array.from(this.desks.values());
  }

  getDesksByFirm(firmId: string): Desk[] {
    const deskIds = this.desksByFirm.get(firmId) || [];
    return deskIds.map(id => this.desks.get(id)!).filter(Boolean);
  }

  getDesksByAsset(assetClass: AssetClass): Desk[] {
    const deskIds = this.desksByAsset.get(assetClass) || [];
    return deskIds.map(id => this.desks.get(id)!).filter(Boolean);
  }

  getActiveDesksForAsset(assetClass: AssetClass): Desk[] {
    return this.getDesksByAsset(assetClass)
      .filter(d => d.state === 'ACTIVE' || d.state === 'OVERLOADED');
  }

  getFirmContagion(firmId: string): FirmContagionState | undefined {
    return this.firmContagion.get(firmId);
  }

  getAllFirmContagion(): FirmContagionState[] {
    return Array.from(this.firmContagion.values());
  }

  updateDeskState(deskId: string, newState: DeskState, tick: number, stressScore: number, reason: string): boolean {
    const desk = this.desks.get(deskId);
    if (!desk) return false;
    
    if (!canTransitionDeskState(desk.state, newState)) {
      return false;
    }
    
    const transition: DeskStateTransition = {
      fromState: desk.state,
      toState: newState,
      tick,
      stressScore,
      reason
    };
    
    desk.stateHistory.push(transition);
    desk.state = newState;
    
    const firmContagion = this.firmContagion.get(desk.firmId);
    if (firmContagion) {
      firmContagion.deskStates[deskId] = newState;
      this.recalculateFirmDeskCounts(desk.firmId);
    }
    
    return true;
  }

  updateFirmState(firmId: string, newState: FirmState, tick: number, hsi: number, reason: string): boolean {
    const firmContagion = this.firmContagion.get(firmId);
    if (!firmContagion) return false;
    
    if (!canTransitionFirmState(firmContagion.state, newState)) {
      return false;
    }
    
    const transition: FirmStateTransition = {
      fromState: firmContagion.state,
      toState: newState,
      tick,
      hsi,
      reason
    };
    
    firmContagion.stateHistory.push(transition);
    firmContagion.state = newState;
    
    if (newState === 'HOUSE_FAILURE') {
      const firmDesks = this.desksByFirm.get(firmId) || [];
      for (const deskId of firmDesks) {
        const desk = this.desks.get(deskId);
        if (desk && desk.state !== 'FAILED') {
          this.updateDeskState(deskId, 'SUSPENDED', tick, 1.0, 'HOUSE_FAILURE cascade');
        }
      }
    }
    
    return true;
  }

  updateFirmHSI(firmId: string, hsi: number): void {
    const firmContagion = this.firmContagion.get(firmId);
    if (firmContagion) {
      firmContagion.houseStressIndex = hsi;
    }
  }

  private recalculateFirmDeskCounts(firmId: string): void {
    const firmContagion = this.firmContagion.get(firmId);
    if (!firmContagion) return;
    
    const deskIds = this.desksByFirm.get(firmId) || [];
    let active = 0;
    let failed = 0;
    
    for (const deskId of deskIds) {
      const desk = this.desks.get(deskId);
      if (desk) {
        if (desk.state === 'ACTIVE' || desk.state === 'OVERLOADED') active++;
        if (desk.state === 'FAILED') failed++;
      }
    }
    
    firmContagion.activeDesks = active;
    firmContagion.failedDesks = failed;
  }

  updateDeskFlow(deskId: string, flowDelta: number): void {
    const desk = this.desks.get(deskId);
    if (desk) {
      desk.currentFlow = Math.max(0, desk.currentFlow + flowDelta);
    }
  }

  resetEpoch(): void {
    console.log('🔄 Resetting Desk Registry for new epoch...');
    
    for (const desk of this.desks.values()) {
      desk.state = 'ACTIVE';
      desk.stateHistory = [];
      desk.currentFlow = 0;
      desk.inventoryExposure = 0;
    }
    
    for (const firmContagion of this.firmContagion.values()) {
      firmContagion.state = 'NORMAL';
      firmContagion.houseStressIndex = 0;
      firmContagion.stateHistory = [];
      firmContagion.activeDesks = this.desksByFirm.get(firmContagion.firmId)?.length || 0;
      firmContagion.failedDesks = 0;
      firmContagion.liquidityExposure = 0;
      firmContagion.fundingStress = 0;
      
      for (const deskId of Object.keys(firmContagion.deskStates)) {
        firmContagion.deskStates[deskId] = 'ACTIVE';
      }
    }
    
    console.log('✅ Desk Registry reset complete');
  }

  getStats(): { totalDesks: number; activeDesks: number; failedDesks: number; totalFirms: number; failedFirms: number } {
    let activeDesks = 0;
    let failedDesks = 0;
    
    for (const desk of this.desks.values()) {
      if (desk.state === 'ACTIVE' || desk.state === 'OVERLOADED') activeDesks++;
      if (desk.state === 'FAILED') failedDesks++;
    }
    
    let failedFirms = 0;
    for (const firm of this.firmContagion.values()) {
      if (firm.state === 'HOUSE_FAILURE') failedFirms++;
    }
    
    return {
      totalDesks: this.desks.size,
      activeDesks,
      failedDesks,
      totalFirms: this.firmContagion.size,
      failedFirms
    };
  }
}

export const deskRegistry = new DeskRegistry();
