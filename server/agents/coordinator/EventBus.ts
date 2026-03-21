/**
 * EVENT BUS
 * 
 * Inter-agent communication layer.
 * Manages event routing, queuing, and delivery between agents.
 */

import { EventEmitter } from 'events';
import { AgentEvent, AgentEventType } from './AgentCoordinator';

export interface EventSubscription {
  id: string;
  agentName: string;
  eventTypes: AgentEventType[];
  handler: (event: AgentEvent) => Promise<void>;
}

export interface EventStats {
  totalPublished: number;
  totalDelivered: number;
  totalFailed: number;
  byType: Record<AgentEventType, number>;
  avgDeliveryMs: number;
}

class EventBus extends EventEmitter {
  private subscriptions: Map<string, EventSubscription> = new Map();
  private eventHistory: AgentEvent[] = [];
  private stats: EventStats;
  private maxHistorySize = 1000;

  constructor() {
    super();
    this.stats = this.createEmptyStats();
  }

  private createEmptyStats(): EventStats {
    return {
      totalPublished: 0,
      totalDelivered: 0,
      totalFailed: 0,
      byType: {} as Record<AgentEventType, number>,
      avgDeliveryMs: 0
    };
  }

  subscribe(subscription: EventSubscription): void {
    this.subscriptions.set(subscription.id, subscription);
    console.log(`[EventBus] ${subscription.agentName} subscribed to: ${subscription.eventTypes.join(', ')}`);
  }

  unsubscribe(subscriptionId: string): void {
    const sub = this.subscriptions.get(subscriptionId);
    if (sub) {
      this.subscriptions.delete(subscriptionId);
      console.log(`[EventBus] ${sub.agentName} unsubscribed`);
    }
  }

  async publish(event: AgentEvent): Promise<{ delivered: number; failed: number }> {
    const startTime = Date.now();
    
    this.stats.totalPublished++;
    this.stats.byType[event.type] = (this.stats.byType[event.type] || 0) + 1;

    // Store in history
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }

    let delivered = 0;
    let failed = 0;

    // Deliver to subscribers
    const deliveryPromises: Promise<void>[] = [];

    for (const sub of this.subscriptions.values()) {
      if (sub.eventTypes.includes(event.type) || sub.eventTypes.length === 0) {
        deliveryPromises.push(
          sub.handler(event)
            .then(() => { delivered++; })
            .catch((error) => {
              failed++;
              console.error(`[EventBus] Delivery failed to ${sub.agentName}:`, error);
            })
        );
      }
    }

    await Promise.all(deliveryPromises);

    this.stats.totalDelivered += delivered;
    this.stats.totalFailed += failed;
    this.stats.avgDeliveryMs = (this.stats.avgDeliveryMs + (Date.now() - startTime)) / 2;

    this.emit('eventPublished', { event, delivered, failed });

    return { delivered, failed };
  }

  createEvent(
    type: AgentEventType,
    source: string,
    payload: Record<string, unknown>,
    metadata: Partial<AgentEvent['metadata']> = {}
  ): AgentEvent {
    return {
      id: `EVT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      timestamp: new Date(),
      source,
      payload,
      metadata: {
        priority: 'NORMAL',
        ...metadata
      }
    };
  }

  getStats(): EventStats {
    return { ...this.stats };
  }

  getRecentEvents(limit: number = 50): AgentEvent[] {
    return this.eventHistory.slice(-limit);
  }

  getEventsByType(type: AgentEventType, limit: number = 50): AgentEvent[] {
    return this.eventHistory
      .filter(e => e.type === type)
      .slice(-limit);
  }

  clearHistory(): void {
    this.eventHistory = [];
  }

  getSubscriptionCount(): number {
    return this.subscriptions.size;
  }
}

// Singleton instance
export const eventBus = new EventBus();
