/**
 * FLOW REROUTING ENGINE (Phase B2)
 * 
 * When a desk enters RISK_LIMITED, SUSPENDED, or FAILED:
 * - Orders routed to that desk are displaced
 * - Flow is rerouted to eligible desks (ACTIVE or OVERLOADED only)
 * - Rerouted flow increases stress on receiving desks
 * - Creates positive feedback loops
 * 
 * DETERMINISTIC: Same inputs = same routing decisions
 */

import { AssetClass, getFirmById } from '../../data/canonicalFirms.js';
import { deskRegistry } from './deskRegistry.js';
import { 
  Desk, 
  DeskState,
  FlowDisplacementLog, 
  deskAcceptsNewFlow,
  getDeskFlowCapMultiplier
} from './deskModel.js';

export interface FlowRoutingInput {
  tick: number;
  displacedFlow: Map<string, number>;
  firmAffinities: Map<string, Map<string, number>>;
}

export interface FlowRoutingOutput {
  displacementLogs: FlowDisplacementLog[];
  totalDisplacedVolume: number;
  totalReroutedVolume: number;
  failedToRoute: number;
  receivingDesks: string[];
  processingTimeMs: number;
}

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class FlowRoutingEngine {
  private initialized: boolean = false;
  private displacementLogs: FlowDisplacementLog[] = [];
  private logIdCounter: number = 0;

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;
    console.log('✅ Flow Routing Engine initialized');
  }

  getStatus(): string {
    return this.initialized ? 'READY' : 'UNINITIALIZED';
  }

  process(input: FlowRoutingInput): FlowRoutingOutput {
    const startTime = Date.now();
    // RNG kept for potential future use but not consumed - pure deterministic routing
    
    const displacementLogs: FlowDisplacementLog[] = [];
    const receivingDesksSet = new Set<string>();
    
    let totalDisplacedVolume = 0;
    let totalReroutedVolume = 0;
    let failedToRoute = 0;
    
    const allDesks = deskRegistry.getAllDesks();
    
    const desksNeedingReroute: Desk[] = allDesks.filter(d => 
      !deskAcceptsNewFlow(d.state) && d.currentFlow > 0
    );
    
    for (const sourceDesk of desksNeedingReroute) {
      const flowToDisplace = sourceDesk.currentFlow * (1 - getDeskFlowCapMultiplier(sourceDesk.state));
      
      if (flowToDisplace <= 0) continue;
      
      totalDisplacedVolume += flowToDisplace;
      
      const assetClass = sourceDesk.assetFocus[0];
      const eligibleDesks = this.findEligibleDesks(sourceDesk, assetClass, input.firmAffinities);
      
      if (eligibleDesks.length === 0) {
        failedToRoute += flowToDisplace;
        continue;
      }
      
      const routingScores = this.computeRoutingScores(eligibleDesks, input.firmAffinities);
      const sortedDesks = eligibleDesks
        .map((d, i) => ({ desk: d, score: routingScores[i] }))
        .sort((a, b) => b.score - a.score);
      
      let remainingFlow = flowToDisplace;
      
      for (const { desk: targetDesk, score } of sortedDesks) {
        if (remainingFlow <= 0) break;
        
        const availableCapacity = targetDesk.maxFlowCapacity * getDeskFlowCapMultiplier(targetDesk.state) - targetDesk.currentFlow;
        
        if (availableCapacity <= 0) continue;
        
        const flowToRoute = Math.min(remainingFlow, availableCapacity);
        
        deskRegistry.updateDeskFlow(targetDesk.id, flowToRoute);
        deskRegistry.updateDeskFlow(sourceDesk.id, -flowToRoute);
        
        totalReroutedVolume += flowToRoute;
        remainingFlow -= flowToRoute;
        receivingDesksSet.add(targetDesk.id);
        
        const log: FlowDisplacementLog = {
          id: `flow_${input.tick}_${++this.logIdCounter}`,
          fromDeskId: sourceDesk.id,
          toDeskId: targetDesk.id,
          assetClass,
          volume: flowToRoute,
          tick: input.tick,
          reason: `${sourceDesk.state} displacement`
        };
        
        displacementLogs.push(log);
        this.displacementLogs.push(log);
        
        if (this.displacementLogs.length > 1000) {
          this.displacementLogs = this.displacementLogs.slice(-500);
        }
      }
      
      if (remainingFlow > 0) {
        failedToRoute += remainingFlow;
      }
    }
    
    return {
      displacementLogs,
      totalDisplacedVolume,
      totalReroutedVolume,
      failedToRoute,
      receivingDesks: Array.from(receivingDesksSet),
      processingTimeMs: Date.now() - startTime
    };
  }

  private findEligibleDesks(
    sourceDesk: Desk, 
    assetClass: AssetClass,
    firmAffinities: Map<string, Map<string, number>>
  ): Desk[] {
    const desksForAsset = deskRegistry.getActiveDesksForAsset(assetClass);
    
    return desksForAsset.filter(d => 
      d.id !== sourceDesk.id && 
      deskAcceptsNewFlow(d.state) &&
      d.currentFlow < d.maxFlowCapacity * getDeskFlowCapMultiplier(d.state)
    );
  }

  private computeRoutingScores(
    desks: Desk[], 
    firmAffinities: Map<string, Map<string, number>>
  ): number[] {
    return desks.map(desk => {
      const firm = getFirmById(desk.firmId);
      const assetClass = desk.assetFocus[0];
      const competency = firm?.competencies[assetClass] || 'PASSABLE';
      
      const competencyBonus = {
        'ELITE': 1.5,
        'STRONG': 1.2,
        'PASSABLE': 1.0,
        'WEAK': 0.7,
        'AVOID': 0.4
      }[competency];
      
      const capacityRatio = 1 - (desk.currentFlow / desk.maxFlowCapacity);
      
      // PURE DETERMINISM: No noise - routing scores purely derived from desk state
      return desk.reputationScore * desk.liquidityBuffer * competencyBonus * capacityRatio;
    });
  }

  getRecentDisplacements(limit: number = 100): FlowDisplacementLog[] {
    return this.displacementLogs.slice(-limit);
  }

  resetLogs(): void {
    this.displacementLogs = [];
    this.logIdCounter = 0;
  }
}

export const flowRoutingEngine = new FlowRoutingEngine();
