/**
 * P.P.I.B. - Panel Profits Intelligence Bureau
 * 
 * Main export module for the intelligence system.
 * 
 * CORE PRINCIPLES (LOCKED):
 * - News does NOT move prices
 * - News does NOT execute trades
 * - News only provides context, asymmetry, and memory
 * - All effects are indirect via Event Engine and NPC decision context
 */

export * from './types.js';
export * from './sources.js';
export { IngestionEngine, createIngestionEngine } from './ingestion.js';
