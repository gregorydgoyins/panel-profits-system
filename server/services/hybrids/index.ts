/**
 * PHASE 4: HYBRIDS & WRAPPERS
 * 
 * Complete infrastructure layer for hybrid instruments:
 * - Convertible Bonds: Debt + embedded equity call option
 * - Warrants: Long-dated rights, zero coupon, dilutive
 * - Callable/Putable Bonds: Embedded optionality affecting duration/convexity
 * - Wrappers: ETNs, ADRs/GDRs, SPVs for access layer
 * - Elite Instruments: Thematic/narrative-driven financial products
 * - Global Stress Engine: Cross-layer propagation and crisis management
 */

export * as ConvertibleBondEngine from './convertibleBondEngineService.js';
export * as WarrantsEngine from './warrantsEngineService.js';
export * as CallablePutableEngine from './callablePutableBondEngineService.js';
export * as WrappersEngine from './wrappersEngineService.js';
export * as EliteInstruments from './eliteInstrumentsService.js';
export * as GlobalStressEngine from './globalStressEngineService.js';
export * as CrossLayerAdapter from './crossLayerAdapter.js';
