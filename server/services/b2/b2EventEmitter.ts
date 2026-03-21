/**
 * B2 EVENT EMITTER (Phase B2)
 * 
 * Emits structured events for downstream consumers.
 * NO UI, NO FILTERING - raw event emission only.
 * 
 * Event Consumers (Later Phases):
 * - Autopsy Pipeline
 * - Visibility Gate
 * - Regulatory Layer
 * - Learning System
 */

import { DeskState, FirmState, FlowDisplacementLog } from './deskModel.js';
import { b2FeatureFlags } from './b2FeatureFlags.js';

export type B2EventType = 
  | 'DESK_OVERLOADED'
  | 'DESK_RISK_LIMITED'
  | 'DESK_SUSPENDED'
  | 'DESK_FAILED'
  | 'FLOW_REROUTED'
  | 'FIRM_STRESSED'
  | 'FIRM_CRITICAL'
  | 'HOUSE_FAILURE';

export interface B2Event {
  id: string;
  type: B2EventType;
  tick: number;
  timestamp: Date;
  firmId?: string;
  deskId?: string;
  data: Record<string, any>;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export type B2EventHandler = (event: B2Event) => void;

class B2EventEmitter {
  private handlers: B2EventHandler[] = [];
  private eventLog: B2Event[] = [];
  private eventIdCounter: number = 0;
  private initialized: boolean = false;

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;
    console.log('📡 B2 Event Emitter initialized');
  }

  getStatus(): string {
    return this.initialized ? 'READY' : 'UNINITIALIZED';
  }

  subscribe(handler: B2EventHandler): () => void {
    this.handlers.push(handler);
    return () => {
      const idx = this.handlers.indexOf(handler);
      if (idx >= 0) this.handlers.splice(idx, 1);
    };
  }

  private emit(event: B2Event): void {
    if (!b2FeatureFlags.isEventEmissionEnabled()) return;
    
    this.eventLog.push(event);
    
    if (this.eventLog.length > 1000) {
      this.eventLog = this.eventLog.slice(-500);
    }
    
    for (const handler of this.handlers) {
      try {
        handler(event);
      } catch (err) {
        console.error(`B2 event handler error for ${event.type}:`, err);
      }
    }
  }

  emitDeskStateChange(
    deskId: string, 
    firmId: string, 
    fromState: DeskState, 
    toState: DeskState, 
    tick: number,
    stressScore: number
  ): void {
    const eventType = this.getDeskEventType(toState);
    if (!eventType) return;
    
    const event: B2Event = {
      id: `b2_${tick}_${++this.eventIdCounter}`,
      type: eventType,
      tick,
      timestamp: new Date(),
      firmId,
      deskId,
      data: {
        fromState,
        toState,
        stressScore
      },
      severity: this.getDeskSeverity(toState)
    };
    
    this.emit(event);
  }

  emitFirmStateChange(
    firmId: string,
    fromState: FirmState,
    toState: FirmState,
    tick: number,
    hsi: number
  ): void {
    const eventType = this.getFirmEventType(toState);
    if (!eventType) return;
    
    const event: B2Event = {
      id: `b2_${tick}_${++this.eventIdCounter}`,
      type: eventType,
      tick,
      timestamp: new Date(),
      firmId,
      data: {
        fromState,
        toState,
        hsi
      },
      severity: this.getFirmSeverity(toState)
    };
    
    this.emit(event);
  }

  emitFlowRerouted(log: FlowDisplacementLog): void {
    const event: B2Event = {
      id: `b2_${log.tick}_${++this.eventIdCounter}`,
      type: 'FLOW_REROUTED',
      tick: log.tick,
      timestamp: new Date(),
      deskId: log.toDeskId,
      data: {
        fromDeskId: log.fromDeskId,
        toDeskId: log.toDeskId,
        assetClass: log.assetClass,
        volume: log.volume,
        reason: log.reason
      },
      severity: 'LOW'
    };
    
    this.emit(event);
  }

  private getDeskEventType(state: DeskState): B2EventType | null {
    switch (state) {
      case 'OVERLOADED': return 'DESK_OVERLOADED';
      case 'RISK_LIMITED': return 'DESK_RISK_LIMITED';
      case 'SUSPENDED': return 'DESK_SUSPENDED';
      case 'FAILED': return 'DESK_FAILED';
      default: return null;
    }
  }

  private getDeskSeverity(state: DeskState): B2Event['severity'] {
    switch (state) {
      case 'OVERLOADED': return 'LOW';
      case 'RISK_LIMITED': return 'MEDIUM';
      case 'SUSPENDED': return 'HIGH';
      case 'FAILED': return 'CRITICAL';
      default: return 'LOW';
    }
  }

  private getFirmEventType(state: FirmState): B2EventType | null {
    switch (state) {
      case 'STRESSED': return 'FIRM_STRESSED';
      case 'CRITICAL': return 'FIRM_CRITICAL';
      case 'HOUSE_FAILURE': return 'HOUSE_FAILURE';
      default: return null;
    }
  }

  private getFirmSeverity(state: FirmState): B2Event['severity'] {
    switch (state) {
      case 'STRESSED': return 'MEDIUM';
      case 'CRITICAL': return 'HIGH';
      case 'HOUSE_FAILURE': return 'CRITICAL';
      default: return 'LOW';
    }
  }

  getRecentEvents(limit: number = 100): B2Event[] {
    return this.eventLog.slice(-limit);
  }

  getEventsByType(type: B2EventType, limit: number = 50): B2Event[] {
    return this.eventLog.filter(e => e.type === type).slice(-limit);
  }

  getEventsByFirm(firmId: string, limit: number = 50): B2Event[] {
    return this.eventLog.filter(e => e.firmId === firmId).slice(-limit);
  }

  clearLog(): void {
    this.eventLog = [];
    this.eventIdCounter = 0;
  }
}

export const b2EventEmitter = new B2EventEmitter();
