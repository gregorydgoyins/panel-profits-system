/**
 * PHASE 6 — EVENT GOVERNANCE
 * 
 * This phase does not add power. It adds permission.
 * Nothing meaningful happens unless it passes governance.
 * 
 * Signal chain: PPiB → Rorschach → Event State → Oracle → Shield → Guard
 */

export * from './eventGovernance.js';
export * from './oracleGate.js';
export * from './shieldGate.js';
export * from './intakePipeline.js';
export * from './executionGuard.js';
export * from './phase7Engine.js';

console.log('[GOVERNANCE] Module loaded');
console.log('[GOVERNANCE] The system can now ignore the world intelligently.');
