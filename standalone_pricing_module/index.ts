/**
 * PANEL PROFITS - STANDALONE PRICING MODULE
 * ═══════════════════════════════════════════
 * 
 * Entry point for Linode backend integration
 * 
 * Usage:
 * ```typescript
 * import PricingEngine from './standalone_pricing_module';
 * 
 * // Calculate graded comic price
 * const result = PricingEngine.calculateAssetPrice({
 *   basePrice: 500,
 *   grade: '9.8',
 *   grader: 'CGC',
 *   labelType: 'Signature Series',
 *   franchiseTier: 1,
 *   era: 'bronze',
 *   printRun: 100000,
 *   year: 1974
 * });
 * 
 * // Generate ticker symbols
 * const ticker = PricingEngine.generateGradedSymbol({
 *   title: 'Amazing Spider-Man',
 *   issue: '129',
 *   grader: 'CGC',
 *   grade: '9.8',
 *   labelType: 'Signature Series'
 * });
 * // Result: "AMAZINGS.#129.CGC.9.8.SS"
 * ```
 */

export * from './PanelProfitsPricingEngine';
export { default } from './PanelProfitsPricingEngine';
