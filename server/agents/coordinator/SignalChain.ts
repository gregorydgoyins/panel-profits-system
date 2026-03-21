/**
 * SIGNAL CHAIN
 * 
 * The canonical flow of events through the agent network:
 * Event → Rorschach → Oracle → NiteOwl → PPiB
 * 
 * Each stage transforms and validates the signal before passing it forward.
 */

import { AgentEvent, SignalChainResult, agentCoordinator } from './AgentCoordinator';
import { eventBus } from './EventBus';

export type ChainStage = 'RORSCHACH' | 'ORACLE' | 'NITEOWL' | 'PPIB';

export interface StageConfig {
  name: ChainStage;
  timeout: number;
  required: boolean;
  fallbackAction: 'SKIP' | 'BLOCK' | 'DEGRADE';
}

export interface ChainConfig {
  stages: StageConfig[];
  parallelExecution: boolean;
  maxRetries: number;
  circuitBreakerThreshold: number;
}

const DEFAULT_CHAIN_CONFIG: ChainConfig = {
  stages: [
    { name: 'RORSCHACH', timeout: 5000, required: true, fallbackAction: 'BLOCK' },
    { name: 'ORACLE', timeout: 3000, required: true, fallbackAction: 'DEGRADE' },
    { name: 'NITEOWL', timeout: 2000, required: false, fallbackAction: 'SKIP' },
    { name: 'PPIB', timeout: 5000, required: true, fallbackAction: 'BLOCK' }
  ],
  parallelExecution: false,
  maxRetries: 2,
  circuitBreakerThreshold: 5
};

class SignalChain {
  private config: ChainConfig;
  private circuitBreakerCounts: Map<ChainStage, number> = new Map();
  private circuitBreakerOpen: Map<ChainStage, boolean> = new Map();

  constructor(config: ChainConfig = DEFAULT_CHAIN_CONFIG) {
    this.config = config;
    
    for (const stage of config.stages) {
      this.circuitBreakerCounts.set(stage.name, 0);
      this.circuitBreakerOpen.set(stage.name, false);
    }
  }

  async process(event: AgentEvent): Promise<SignalChainResult> {
    console.log(`[SignalChain] Processing event ${event.id} (${event.type})`);
    
    // Route through the coordinator
    const result = await agentCoordinator.submitEvent(event);
    
    // Publish result to event bus
    const resultEvent = eventBus.createEvent(
      'GOVERNANCE_CHECK',
      'SignalChain',
      { 
        originalEventId: event.id,
        result: result.finalAction,
        stages: result.stages
      },
      { priority: event.metadata.priority }
    );
    
    await eventBus.publish(resultEvent);
    
    return result;
  }

  async processWithRetry(event: AgentEvent, retries: number = this.config.maxRetries): Promise<SignalChainResult> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await this.process(event);
      } catch (error) {
        lastError = error as Error;
        console.warn(`[SignalChain] Attempt ${attempt + 1} failed:`, error);
        
        if (attempt < retries) {
          await this.delay(Math.pow(2, attempt) * 100);
        }
      }
    }

    // Return failure result
    return {
      eventId: event.id,
      success: false,
      stages: {
        rorschach: { processed: false, error: 'Max retries exceeded' },
        oracle: { processed: false },
        niteowl: { processed: false },
        ppib: { processed: false }
      },
      totalTimeMs: 0,
      finalAction: 'BLOCK'
    };
  }

  isStageHealthy(stage: ChainStage): boolean {
    return !this.circuitBreakerOpen.get(stage);
  }

  recordStageFailure(stage: ChainStage): void {
    const count = (this.circuitBreakerCounts.get(stage) || 0) + 1;
    this.circuitBreakerCounts.set(stage, count);
    
    if (count >= this.config.circuitBreakerThreshold) {
      this.circuitBreakerOpen.set(stage, true);
      console.warn(`[SignalChain] Circuit breaker OPEN for ${stage}`);
      
      // Auto-reset after 30 seconds
      setTimeout(() => {
        this.circuitBreakerOpen.set(stage, false);
        this.circuitBreakerCounts.set(stage, 0);
        console.log(`[SignalChain] Circuit breaker RESET for ${stage}`);
      }, 30000);
    }
  }

  recordStageSuccess(stage: ChainStage): void {
    this.circuitBreakerCounts.set(stage, 0);
  }

  getConfig(): ChainConfig {
    return { ...this.config };
  }

  getCircuitBreakerStatus(): Record<ChainStage, { count: number; open: boolean }> {
    const status: Record<string, { count: number; open: boolean }> = {};
    
    for (const stage of this.config.stages) {
      status[stage.name] = {
        count: this.circuitBreakerCounts.get(stage.name) || 0,
        open: this.circuitBreakerOpen.get(stage.name) || false
      };
    }
    
    return status as Record<ChainStage, { count: number; open: boolean }>;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Singleton instance
export const signalChain = new SignalChain();
