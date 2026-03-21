/**
 * FIRM BROKER ASSIGNMENT SERVICE
 * 
 * Assigns ~500,000 broker agents to firms based on canonical distributions.
 * Generates broker profiles with correct type mix per firm.
 * 
 * Population Breakdown:
 * - Total agents: ~500,000
 * - Per-firm broker counts from canonicalFirms.ts
 * - Broker types: Relationship, Hunter, Strategist, Caretaker, Misfit
 * - Each broker assigned a tier (T0-T9) based on firm distribution
 * 
 * Usage:
 * - Call initializePopulation() at startup
 * - Query brokers by firm, type, or tier
 * - Use getBrokerProfile() for individual agent lookup
 */

import { v4 as uuidv4 } from 'uuid';
import {
  CANONICAL_FIRMS,
  FirmDefinition,
  BrokerType,
  BROKER_TYPES,
  getFirmById
} from '../../data/canonicalFirms.js';

export interface BrokerAgent {
  id: string;
  firmId: string;
  brokerType: BrokerType;
  tier: number;
  name: string;
  capital: number;
  clientCount: number;
  isActive: boolean;
  hiredAt: Date;
  lastTradeAt: Date | null;
  performanceScore: number;
  stressLevel: number;
}

export interface FirmBrokerSummary {
  firmId: string;
  firmName: string;
  totalBrokers: number;
  byType: Record<BrokerType, number>;
  byTier: Record<number, number>;
  avgPerformance: number;
  avgStress: number;
}

export interface PopulationStats {
  totalBrokers: number;
  totalFirms: number;
  byFirm: Map<string, number>;
  byType: Record<BrokerType, number>;
  byTier: Record<number, number>;
  initialized: boolean;
  initializedAt: Date | null;
}

const brokerPool: Map<string, BrokerAgent> = new Map();
const brokersByFirm: Map<string, Set<string>> = new Map();
const brokersByType: Map<BrokerType, Set<string>> = new Map();
const brokersByTier: Map<number, Set<string>> = new Map();

let populationInitialized = false;
let populationInitializedAt: Date | null = null;

const TIER_DISTRIBUTION = [
  { tier: 0, percent: 15, label: 'Paper Trader' },
  { tier: 1, percent: 20, label: 'Associate' },
  { tier: 2, percent: 18, label: 'Analyst' },
  { tier: 3, percent: 15, label: 'Senior Analyst' },
  { tier: 4, percent: 12, label: 'Vice President' },
  { tier: 5, percent: 8, label: 'Senior VP' },
  { tier: 6, percent: 5, label: 'Director' },
  { tier: 7, percent: 4, label: 'Managing Director' },
  { tier: 8, percent: 2, label: 'Partner' },
  { tier: 9, percent: 1, label: 'Principal' }
];

const CAPITAL_BY_TIER: Record<number, { min: number; max: number }> = {
  0: { min: 1000, max: 10000 },
  1: { min: 10000, max: 50000 },
  2: { min: 50000, max: 150000 },
  3: { min: 150000, max: 500000 },
  4: { min: 500000, max: 2000000 },
  5: { min: 2000000, max: 10000000 },
  6: { min: 10000000, max: 50000000 },
  7: { min: 50000000, max: 200000000 },
  8: { min: 200000000, max: 1000000000 },
  9: { min: 1000000000, max: 10000000000 }
};

const FIRST_NAMES = [
  'Marcus', 'Helena', 'Adrian', 'Sofia', 'Victor', 'Luna', 'Damian', 'Aurora',
  'Felix', 'Selene', 'Cassius', 'Diana', 'Magnus', 'Freya', 'Osiris', 'Isis',
  'Takeshi', 'Yuki', 'Liam', 'Aoife', 'Raj', 'Priya', 'Wei', 'Mei',
  'Olumide', 'Adaeze', 'Diego', 'Valentina', 'Kai', 'Lani', 'Alexei', 'Natasha'
];

const LAST_NAMES = [
  'Aurelius', 'Maximus', 'Sterling', 'Blackwood', 'Thornhill', 'Westbrook',
  'Okonkwo', 'Nakamura', 'Volkov', 'Chen', 'Sharma', 'O\'Brien', 'Fernandez',
  'Andersen', 'Petrova', 'Kim', 'Singh', 'Martinez', 'Johansson', 'Tanaka'
];

function generateBrokerName(): string {
  const first = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  return `${first} ${last}`;
}

function randomInRange(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min));
}

function selectTier(): number {
  const roll = Math.random() * 100;
  let cumulative = 0;
  for (const { tier, percent } of TIER_DISTRIBUTION) {
    cumulative += percent;
    if (roll < cumulative) {
      return tier;
    }
  }
  return 1;
}

function selectBrokerType(firm: FirmDefinition): BrokerType {
  const roll = Math.random() * 100;
  let cumulative = 0;
  
  for (const brokerType of BROKER_TYPES) {
    const percent = firm.brokerTypeMix[brokerType] || 0;
    cumulative += percent;
    if (roll < cumulative) {
      return brokerType;
    }
  }
  return 'RELATIONSHIP';
}

function createBroker(firm: FirmDefinition): BrokerAgent {
  const tier = selectTier();
  const brokerType = selectBrokerType(firm);
  const capitalRange = CAPITAL_BY_TIER[tier];
  
  const broker: BrokerAgent = {
    id: uuidv4(),
    firmId: firm.id,
    brokerType,
    tier,
    name: generateBrokerName(),
    capital: randomInRange(capitalRange.min, capitalRange.max),
    clientCount: Math.floor(firm.avgClientsPerBroker * (0.5 + Math.random())),
    isActive: true,
    hiredAt: new Date(Date.now() - randomInRange(0, 10 * 365 * 24 * 60 * 60 * 1000)),
    lastTradeAt: null,
    performanceScore: 50 + Math.floor(Math.random() * 50),
    stressLevel: Math.random() * 0.3
  };
  
  return broker;
}

function indexBroker(broker: BrokerAgent): void {
  brokerPool.set(broker.id, broker);
  
  if (!brokersByFirm.has(broker.firmId)) {
    brokersByFirm.set(broker.firmId, new Set());
  }
  brokersByFirm.get(broker.firmId)!.add(broker.id);
  
  if (!brokersByType.has(broker.brokerType)) {
    brokersByType.set(broker.brokerType, new Set());
  }
  brokersByType.get(broker.brokerType)!.add(broker.id);
  
  if (!brokersByTier.has(broker.tier)) {
    brokersByTier.set(broker.tier, new Set());
  }
  brokersByTier.get(broker.tier)!.add(broker.id);
}

export function initializePopulation(options?: { 
  scale?: number;
  firmFilter?: string[];
}): PopulationStats {
  if (populationInitialized) {
    return getPopulationStats();
  }
  
  const scale = options?.scale ?? 1.0;
  const firmFilter = options?.firmFilter;
  
  brokerPool.clear();
  brokersByFirm.clear();
  brokersByType.clear();
  brokersByTier.clear();
  
  const activeFirms = CANONICAL_FIRMS.filter(f => {
    if (!f.isActive) return false;
    if (firmFilter && !firmFilter.includes(f.id)) return false;
    return true;
  });
  
  for (const firm of activeFirms) {
    const targetCount = Math.floor(firm.brokerCount * scale);
    
    for (let i = 0; i < targetCount; i++) {
      const broker = createBroker(firm);
      indexBroker(broker);
    }
  }
  
  populationInitialized = true;
  populationInitializedAt = new Date();
  
  return getPopulationStats();
}

export function getPopulationStats(): PopulationStats {
  const byType: Record<BrokerType, number> = {
    RELATIONSHIP: brokersByType.get('RELATIONSHIP')?.size ?? 0,
    HUNTER: brokersByType.get('HUNTER')?.size ?? 0,
    STRATEGIST: brokersByType.get('STRATEGIST')?.size ?? 0,
    CARETAKER: brokersByType.get('CARETAKER')?.size ?? 0,
    MISFIT: brokersByType.get('MISFIT')?.size ?? 0
  };
  
  const byTier: Record<number, number> = {};
  for (let t = 0; t <= 9; t++) {
    byTier[t] = brokersByTier.get(t)?.size ?? 0;
  }
  
  const byFirm = new Map<string, number>();
  for (const [firmId, brokerIds] of brokersByFirm) {
    byFirm.set(firmId, brokerIds.size);
  }
  
  return {
    totalBrokers: brokerPool.size,
    totalFirms: brokersByFirm.size,
    byFirm,
    byType,
    byTier,
    initialized: populationInitialized,
    initializedAt: populationInitializedAt
  };
}

export function getBrokerProfile(brokerId: string): BrokerAgent | null {
  return brokerPool.get(brokerId) ?? null;
}

export function getBrokersByFirm(firmId: string): BrokerAgent[] {
  const ids = brokersByFirm.get(firmId);
  if (!ids) return [];
  return Array.from(ids).map(id => brokerPool.get(id)!);
}

export function getBrokersByType(brokerType: BrokerType): BrokerAgent[] {
  const ids = brokersByType.get(brokerType);
  if (!ids) return [];
  return Array.from(ids).map(id => brokerPool.get(id)!);
}

export function getBrokersByTier(tier: number): BrokerAgent[] {
  const ids = brokersByTier.get(tier);
  if (!ids) return [];
  return Array.from(ids).map(id => brokerPool.get(id)!);
}

export function getFirmBrokerSummary(firmId: string): FirmBrokerSummary | null {
  const firm = getFirmById(firmId);
  if (!firm) return null;
  
  const brokers = getBrokersByFirm(firmId);
  if (brokers.length === 0) {
    return {
      firmId,
      firmName: firm.name,
      totalBrokers: 0,
      byType: { RELATIONSHIP: 0, HUNTER: 0, STRATEGIST: 0, CARETAKER: 0, MISFIT: 0 },
      byTier: {},
      avgPerformance: 0,
      avgStress: 0
    };
  }
  
  const byType: Record<BrokerType, number> = {
    RELATIONSHIP: 0, HUNTER: 0, STRATEGIST: 0, CARETAKER: 0, MISFIT: 0
  };
  const byTier: Record<number, number> = {};
  let totalPerf = 0;
  let totalStress = 0;
  
  for (const broker of brokers) {
    byType[broker.brokerType]++;
    byTier[broker.tier] = (byTier[broker.tier] || 0) + 1;
    totalPerf += broker.performanceScore;
    totalStress += broker.stressLevel;
  }
  
  return {
    firmId,
    firmName: firm.name,
    totalBrokers: brokers.length,
    byType,
    byTier,
    avgPerformance: totalPerf / brokers.length,
    avgStress: totalStress / brokers.length
  };
}

export function getRandomBroker(firmId?: string): BrokerAgent | null {
  let pool: string[];
  
  if (firmId) {
    const firmBrokers = brokersByFirm.get(firmId);
    if (!firmBrokers || firmBrokers.size === 0) return null;
    pool = Array.from(firmBrokers);
  } else {
    pool = Array.from(brokerPool.keys());
  }
  
  if (pool.length === 0) return null;
  const randomId = pool[Math.floor(Math.random() * pool.length)];
  return brokerPool.get(randomId) ?? null;
}

export function updateBrokerStress(brokerId: string, stressDelta: number): boolean {
  const broker = brokerPool.get(brokerId);
  if (!broker) return false;
  
  broker.stressLevel = Math.max(0, Math.min(1, broker.stressLevel + stressDelta));
  return true;
}

export function recordBrokerTrade(brokerId: string): boolean {
  const broker = brokerPool.get(brokerId);
  if (!broker) return false;
  
  broker.lastTradeAt = new Date();
  return true;
}

export function isPopulationInitialized(): boolean {
  return populationInitialized;
}

export function resetPopulation(): void {
  brokerPool.clear();
  brokersByFirm.clear();
  brokersByType.clear();
  brokersByTier.clear();
  populationInitialized = false;
  populationInitializedAt = null;
}

export {
  TIER_DISTRIBUTION,
  CAPITAL_BY_TIER
};
