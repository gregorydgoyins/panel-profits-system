/**
 * CANONICAL AGGREGATE SYSTEM
 * 
 * Core invariant: "Aggregates Are Not Assets"
 * An aggregate NEVER introduces new price physics.
 * It ONLY composes existing ones.
 * 
 * Exports:
 * - Types and interfaces
 * - Derivation engine
 * - Test indices
 * - CI guardrails
 */

export * from './types';
export * from './derivationEngine';
export * from './testIndices';
export * from './ciGuardrails';
