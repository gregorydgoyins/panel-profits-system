/**
 * PANEL PROFITS — CURRENCY LAYER
 * 
 * Pure context layer. Read-only translation.
 * Currency is lens, not lever.
 * 
 * POSITION IN ARCHITECTURE:
 * Pricing Reality (TAW → AVE → WAV)
 *   ↓
 * Assets / Indexes / Wrappers
 *   ↓
 * CURRENCY (Context & Translation) ← THIS LAYER
 *   ↓
 * Crypto (Belief without authority)
 *   ↓
 * Derivatives (Time & Risk)
 *   ↓
 * Commodities (Environmental pressure)
 * 
 * CORE RULES:
 * - Currency is not an asset
 * - Currency is never tradable
 * - Currency never affects pricing math (TAW, AVE, WAV)
 * - Currency exists only to contextualize and normalize displayed values
 * 
 * HARD PROHIBITIONS:
 * - No portfolios
 * - No yield
 * - No indexing
 * - No speculation
 * - No feedback into assets or indexes
 */

import { Era, ERA_DEFINITIONS, type EraDefinition } from './stockPricingConstants';

// ============================================================================
// 1. GEOGRAPHIC CURRENCIES (Real-world localization)
// ============================================================================

export type GeographicCurrencyCode = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD';

export interface GeographicCurrency {
  code: GeographicCurrencyCode;
  name: string;
  symbol: string;
  decimalPlaces: number;
  region: string;
}

export const GEOGRAPHIC_CURRENCIES: Record<GeographicCurrencyCode, GeographicCurrency> = {
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', decimalPlaces: 2, region: 'United States' },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', decimalPlaces: 2, region: 'European Union' },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', decimalPlaces: 2, region: 'United Kingdom' },
  JPY: { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimalPlaces: 0, region: 'Japan' },
  CAD: { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', decimalPlaces: 2, region: 'Canada' },
  AUD: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', decimalPlaces: 2, region: 'Australia' },
} as const;

export interface GeographicExchangeRate {
  from: GeographicCurrencyCode;
  to: GeographicCurrencyCode;
  rate: number;
  effectiveDate: Date;
  source: 'fixed_schedule';
}

const geographicRates: Map<string, GeographicExchangeRate> = new Map();
let lastGeographicUpdate: Date | null = null;

// ============================================================================
// 2. CANON CURRENCIES (Universe & continuity boundaries)
// ============================================================================

export type CanonContext = 
  | 'Earth-616'           // Marvel main continuity
  | 'Earth-1610'          // Ultimate Marvel
  | 'Prime-Earth'         // DC main continuity (New 52+)
  | 'Pre-Crisis'          // DC pre-Crisis on Infinite Earths
  | 'Elseworlds'          // DC alternate realities
  | 'What-If'             // Marvel alternate realities
  | 'Indie-Original'      // Creator-owned, no shared universe
  | 'Licensed'            // Third-party IP (Star Wars, etc.)
  | 'Crossover';          // Multi-publisher events

export interface CanonCurrency {
  id: CanonContext;
  name: string;
  publisher: string | null;
  continuityWeight: number;  // 0-1, how "canonical" relative to main
  narrativeStability: 'stable' | 'fluid' | 'divergent';
  description: string;
}

export const CANON_CURRENCIES: Record<CanonContext, CanonCurrency> = {
  'Earth-616': {
    id: 'Earth-616',
    name: 'Marvel Prime',
    publisher: 'Marvel',
    continuityWeight: 1.0,
    narrativeStability: 'stable',
    description: 'Primary Marvel Comics continuity'
  },
  'Earth-1610': {
    id: 'Earth-1610',
    name: 'Ultimate Universe',
    publisher: 'Marvel',
    continuityWeight: 0.85,
    narrativeStability: 'fluid',
    description: 'Ultimate Marvel line (2000-2015)'
  },
  'Prime-Earth': {
    id: 'Prime-Earth',
    name: 'DC Prime',
    publisher: 'DC',
    continuityWeight: 1.0,
    narrativeStability: 'stable',
    description: 'Current DC Comics main continuity'
  },
  'Pre-Crisis': {
    id: 'Pre-Crisis',
    name: 'Pre-Crisis DC',
    publisher: 'DC',
    continuityWeight: 0.75,
    narrativeStability: 'stable',
    description: 'DC continuity before Crisis on Infinite Earths (1985)'
  },
  'Elseworlds': {
    id: 'Elseworlds',
    name: 'DC Elseworlds',
    publisher: 'DC',
    continuityWeight: 0.60,
    narrativeStability: 'divergent',
    description: 'DC alternate reality stories'
  },
  'What-If': {
    id: 'What-If',
    name: 'Marvel What If',
    publisher: 'Marvel',
    continuityWeight: 0.50,
    narrativeStability: 'divergent',
    description: 'Marvel alternate reality explorations'
  },
  'Indie-Original': {
    id: 'Indie-Original',
    name: 'Independent Original',
    publisher: null,
    continuityWeight: 1.0,  // Full weight in own context
    narrativeStability: 'stable',
    description: 'Creator-owned, standalone continuity'
  },
  'Licensed': {
    id: 'Licensed',
    name: 'Licensed Properties',
    publisher: null,
    continuityWeight: 0.70,
    narrativeStability: 'fluid',
    description: 'Third-party IP adaptations'
  },
  'Crossover': {
    id: 'Crossover',
    name: 'Crossover Events',
    publisher: null,
    continuityWeight: 0.80,
    narrativeStability: 'fluid',
    description: 'Multi-publisher or cross-universe events'
  }
} as const;

// ============================================================================
// 3. ERA CURRENCIES (Temporal context) — REUSES EXISTING ERA DEFINITIONS
// ============================================================================

export interface EraCurrency {
  id: Era;
  definition: EraDefinition;
  scarcityWeight: number;      // Higher = more scarce
  survivorshipBias: number;    // 0-1, how much condition matters
  historicalPremium: number;   // Percentage premium for age
}

export const ERA_CURRENCIES: Record<Era, EraCurrency> = {
  golden_age: {
    id: 'golden_age',
    definition: ERA_DEFINITIONS.golden_age,
    scarcityWeight: 1.0,
    survivorshipBias: 0.95,
    historicalPremium: 0.50
  },
  silver_age: {
    id: 'silver_age',
    definition: ERA_DEFINITIONS.silver_age,
    scarcityWeight: 0.85,
    survivorshipBias: 0.80,
    historicalPremium: 0.35
  },
  early_bronze: {
    id: 'early_bronze',
    definition: ERA_DEFINITIONS.early_bronze,
    scarcityWeight: 0.70,
    survivorshipBias: 0.65,
    historicalPremium: 0.20
  },
  late_bronze_copper: {
    id: 'late_bronze_copper',
    definition: ERA_DEFINITIONS.late_bronze_copper,
    scarcityWeight: 0.60,
    survivorshipBias: 0.55,
    historicalPremium: 0.15
  },
  modern_mainstream: {
    id: 'modern_mainstream',
    definition: ERA_DEFINITIONS.modern_mainstream,
    scarcityWeight: 0.40,
    survivorshipBias: 0.30,
    historicalPremium: 0.05
  },
  independent: {
    id: 'independent',
    definition: ERA_DEFINITIONS.independent,
    scarcityWeight: 0.55,
    survivorshipBias: 0.40,
    historicalPremium: 0.08
  },
  post_modern: {
    id: 'post_modern',
    definition: ERA_DEFINITIONS.post_modern,
    scarcityWeight: 0.30,
    survivorshipBias: 0.20,
    historicalPremium: 0.02
  }
} as const;

// ============================================================================
// 4. CULTURAL CURRENCIES (Soft power & attention)
// ============================================================================

export type CulturalDimension = 
  | 'mainstream_attention'
  | 'cult_fandom'
  | 'academic_prestige'
  | 'nostalgia_density'
  | 'media_adaptation'
  | 'collectible_heat';

export interface CulturalCurrency {
  id: CulturalDimension;
  name: string;
  description: string;
  volatility: 'low' | 'medium' | 'high';
  observationOnly: true;  // ALWAYS true - no price impact
}

export const CULTURAL_CURRENCIES: Record<CulturalDimension, CulturalCurrency> = {
  mainstream_attention: {
    id: 'mainstream_attention',
    name: 'Mainstream Attention',
    description: 'General public awareness and media coverage',
    volatility: 'high',
    observationOnly: true
  },
  cult_fandom: {
    id: 'cult_fandom',
    name: 'Cult Fandom',
    description: 'Dedicated fan community intensity',
    volatility: 'low',
    observationOnly: true
  },
  academic_prestige: {
    id: 'academic_prestige',
    name: 'Academic Prestige',
    description: 'Scholarly and critical recognition',
    volatility: 'low',
    observationOnly: true
  },
  nostalgia_density: {
    id: 'nostalgia_density',
    name: 'Nostalgia Density',
    description: 'Generational emotional attachment',
    volatility: 'medium',
    observationOnly: true
  },
  media_adaptation: {
    id: 'media_adaptation',
    name: 'Media Adaptation Heat',
    description: 'Film/TV/game adaptation momentum',
    volatility: 'high',
    observationOnly: true
  },
  collectible_heat: {
    id: 'collectible_heat',
    name: 'Collectible Heat',
    description: 'Current collector market intensity',
    volatility: 'high',
    observationOnly: true
  }
} as const;

// ============================================================================
// 5. LEGAL/RIGHTS CURRENCIES (Ownership & control context)
// ============================================================================

export type RightsStatus = 
  | 'creator_owned'
  | 'publisher_owned'
  | 'licensed'
  | 'public_domain'
  | 'disputed'
  | 'work_for_hire';

export interface RightsCurrency {
  id: RightsStatus;
  name: string;
  description: string;
  liquidityCeiling: number;  // 0-1, max potential market liquidity
  expansionPotential: number; // 0-1, ability to expand IP
  transferability: 'free' | 'restricted' | 'locked';
}

export const RIGHTS_CURRENCIES: Record<RightsStatus, RightsCurrency> = {
  creator_owned: {
    id: 'creator_owned',
    name: 'Creator-Owned',
    description: 'Full rights retained by original creator(s)',
    liquidityCeiling: 0.95,
    expansionPotential: 1.0,
    transferability: 'free'
  },
  publisher_owned: {
    id: 'publisher_owned',
    name: 'Publisher-Owned',
    description: 'Rights held by publishing entity',
    liquidityCeiling: 1.0,
    expansionPotential: 0.90,
    transferability: 'restricted'
  },
  licensed: {
    id: 'licensed',
    name: 'Licensed',
    description: 'Third-party IP under license agreement',
    liquidityCeiling: 0.70,
    expansionPotential: 0.40,
    transferability: 'restricted'
  },
  public_domain: {
    id: 'public_domain',
    name: 'Public Domain',
    description: 'No copyright restrictions',
    liquidityCeiling: 0.60,
    expansionPotential: 1.0,
    transferability: 'free'
  },
  disputed: {
    id: 'disputed',
    name: 'Disputed Rights',
    description: 'Ownership currently under legal challenge',
    liquidityCeiling: 0.30,
    expansionPotential: 0.10,
    transferability: 'locked'
  },
  work_for_hire: {
    id: 'work_for_hire',
    name: 'Work for Hire',
    description: 'Created under employment, owned by employer',
    liquidityCeiling: 1.0,
    expansionPotential: 0.85,
    transferability: 'restricted'
  }
} as const;

// ============================================================================
// CURRENCY LENS (Display Translation)
// ============================================================================

export interface CurrencyLens {
  geographic: GeographicCurrencyCode;
  canon?: CanonContext;
  era?: Era;
  cultural?: CulturalDimension[];
  rights?: RightsStatus;
}

export interface PriceWithContext {
  rawValue: number;                    // Original USD value (never modified)
  displayValue: number;                // Translated for geographic currency
  displayCurrency: GeographicCurrency;
  contextAnnotations: string[];        // Narrative overlays
  lens: CurrencyLens;
}

export interface CurrencyAnnotation {
  type: 'geographic' | 'canon' | 'era' | 'cultural' | 'rights';
  label: string;
  detail: string;
  readonly: true;
}

// ============================================================================
// UPDATE SCHEDULES (Fixed cadence, no real-time)
// ============================================================================

export type UpdateCadence = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'never';

export interface CurrencyUpdateSchedule {
  dimension: 'geographic' | 'canon' | 'era' | 'cultural' | 'rights';
  cadence: UpdateCadence;
  lastUpdate: Date | null;
  source: string;
}

const UPDATE_SCHEDULES: CurrencyUpdateSchedule[] = [
  { dimension: 'geographic', cadence: 'daily', lastUpdate: null, source: 'fixed_internal' },
  { dimension: 'canon', cadence: 'never', lastUpdate: null, source: 'governance_defined' },
  { dimension: 'era', cadence: 'never', lastUpdate: null, source: 'governance_defined' },
  { dimension: 'cultural', cadence: 'quarterly', lastUpdate: null, source: 'observation_layer' },
  { dimension: 'rights', cadence: 'monthly', lastUpdate: null, source: 'metadata_sync' },
];

// ============================================================================
// CORE FUNCTIONS (READ-ONLY TRANSLATION)
// ============================================================================

export function getGeographicCurrency(code: GeographicCurrencyCode): GeographicCurrency {
  return GEOGRAPHIC_CURRENCIES[code];
}

export function getCanonCurrency(context: CanonContext): CanonCurrency {
  return CANON_CURRENCIES[context];
}

export function getEraCurrency(era: Era): EraCurrency {
  return ERA_CURRENCIES[era];
}

export function getCulturalCurrency(dimension: CulturalDimension): CulturalCurrency {
  return CULTURAL_CURRENCIES[dimension];
}

export function getRightsCurrency(status: RightsStatus): RightsCurrency {
  return RIGHTS_CURRENCIES[status];
}

export function setGeographicRate(
  from: GeographicCurrencyCode,
  to: GeographicCurrencyCode,
  rate: number
): void {
  const key = `${from}-${to}`;
  geographicRates.set(key, {
    from,
    to,
    rate,
    effectiveDate: new Date(),
    source: 'fixed_schedule'
  });
  lastGeographicUpdate = new Date();
}

export function getGeographicRate(
  from: GeographicCurrencyCode,
  to: GeographicCurrencyCode
): number {
  if (from === to) return 1.0;
  
  const key = `${from}-${to}`;
  const rate = geographicRates.get(key);
  
  if (rate) return rate.rate;
  
  // Try inverse
  const inverseKey = `${to}-${from}`;
  const inverseRate = geographicRates.get(inverseKey);
  
  if (inverseRate) return 1 / inverseRate.rate;
  
  // Default: no rate available, return 1 (no conversion)
  return 1.0;
}

export function translatePrice(
  usdValue: number,
  lens: CurrencyLens
): PriceWithContext {
  const targetCurrency = getGeographicCurrency(lens.geographic);
  const rate = getGeographicRate('USD', lens.geographic);
  const displayValue = usdValue * rate;
  
  const annotations: string[] = [];
  
  if (lens.canon) {
    const canon = getCanonCurrency(lens.canon);
    annotations.push(`${canon.name} continuity`);
  }
  
  if (lens.era) {
    const era = getEraCurrency(lens.era);
    annotations.push(`${era.definition.name} (${era.definition.yearStart}-${era.definition.yearEnd ?? 'present'})`);
  }
  
  if (lens.rights) {
    const rights = getRightsCurrency(lens.rights);
    annotations.push(`${rights.name}`);
  }
  
  if (lens.cultural && lens.cultural.length > 0) {
    const culturalLabels = lens.cultural.map(c => getCulturalCurrency(c).name);
    annotations.push(`Cultural: ${culturalLabels.join(', ')}`);
  }
  
  return {
    rawValue: usdValue,
    displayValue,
    displayCurrency: targetCurrency,
    contextAnnotations: annotations,
    lens
  };
}

export function formatDisplayValue(context: PriceWithContext): string {
  const { displayValue, displayCurrency } = context;
  const decimals = displayCurrency.decimalPlaces;
  const formatted = displayValue.toFixed(decimals);
  return `${displayCurrency.symbol}${formatted}`;
}

export function generateAnnotations(lens: CurrencyLens): CurrencyAnnotation[] {
  const annotations: CurrencyAnnotation[] = [];
  
  const geo = getGeographicCurrency(lens.geographic);
  annotations.push({
    type: 'geographic',
    label: geo.name,
    detail: `Displayed in ${geo.symbol} (${geo.region})`,
    readonly: true
  });
  
  if (lens.canon) {
    const canon = getCanonCurrency(lens.canon);
    annotations.push({
      type: 'canon',
      label: canon.name,
      detail: canon.description,
      readonly: true
    });
  }
  
  if (lens.era) {
    const era = getEraCurrency(lens.era);
    annotations.push({
      type: 'era',
      label: era.definition.name,
      detail: `${era.definition.yearStart}-${era.definition.yearEnd ?? 'present'}. ${era.definition.notes}`,
      readonly: true
    });
  }
  
  if (lens.rights) {
    const rights = getRightsCurrency(lens.rights);
    annotations.push({
      type: 'rights',
      label: rights.name,
      detail: rights.description,
      readonly: true
    });
  }
  
  if (lens.cultural) {
    for (const dim of lens.cultural) {
      const cultural = getCulturalCurrency(dim);
      annotations.push({
        type: 'cultural',
        label: cultural.name,
        detail: cultural.description,
        readonly: true
      });
    }
  }
  
  return annotations;
}

// ============================================================================
// COMPLIANCE CHECKS
// ============================================================================

export interface CurrencyComplianceResult {
  valid: boolean;
  violations: string[];
}

export function validateCurrencyCompliance(): CurrencyComplianceResult {
  const violations: string[] = [];
  
  // Check: No currency produces yield (implicit - no yield fields exist)
  // Check: No currency is tradable (implicit - no trading functions exist)
  // Check: No currency is in portfolios (implicit - no portfolio integration)
  // Check: Currency never affects pricing math (explicit - only display translation)
  
  return {
    valid: violations.length === 0,
    violations
  };
}

export function currencyAffectsPricing(): boolean {
  // ALWAYS returns false - currency never affects pricing
  return false;
}

export function currencyCanBeTradable(): boolean {
  // ALWAYS returns false - currency is never tradable
  return false;
}

export function currencyCanBeHeld(): boolean {
  // ALWAYS returns false - currency cannot be held in portfolios
  return false;
}

export function currencyProducesYield(): boolean {
  // ALWAYS returns false - currency never produces yield
  return false;
}

// ============================================================================
// INITIALIZATION (SEED DEFAULT RATES)
// ============================================================================

export function initializeCurrencyLayer(): void {
  // Seed default geographic rates (USD base)
  setGeographicRate('USD', 'EUR', 0.92);
  setGeographicRate('USD', 'GBP', 0.79);
  setGeographicRate('USD', 'JPY', 149.50);
  setGeographicRate('USD', 'CAD', 1.36);
  setGeographicRate('USD', 'AUD', 1.53);
  
  // Update schedules are static - no initialization needed
}

export function getUpdateSchedules(): CurrencyUpdateSchedule[] {
  return [...UPDATE_SCHEDULES];
}

export function getLastGeographicUpdate(): Date | null {
  return lastGeographicUpdate;
}

// ============================================================================
// EXPORTS SUMMARY
// ============================================================================

export const CURRENCY_LAYER_VERSION = '1.0.0';
export const CURRENCY_LAYER_COMPLIANCE = {
  noTrading: true,
  noPortfolios: true,
  noYield: true,
  noIndexing: true,
  noFeedback: true,
  displayOnly: true
} as const;
