/**
 * WYRM AGENT MANAGER
 * 
 * ============================================================================
 * MANDATE: NON-INTERPRETIVE ORCHESTRATION ONLY
 * ============================================================================
 * 
 * This component is a PURE SCHEDULER. It has NO authority over data.
 * 
 * WHAT THIS COMPONENT DOES:
 * - Schedule agent runs (cron or interval-based)
 * - Ensure isolation (one agent failure does not stop others)
 * - Apply exponential backoff per-agent
 * - Capture start/end/failure logs
 * 
 * WHAT THIS COMPONENT DOES NOT DO:
 * - Read from any tables
 * - Write to any tables
 * - Parse observations
 * - Compare agents
 * - Coordinate results
 * - Deduplicate across agents
 * - Inspect, modify, or interpret data
 * 
 * ============================================================================
 * PER-AGENT CADENCE (Configurable, Not Optimized):
 * ============================================================================
 * - PriceCharting: Every 6 hours (historical data, low frequency)
 * - GPA: Every 12 hours (CGC census, stable data)
 * - GoCollect: Every 4 hours (active market data)
 * - CoverPrice: Every 8 hours (raw pricing reference)
 * - CLZ: Every 24 hours (demand signals, non-authoritative)
 * - FreeMarket: Every 2 hours (anomaly detection, high frequency)
 * 
 * ============================================================================
 * RETRY STRATEGY:
 * ============================================================================
 * - Max retries: 3
 * - Backoff: Exponential (1s, 2s, 4s)
 * - On failure: Log and continue (never block other agents)
 * 
 * ============================================================================
 * ISOLATION GUARANTEES:
 * ============================================================================
 * - Each agent runs in isolated context
 * - No shared state between agents
 * - Agent failures do not cascade
 * - All errors logged to logs/wyrm/agent_manager.log
 * 
 * ============================================================================
 * CONSTRAINTS (from agent_contract.json):
 * ============================================================================
 * - No price synthesis
 * - No normalization
 * - No cross-agent reads
 * - network_access: false (manager doesn't scrape)
 * - failure_mode: "log_and_continue"
 */

import * as fs from 'fs';
import * as path from 'path';
import agentContract from '../../contracts/agent_contract.json';

// ============================================================================
// CONTRACT ENFORCEMENT
// Agent manager has NO network access (it doesn't scrape)
// ============================================================================

interface AgentContract {
  writes_allowed: string[];
  reads_allowed: string[];
  writes_forbidden: string[];
  network_access: boolean;
  price_synthesis: boolean;
  normalization: boolean;
  caps_allowed: boolean;
  cross_agent_reads: boolean;
  failure_mode: string;
}

const contract = agentContract as AgentContract;

function enforceContract(): void {
  // Agent manager must NOT have network access (it's an orchestrator, not a scraper)
  if (contract.network_access) {
    throw new Error('CONTRACT VIOLATION: agent_manager must not have network_access');
  }
  
  // No reads allowed for wyrm components
  if (contract.reads_allowed.length > 0) {
    throw new Error('CONTRACT VIOLATION: agent_manager must have empty reads_allowed');
  }
  
  // No price synthesis
  if (contract.price_synthesis) {
    throw new Error('CONTRACT VIOLATION: price_synthesis must be false');
  }
  
  // No normalization
  if (contract.normalization) {
    throw new Error('CONTRACT VIOLATION: normalization must be false');
  }
  
  // No cross-agent reads
  if (contract.cross_agent_reads) {
    throw new Error('CONTRACT VIOLATION: cross_agent_reads must be false');
  }
  
  // Failure mode must be log_and_continue
  if (contract.failure_mode !== 'log_and_continue') {
    throw new Error('CONTRACT VIOLATION: failure_mode must be log_and_continue');
  }
}

// ============================================================================
// LOGGING INFRASTRUCTURE
// ============================================================================

const LOG_DIR = 'logs/wyrm';
const LOG_FILE = path.join(LOG_DIR, 'agent_manager.log');

function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function log(
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG',
  message: string,
  data?: Record<string, unknown>
): void {
  ensureLogDir();
  const timestamp = new Date().toISOString();
  const entry = {
    timestamp,
    level,
    component: 'agent_manager',
    message,
    ...data,
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(LOG_FILE, line);
  
  if (level === 'ERROR') {
    console.error(`[AGENT_MANAGER] ${message}`, data || '');
  } else if (level === 'INFO') {
    console.log(`[AGENT_MANAGER] ${message}`, data || '');
  }
}

// ============================================================================
// AGENT REGISTRY
// Explicit list of agents - each invoked independently
// ============================================================================

type AgentName = 'pricecharting' | 'gpa' | 'gocollect' | 'coverprice' | 'clz' | 'freemarket';

interface AgentConfig {
  name: AgentName;
  cadenceMs: number;
  enabled: boolean;
}

/**
 * AGENT REGISTRY
 * 
 * Each agent is configured with:
 * - name: Unique identifier matching directory name
 * - cadenceMs: Interval between runs (configurable, not optimized)
 * - enabled: Whether to schedule this agent
 */
const AGENT_REGISTRY: AgentConfig[] = [
  {
    name: 'pricecharting',
    cadenceMs: 6 * 60 * 60 * 1000,  // 6 hours
    enabled: true,
  },
  {
    name: 'gpa',
    cadenceMs: 12 * 60 * 60 * 1000,  // 12 hours
    enabled: true,
  },
  {
    name: 'gocollect',
    cadenceMs: 4 * 60 * 60 * 1000,  // 4 hours
    enabled: true,
  },
  {
    name: 'coverprice',
    cadenceMs: 8 * 60 * 60 * 1000,  // 8 hours
    enabled: true,
  },
  {
    name: 'clz',
    cadenceMs: 24 * 60 * 60 * 1000,  // 24 hours
    enabled: true,
  },
  {
    name: 'freemarket',
    cadenceMs: 2 * 60 * 60 * 1000,  // 2 hours
    enabled: true,
  },
];

// ============================================================================
// RETRY CONFIGURATION
// Exponential backoff parameters - configurable but not dynamic
// ============================================================================

interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  backoffMultiplier: number;
}

const RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 1000,  // 1 second base
  backoffMultiplier: 2,  // 1s, 2s, 4s
};

// ============================================================================
// AGENT STATE TRACKING
// Minimal state for scheduling - NO data access
// ============================================================================

interface AgentState {
  name: AgentName;
  lastRunAt: Date | null;
  lastSuccessAt: Date | null;
  lastFailureAt: Date | null;
  consecutiveFailures: number;
  isRunning: boolean;
  intervalId: NodeJS.Timeout | null;
}

const agentStates: Map<AgentName, AgentState> = new Map();

function initializeAgentState(name: AgentName): AgentState {
  return {
    name,
    lastRunAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    consecutiveFailures: 0,
    isRunning: false,
    intervalId: null,
  };
}

// ============================================================================
// DELAY UTILITIES
// ============================================================================

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function calculateBackoffDelay(attempt: number): number {
  return RETRY_CONFIG.baseDelayMs * Math.pow(RETRY_CONFIG.backoffMultiplier, attempt);
}

// ============================================================================
// AGENT INVOCATION
// Isolated execution with retry logic
// ============================================================================

/**
 * Import and invoke an agent's run function.
 * 
 * ISOLATION RULES:
 * - Each agent is dynamically imported
 * - Agent execution is isolated in try/catch
 * - No data is passed between agents
 * - No results are inspected or aggregated
 */
async function invokeAgent(name: AgentName): Promise<void> {
  const agentModule = await import(`./${name}/index.js`);
  
  if (typeof agentModule.run !== 'function' && typeof agentModule.default?.run !== 'function') {
    throw new Error(`Agent ${name} does not export a run function`);
  }
  
  const runFn = agentModule.run || agentModule.default.run;
  
  // Invoke agent with no configuration (agents are self-configuring)
  // Agent manager does NOT pass targets or inspect results
  await runFn();
}

/**
 * Run an agent with retry logic and exponential backoff.
 * 
 * RETRY RULES:
 * - Max retries: RETRY_CONFIG.maxRetries
 * - Backoff: Exponential (baseDelay * 2^attempt)
 * - On final failure: Log and mark failed (do not block other agents)
 */
async function runAgentWithRetry(name: AgentName): Promise<boolean> {
  const state = agentStates.get(name);
  if (!state) {
    log('ERROR', 'Agent state not found', { agent: name });
    return false;
  }
  
  // Prevent concurrent runs of the same agent
  if (state.isRunning) {
    log('WARN', 'Agent already running, skipping', { agent: name });
    return false;
  }
  
  state.isRunning = true;
  state.lastRunAt = new Date();
  
  const startTime = Date.now();
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= RETRY_CONFIG.maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        const backoffMs = calculateBackoffDelay(attempt - 1);
        log('DEBUG', 'Retry with backoff', { agent: name, attempt, backoffMs });
        await delay(backoffMs);
      }
      
      log('INFO', 'Agent run started', { agent: name, attempt });
      
      await invokeAgent(name);
      
      // Success
      const durationMs = Date.now() - startTime;
      state.lastSuccessAt = new Date();
      state.consecutiveFailures = 0;
      state.isRunning = false;
      
      log('INFO', 'Agent run completed', {
        agent: name,
        durationMs,
        status: 'success',
      });
      
      return true;
      
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      log('WARN', 'Agent run failed', {
        agent: name,
        attempt,
        error: lastError.message,
      });
    }
  }
  
  // All retries exhausted
  const durationMs = Date.now() - startTime;
  state.lastFailureAt = new Date();
  state.consecutiveFailures++;
  state.isRunning = false;
  
  log('ERROR', 'Agent run failed after all retries', {
    agent: name,
    durationMs,
    consecutiveFailures: state.consecutiveFailures,
    error: lastError?.message,
  });
  
  // Return false but DO NOT throw - isolation requires we continue with other agents
  return false;
}

// ============================================================================
// SCHEDULING
// Interval-based scheduling with isolation
// ============================================================================

/**
 * Schedule a single agent for periodic execution.
 * 
 * ISOLATION GUARANTEES:
 * - Each agent has its own interval timer
 * - Failure of one agent does not affect others
 * - No coordination between agent schedules
 */
function scheduleAgent(config: AgentConfig): void {
  if (!config.enabled) {
    log('DEBUG', 'Agent disabled, not scheduling', { agent: config.name });
    return;
  }
  
  // Initialize state if needed
  if (!agentStates.has(config.name)) {
    agentStates.set(config.name, initializeAgentState(config.name));
  }
  
  const state = agentStates.get(config.name)!;
  
  // Clear existing interval if any
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  
  log('INFO', 'Scheduling agent', {
    agent: config.name,
    cadenceMs: config.cadenceMs,
    cadenceHours: config.cadenceMs / (60 * 60 * 1000),
  });
  
  // Schedule periodic execution
  // Note: First run is delayed by cadenceMs; use runAgentNow for immediate execution
  state.intervalId = setInterval(async () => {
    await runAgentWithRetry(config.name);
  }, config.cadenceMs);
}

/**
 * Run an agent immediately (outside of scheduled interval).
 * Useful for manual triggers or initial runs.
 */
export async function runAgentNow(name: AgentName): Promise<boolean> {
  if (!AGENT_REGISTRY.some(a => a.name === name)) {
    log('ERROR', 'Unknown agent', { agent: name });
    return false;
  }
  
  // Ensure state exists
  if (!agentStates.has(name)) {
    agentStates.set(name, initializeAgentState(name));
  }
  
  return runAgentWithRetry(name);
}

/**
 * Run all agents immediately (in parallel, isolated).
 * Each agent runs independently - failures don't block others.
 */
export async function runAllAgentsNow(): Promise<Map<AgentName, boolean>> {
  const results = new Map<AgentName, boolean>();
  
  const enabledAgents = AGENT_REGISTRY.filter(a => a.enabled);
  
  log('INFO', 'Running all agents', { count: enabledAgents.length });
  
  // Run all agents in parallel with isolation
  const promises = enabledAgents.map(async (config) => {
    const success = await runAgentNow(config.name);
    results.set(config.name, success);
  });
  
  // Wait for all to complete (failures are caught internally)
  await Promise.all(promises);
  
  const successCount = Array.from(results.values()).filter(v => v).length;
  log('INFO', 'All agents completed', {
    total: enabledAgents.length,
    succeeded: successCount,
    failed: enabledAgents.length - successCount,
  });
  
  return results;
}

// ============================================================================
// MANAGER LIFECYCLE
// ============================================================================

let isRunning = false;

/**
 * Start the agent manager.
 * 
 * This initializes scheduling for all enabled agents.
 * Agents run on their configured cadence after start.
 */
export async function start(): Promise<void> {
  log('INFO', 'Agent manager starting');
  
  try {
    enforceContract();
    log('INFO', 'Contract enforcement passed');
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    log('ERROR', 'Contract enforcement failed', { error: errorMessage });
    throw err;
  }
  
  if (isRunning) {
    log('WARN', 'Agent manager already running');
    return;
  }
  
  isRunning = true;
  
  // Initialize state for all agents
  for (const config of AGENT_REGISTRY) {
    if (!agentStates.has(config.name)) {
      agentStates.set(config.name, initializeAgentState(config.name));
    }
  }
  
  // Schedule all enabled agents
  for (const config of AGENT_REGISTRY) {
    scheduleAgent(config);
  }
  
  log('INFO', 'Agent manager started', {
    agents: AGENT_REGISTRY.filter(a => a.enabled).map(a => a.name),
  });
}

/**
 * Stop the agent manager.
 * 
 * This clears all scheduled intervals.
 * Running agents will complete but no new runs will start.
 */
export async function stop(): Promise<void> {
  log('INFO', 'Agent manager stopping');
  
  if (!isRunning) {
    log('WARN', 'Agent manager not running');
    return;
  }
  
  // Clear all intervals
  for (const [name, state] of agentStates) {
    if (state.intervalId) {
      clearInterval(state.intervalId);
      state.intervalId = null;
      log('DEBUG', 'Cleared interval', { agent: name });
    }
  }
  
  isRunning = false;
  log('INFO', 'Agent manager stopped');
}

/**
 * Get current status of all agents.
 * Returns scheduling state only - NO data access.
 */
export function getStatus(): Record<AgentName, {
  enabled: boolean;
  cadenceMs: number;
  isRunning: boolean;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  consecutiveFailures: number;
}> {
  const status: Record<string, unknown> = {};
  
  for (const config of AGENT_REGISTRY) {
    const state = agentStates.get(config.name);
    status[config.name] = {
      enabled: config.enabled,
      cadenceMs: config.cadenceMs,
      isRunning: state?.isRunning ?? false,
      lastRunAt: state?.lastRunAt?.toISOString() ?? null,
      lastSuccessAt: state?.lastSuccessAt?.toISOString() ?? null,
      lastFailureAt: state?.lastFailureAt?.toISOString() ?? null,
      consecutiveFailures: state?.consecutiveFailures ?? 0,
    };
  }
  
  return status as Record<AgentName, {
    enabled: boolean;
    cadenceMs: number;
    isRunning: boolean;
    lastRunAt: string | null;
    lastSuccessAt: string | null;
    lastFailureAt: string | null;
    consecutiveFailures: number;
  }>;
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  AGENT_REGISTRY,
  RETRY_CONFIG,
  AgentName,
  AgentConfig,
  RetryConfig,
};

export default {
  start,
  stop,
  getStatus,
  runAgentNow,
  runAllAgentsNow,
  AGENT_REGISTRY,
  RETRY_CONFIG,
};
