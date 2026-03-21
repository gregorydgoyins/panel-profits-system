/**
 * METAREALIST INTEGRATION SERVICE
 * 
 * Wires together the Simulation Orchestrator, Competency Debt Ledger,
 * and Epoch Echo System with the Visibility Layer.
 * 
 * TONAL COVENANT COMPLIANCE:
 * This integration layer ensures:
 * - Events flow through visibility filtering before reaching players
 * - Autopsies incorporate competency debt for clarity scaling
 * - Echo maps are filtered by player tier
 * - All messaging uses institutional language (humbling, not punitive)
 * 
 * THE CORE PHILOSOPHY:
 * The player is always one of 500,000 actors. Their growth opens windows
 * into how much they can't control. Skill improves survival, not dominance.
 * The market is bigger than any single participant.
 */

import {
  simulationOrchestrator,
  type OrchestratorEvent,
  type TickResult,
  type MarketStressLevel
} from './simulationOrchestratorService.js';

import {
  competencyDebtLedger,
  type SectorDebt,
  type AutopsyClarity
} from './competencyDebtLedgerService.js';

import {
  epochEchoSystem,
  type NewsEcho,
  type EchoMapView
} from './epochEchoSystemService.js';

import {
  filterEngineOutput,
  type GateContext,
  type FilteredOutput
} from '../visibility/visibilityGateService.js';

import {
  CareerTier,
  getVisibilityTier,
  VisibilityTier
} from '../visibility/visibilityTierService.js';

import {
  translateEngineEvent,
  translateWhyQuestion,
  FORBIDDEN_TERMS
} from '../visibility/institutionalLanguageService.js';

import {
  queueAutopsy,
  getRevealedAutopsies,
  type AutopsyRecord
} from '../visibility/autopsyPipelineService.js';

import { AssetClass } from '../../data/canonicalFirms.js';

export interface PlayerContext {
  brokerId: string;
  careerTier: CareerTier;
  firmId: string;
  currentStressLevel: MarketStressLevel;
}

export interface FilteredEvent {
  id: string;
  type: string;
  timestamp: Date;
  message: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isVisible: boolean;
  visibilityReason: string | null;
  firmDisplay: string | null;
  deskDisplay: string | null;
  echoMapAvailable: boolean;
}

export interface IntegratedAutopsy {
  eventId: string;
  eventType: string;
  occurredAt: Date;
  assetClass: AssetClass | null;
  visibleCauses: string[];
  hiddenCauseCount: number;
  claritySummary: string;
  debtImpact: string;
  recommendation: string;
}

export interface SystemSnapshot {
  currentTick: number;
  simulatedTime: Date;
  globalStress: MarketStressLevel;
  activeFirms: number;
  activeEchoes: number;
  pendingAutopsies: number;
  playerDebtSummary: {
    averageDebt: number;
    neglectedSectors: number;
    mostNeglected: string | null;
  };
}

class MetarealistIntegrationService {
  private initialized: boolean = false;
  
  public initialize(): void {
    if (this.initialized) return;
    
    simulationOrchestrator.onEvent((event) => {
      this.handleOrchestratorEvent(event);
    });
    
    simulationOrchestrator.onTick((result) => {
      this.handleTick(result);
    });
    
    this.initialized = true;
    console.log('🎭 Metarealist Integration: Initialized');
  }
  
  private handleOrchestratorEvent(event: OrchestratorEvent): void {
    if (event.type === 'NEWS_INJECTION' && event.data?.headline) {
      const echo = epochEchoSystem.createEcho({
        originEventId: event.id,
        headline: event.data.headline,
        originFirmIds: event.firmId ? [event.firmId] : [],
        assetClassAffected: event.assetClass || 'ALL',
        severity: event.severity
      });
      
      console.log(`📡 Echo created: ${echo.id} for news: ${event.data.headline.slice(0, 50)}...`);
    }
    
    if (event.type === 'DESK_FAILURE' || event.type === 'HOUSE_FAILURE') {
      console.log(`💥 Failure event: ${event.type} at ${event.deskId || event.firmId}`);
    }
  }
  
  private handleTick(result: TickResult): void {
    const currentTime = result.simulatedTime;
    
    for (const echo of epochEchoSystem.getActiveEchoes()) {
      epochEchoSystem.updateEchoStatus(echo.id, currentTime);
    }
  }
  
  public filterEventForPlayer(
    event: OrchestratorEvent,
    playerContext: PlayerContext
  ): FilteredEvent {
    const gateContext: GateContext = {
      careerTier: playerContext.careerTier,
      stressLevel: playerContext.currentStressLevel,
      isLiveEvent: true,
      eventType: event.type
    };
    
    const filteredOutput = filterEngineOutput(
      {
        price: null,
        deskId: event.deskId,
        firmId: event.firmId,
        stressValue: event.data?.stressLevel,
        rawMessages: event.data?.headline ? [event.data.headline] : []
      },
      gateContext
    );
    
    const tierNum = this.careerTierToNumber(playerContext.careerTier);
    const isVisible = event.visibilityMinTier <= tierNum;
    
    let message: string;
    let visibilityReason: string | null = null;
    
    if (isVisible) {
      message = this.formatEventMessage(event, playerContext.careerTier);
    } else {
      message = this.getGenericEventMessage(event.type);
      visibilityReason = 'Event details available at higher career tiers.';
    }
    
    return {
      id: event.id,
      type: event.type,
      timestamp: event.timestamp,
      message,
      severity: event.severity,
      isVisible,
      visibilityReason,
      firmDisplay: filteredOutput.firmDisplay,
      deskDisplay: filteredOutput.deskDisplay,
      echoMapAvailable: event.type === 'NEWS_INJECTION' && tierNum >= 3
    };
  }
  
  private formatEventMessage(event: OrchestratorEvent, tier: CareerTier): string {
    const messages: Record<string, string> = {
      'NEWS_INJECTION': event.data?.headline || 'Market news received.',
      'DESK_STRESS': 'Execution quality monitoring elevated.',
      'DESK_FAILURE': 'Execution quality degraded at affected desk.',
      'HOUSE_FAILURE': 'Firm-wide execution disruption detected.',
      'REGULATORY_INTERVENTION': 'Regulatory conditions modified.',
      'TITAN_INVOCATION': 'Market oversight invoked.',
      'EPOCH_START': 'Market epoch transition initiated.',
      'EPOCH_END': 'Market epoch concluded.',
      'MARKET_OPEN': `${event.data?.firmName || 'Market'} session opened.`,
      'MARKET_CLOSE': `${event.data?.firmName || 'Market'} session closed.`,
      'LIQUIDITY_SHIFT': 'Liquidity conditions shifting.'
    };
    
    return messages[event.type] || 'Market event occurred.';
  }
  
  private getGenericEventMessage(eventType: string): string {
    return 'Market conditions shifting.';
  }
  
  private careerTierToNumber(tier: CareerTier): number {
    const tierMap: Record<CareerTier, number> = {
      'CLIENT': 0,
      'ASSOCIATE': 1,
      'JUNIOR_BROKER': 2,
      'BROKER': 3,
      'SENIOR_BROKER': 4,
      'DESK_LEAD': 5,
      'PARTNER': 6,
      'PRINCIPAL': 7,
      'TITAN': 8
    };
    return tierMap[tier] ?? 0;
  }
  
  public getEchoMapForPlayer(
    echoId: string,
    playerContext: PlayerContext
  ): EchoMapView | null {
    const tierNum = this.careerTierToNumber(playerContext.careerTier);
    return epochEchoSystem.getEchoMapView(echoId, tierNum, playerContext.firmId);
  }
  
  public recordPlayerResearch(
    brokerId: string,
    assetClass: AssetClass,
    activityType: 'ARTICLE_READ' | 'TRADE_EXECUTED' | 'ANALYSIS_VIEWED' | 'ALERT_SET' | 'POSITION_HELD'
  ): SectorDebt {
    return competencyDebtLedger.recordResearch({
      brokerId,
      assetClass,
      activityType,
      debtReduction: 0,
      timestamp: new Date()
    });
  }
  
  public getPlayerAutopsies(
    brokerId: string,
    careerTier: CareerTier,
    limit: number = 10
  ): IntegratedAutopsy[] {
    const rawAutopsies = getRevealedAutopsies(brokerId, limit);
    const tierNum = this.careerTierToNumber(careerTier);
    
    return rawAutopsies.map(autopsy => {
      const assetClass = (autopsy.assetId && autopsy.assetId !== 'UNKNOWN') 
        ? autopsy.assetId as AssetClass 
        : null;
      
      let clarity: AutopsyClarity;
      if (assetClass) {
        clarity = competencyDebtLedger.getAutopsyClarity(
          brokerId,
          assetClass,
          autopsy.internalCauses.length
        );
      } else {
        clarity = {
          sector: 'GOLDEN_AGE_COMICS',
          clarityLevel: 'MEDIUM',
          visibleCauses: Math.ceil(autopsy.internalCauses.length * 0.6),
          hiddenCauses: Math.floor(autopsy.internalCauses.length * 0.4),
          message: 'Multiple factors contributed to this outcome.'
        };
      }
      
      const formatted = assetClass 
        ? competencyDebtLedger.formatAutopsyForTier(
            brokerId,
            assetClass,
            autopsy.internalCauses,
            tierNum
          )
        : { 
            visibleCauses: autopsy.internalCauses.slice(0, clarity.visibleCauses),
            summary: clarity.message
          };
      
      const debtImpact = assetClass
        ? this.formatDebtImpact(competencyDebtLedger.getSectorDebt(brokerId, assetClass))
        : 'No specific sector identified.';
      
      return {
        eventId: autopsy.id,
        eventType: autopsy.eventType,
        occurredAt: autopsy.timestamp,
        assetClass,
        visibleCauses: formatted.visibleCauses,
        hiddenCauseCount: clarity.hiddenCauses,
        claritySummary: formatted.summary,
        debtImpact,
        recommendation: assetClass 
          ? competencyDebtLedger.getResearchRecommendation(brokerId)
          : 'Continue monitoring market conditions.'
      };
    });
  }
  
  private formatDebtImpact(debt: SectorDebt): string {
    switch (debt.debtLevel) {
      case 'CURRENT':
        return 'Sector research is current. Full clarity available.';
      case 'STALE':
        return 'Sector research is slightly dated. Mostly clear analysis.';
      case 'NEGLECTED':
        return 'Sector shows research gaps. Some factors may be unclear.';
      case 'DISTANT':
        return 'Significant research gap. Multiple factors obscured.';
      case 'UNKNOWN':
        return 'Sector unfamiliar. Consider focused research for future events.';
    }
  }
  
  public queueEventForAutopsy(
    event: OrchestratorEvent,
    affectedBrokerIds: string[],
    causes: string[]
  ): void {
    for (const brokerId of affectedBrokerIds) {
      const triggerType = event.type === 'DESK_FAILURE' ? 'DESK_FAILURE' :
                          event.type === 'REGULATORY_INTERVENTION' ? 'REGULATORY_INTERVENTION' :
                          event.type === 'TITAN_INVOCATION' ? 'TITAN_INVOCATION' : 'LOSS';
      queueAutopsy(
        brokerId,
        triggerType as any,
        event.type,
        event.assetClass || 'UNKNOWN',
        causes
      );
    }
  }
  
  public getSystemSnapshot(brokerId: string): SystemSnapshot {
    const globalState = simulationOrchestrator.getGlobalState();
    const debtSummary = competencyDebtLedger.getLedgerSummary(brokerId);
    const autopsies = getRevealedAutopsies(brokerId, 100);
    
    return {
      currentTick: globalState.tickCount,
      simulatedTime: globalState.simulatedTime,
      globalStress: globalState.stressLevel,
      activeFirms: globalState.totalActiveFirms,
      activeEchoes: epochEchoSystem.getEchoCount().active,
      pendingAutopsies: autopsies.filter(a => !a.revealedAt).length,
      playerDebtSummary: {
        averageDebt: debtSummary.averageDebt,
        neglectedSectors: debtSummary.neglectedCount,
        mostNeglected: debtSummary.worstSector
      }
    };
  }
  
  public answerPlayerQuestion(
    question: string,
    playerContext: PlayerContext,
    isLiveEvent: boolean
  ): string {
    if (isLiveEvent && question.toLowerCase().includes('why')) {
      return translateWhyQuestion();
    }
    
    return 'Market conditions continue to evolve. Analysis available post-resolution.';
  }
  
  public accumulateDailyDebt(brokerId: string): void {
    competencyDebtLedger.accumulateDebt(brokerId, 1);
  }
  
  public startSimulation(): void {
    this.initialize();
    simulationOrchestrator.start();
    console.log('🎬 Metarealist Simulation: Started');
  }
  
  public stopSimulation(): void {
    simulationOrchestrator.stop();
    console.log('🛑 Metarealist Simulation: Stopped');
  }
  
  public manualTick(): Promise<TickResult> {
    return simulationOrchestrator.tick();
  }
  
  public injectNews(params: {
    headline: string;
    scope: 'single' | 'basket' | 'market';
    assetClass?: AssetClass;
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    source: string;
  }): string {
    return simulationOrchestrator.injectNews(params);
  }
}

export const metarealistIntegration = new MetarealistIntegrationService();

export {
  MetarealistIntegrationService
};
