/**
 * PANEL PROFITS - PRICING ENGINE (CANONICAL - LOCKED)
 * 
 * Central export for all pricing and market mechanics modules.
 * 
 * CORE PRINCIPLES:
 * 1. Prices move ONLY from explicit trades
 * 2. All modifiers sampled at trade execution time
 * 3. Full auditability - every price move explainable
 * 4. Anchor integrity - all derived assets reconcile to IR-WAV
 * 5. No background drift, no periodic recalculation
 */

export * from './anchorDerivation';

export * from './houseSystem';

export * from './gradeMechanics';

export * from './variantDynamics';

export * from './eventEngine';

export * from './houseBias';

export * from './circuitBreakers';

export * from './auditLog';

export * from './tradeExecution';

export * from './regradingWorkflow';
