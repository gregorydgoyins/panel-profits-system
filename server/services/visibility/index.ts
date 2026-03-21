/**
 * VISIBILITY INFRASTRUCTURE
 * 
 * Panel Profits operates under deliberate information asymmetry.
 * Market mechanics are real and continuous.
 * Visibility is earned, never granted.
 * Truth is revealed only after consequence.
 * 
 * Core Components:
 * - VisibilityTier: Career-to-visibility mapping
 * - VisibilityGate: Filter layer between engines and UI
 * - InstitutionalLanguage: Engine term translation
 * - AutopsyPipeline: Post-event revelation system
 * 
 * Career advancement increases information fidelity, NOT mechanical advantage.
 */

export * as VisibilityTier from './visibilityTierService.js';
export * as VisibilityGate from './visibilityGateService.js';
export * as InstitutionalLanguage from './institutionalLanguageService.js';
export * as AutopsyPipeline from './autopsyPipelineService.js';

export {
  VisibilityTier as VisibilityTierEnum,
  CareerTier,
  MarketStressLevel,
  getVisibilityTier,
  getVisibilityLevel,
  canSee,
  canSeeByCareer,
  getVisibilityPermissions,
  getEffectiveVisibility,
  getCrisisOpacity,
  getCareerTierFromNumeric,
  getNumericFromCareerTier
} from './visibilityTierService.js';

export {
  filterEngineOutput,
  filterTradeEvent,
  filterMarketState,
  answerWhyDuringEvent
} from './visibilityGateService.js';

export {
  queueAutopsy,
  revealAutopsies,
  getRevealedAutopsies,
  getAutopsyById,
  getAutopsySummary,
  recordEpochSummary,
  getEpochSummary,
  getAllEpochSummaries
} from './autopsyPipelineService.js';

export {
  translateEngineEvent,
  getGenericDegradedMessage,
  sanitizeForDisplay,
  formatStressLevel,
  sanitizeMessage,
  generateAutopsyExplanation,
  containsForbiddenTerms
} from './institutionalLanguageService.js';
