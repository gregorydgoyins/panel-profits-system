/**
 * MYTHOLOGY MODULE
 * 
 * Two-layer architecture:
 * - GOD LAYER: Operational executives (10 roles per firm)
 * - TITAN LAYER: Custodial constraints (5 roles per firm)
 * 
 * All 5 firms have identical functional structure.
 * Helios is the template, not the exception.
 * 
 * INVARIANTS:
 * - Same gods everywhere
 * - Same Titans everywhere  
 * - Differences are numeric and historical
 * - No abstraction, no shortcuts, no exceptions
 */

export * from './schemas';
export * from './firmRegistry';
export * from './constraintEngine';

export { default as mythologyRoutes } from './mythologyRoutes';

export { HELIOS } from './firms/helios';
export { GM_FINANCIAL } from './firms/gmFinancial';
export { HUAXIA_CAPITAL } from './firms/huaxiaCapital';
export { KINTSUGI_CAPITAL } from './firms/kintsugiCapital';
export { SKALDIC } from './firms/skaldic';
