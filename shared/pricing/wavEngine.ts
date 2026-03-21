/**
 * CANONICAL PRICING ENGINE FOR PANEL PROFITS
 * 
 * THE LOCKED FORMULA:
 * 
 * RAW BOOKS:
 *   TSP = TFV / 100 (no premium)
 * 
 * GRADED BOOKS (Universal/Modified/Qualified):
 *   TSP = (TFV × GradeState × CompanyWeight / 100) + $25.00
 * 
 * GRADED SIGNATURE BOOKS:
 *   TSP = (TFV × GradeState × CompanyWeight × SigMultipliers / 100) + $50.00
 *   ($25 grading + $25 signature = $50 total premium)
 * 
 * KEY PRINCIPLE: Value is multiplied. Costs are added LAST (after division).
 * 
 * ORDER OF OPERATIONS:
 * 1. Start with base price (WAV from PriceCharting)
 * 2. Apply all multipliers: Era × Genre × Keys × Variant × Condition × Rarity
 * 3. Result = TFV (True Fair Value)
 * 4. For GRADED: Apply GradeState multiplier (Universal 1.0, Qualified 0.6, Modified 0.4)
 * 5. For GRADED: Apply Company weight (CGC 1.0, CBCS 0.90, PGX 0.85)
 * 6. For SIGNATURE: Apply Signature multipliers (Major 1.2×, Minor 1.1× - multiplicative)
 * 7. Divide by 100 to get base share price
 * 8. Add premium LAST: +$25 for graded, +$50 for signature ($25 + $25)
 * 
 * POST-TRADE COSTS (applied AFTER execution):
 * - Brokerage commission
 * - House carry cost
 * - Transaction friction
 * 
 * SAFETY CAPS:
 * - Max combined multiplier: 20×
 * - Variant cap: 5×
 * - Key cap: 3.5×
 */

import pricingConfig from './pricing_config.json';

export const TOTAL_SHARES = pricingConfig.shares.total_shares_per_issue;
export const ROUND_LOT = pricingConfig.shares.round_lot;
export const GRADING_PREMIUM = pricingConfig.grading.grading_premium;
export const SIGNATURE_GRADING_PREMIUM = pricingConfig.grading.signature_grading_premium;
export const GRADED_TSP_FLOOR = pricingConfig.grading.graded_tsp_floor;

export const MAX_COMBINED_MULTIPLIER = pricingConfig.safety_caps.max_combined_multiplier;
export const VARIANT_CAP = pricingConfig.safety_caps.variant_multiplier_cap;
export const KEY_CAP = pricingConfig.safety_caps.key_multiplier_cap;

export type Era = 'golden' | 'silver' | 'bronze' | 'copper' | 'modern' | 'post_modern';
export type Genre = 'superhero' | 'horror' | 'crime' | 'sci_fi' | 'fantasy' | 'romance' | 'war' | 'western' | 'humor';
export type GradingCompany = 'cgc' | 'cbcs' | 'pgx';
export type RawCondition = 'nm' | 'vf_nm' | 'vf' | 'fn_vf' | 'fn' | 'vg_fn' | 'vg' | 'g_vg' | 'g' | 'fr_g' | 'fr' | 'pr';
export type GradeState = 'universal' | 'modified' | 'qualified' | 'signature';
export type LabelType = 'universal' | 'signature_series' | 'qualified' | 'conserved' | 'restored' | 'a_cover' | 'b_cover' | 'c_cover' | 'married';
export type RestorationType = 'none' | 'slight_amateur' | 'slight_professional' | 'moderate_amateur' | 'moderate_professional' | 'extensive_amateur' | 'extensive_professional';
export type KeyType = 'first_appearance_major' | 'first_appearance_minor' | 'origin_issue' | 'death_major' | 'death_minor' | 'costume_change' | 'major_story_beat' | 'team_formation' | 'wedding' | 'crossover_start' | 'last_issue' | 'non_key';
export type CreatorTier = 'legendary' | 'elite' | 'proven' | 'journeyman' | 'unknown';
export type CharacterClass = 'franchise_icon' | 'core_hero_villain' | 'secondary' | 'sidekick_henchman' | 'niche_cult' | 'obscure';
export type HouseSkillLevel = 'elite' | 'strong' | 'average' | 'weak' | 'avoid';
export type RarityTier = 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
export type SignatureType = 'major' | 'minor';

export interface GradingInfo {
  isGraded: boolean;
  grade?: number;
  company?: GradingCompany;
  label?: LabelType;
  gradeState?: GradeState;
  restoration?: RestorationType;
  signatureCount?: number;
  signatures?: SignatureType[];
  hasSketch?: boolean;
  rawCondition?: RawCondition;
}

export interface VariantInfo {
  channel: 'newsstand' | 'direct' | 'canadian_price' | 'uk_pence' | 'mark_jewelers' | 'whitman';
  isRatioVariant?: boolean;
  printRun?: number;
  variantRun?: number;
  coverType?: 'virgin' | 'foil' | 'glow_in_dark' | 'chromium' | 'lenticular' | 'die_cut' | 'gatefold' | 'standard';
}

export interface CreatorInfo {
  tier: CreatorTier;
  isPrimary: boolean;
}

export interface CharacterInfo {
  class: CharacterClass;
  participationType: 'first_appearance' | 'origin' | 'lead_role' | 'ensemble' | 'cameo';
  isHero: boolean;
}

export interface HouseInfo {
  stockSkill: HouseSkillLevel;
  liquiditySkill: HouseSkillLevel;
  preservationSkill: HouseSkillLevel;
}

export interface WAVInput {
  rawPrice: number;
  era: Era;
  genre: Genre;
  grading: GradingInfo;
  keyTypes: KeyType[];
  variant: VariantInfo;
  floatRatio: number;
  creators: CreatorInfo[];
  characters: CharacterInfo[];
  house: HouseInfo;
  rarityTier: RarityTier;
}

export interface WAVComponentBreakdown {
  rawPrice: number;
  eraMultiplier: number;
  genreMultiplier: number;
  conditionMultiplier: number;
  keyMultiplier: number;
  variantMultiplier: number;
  floatMultiplier: number;
  creatorMultiplier: number;
  characterMultiplier: number;
  houseMultiplier: number;
  rarityMultiplier: number;
  gradingCarryCost: number;
  wavBeforeGrading: number;
  wav: number;
  tsp: number;
  roundLotValue: number;
}

export function getEraMultiplier(era: Era): number {
  return pricingConfig.era_base[era] ?? 1.0;
}

export function getGenreMultiplier(genre: Genre): number {
  return pricingConfig.genre_modifier[genre] ?? 1.0;
}

export function getConditionMultiplier(grading: GradingInfo): number {
  let baseCondition = 1.0;

  if (grading.isGraded && grading.grade !== undefined) {
    const gradeKey = grading.grade.toFixed(1);
    const gradeTable = pricingConfig.condition.cgc_grades as Record<string, number>;
    baseCondition = gradeTable[gradeKey] ?? 0.5;

    if (grading.company && grading.company !== 'cgc') {
      const graderWeight = pricingConfig.condition.grader_weight[grading.company] ?? 1.0;
      baseCondition *= graderWeight;
    }
  } else if (grading.rawCondition) {
    baseCondition = pricingConfig.condition.raw_conditions[grading.rawCondition] ?? 0.20;
  }

  const restorationMod = grading.restoration 
    ? pricingConfig.condition.restoration[grading.restoration] ?? 1.0 
    : 1.0;

  const labelMod = grading.label 
    ? pricingConfig.condition.label_modifiers[grading.label] ?? 1.0 
    : 1.0;

  let signatureBonus = 0;
  if (grading.signatureCount && grading.signatureCount > 0) {
    signatureBonus = grading.signatureCount * pricingConfig.condition.signature_bonus_per_creator;
  }
  if (grading.hasSketch) {
    signatureBonus += pricingConfig.condition.sketch_remarque_bonus;
  }

  return baseCondition * restorationMod * labelMod * (1 + signatureBonus);
}

export function getKeyMultiplier(keyTypes: KeyType[]): number {
  if (keyTypes.length === 0 || (keyTypes.length === 1 && keyTypes[0] === 'non_key')) {
    return 1.0;
  }

  let multiplier = 1.0;
  const keyConfig = pricingConfig.key_significance as Record<string, number>;
  
  for (const keyType of keyTypes) {
    if (keyType !== 'non_key') {
      multiplier *= keyConfig[keyType] ?? 1.0;
    }
  }

  const cap = keyConfig.key_multiplier_cap ?? 4.0;
  return Math.min(multiplier, cap);
}

export function getVariantMultiplier(variant: VariantInfo): number {
  let channelMod = pricingConfig.variant.channel[variant.channel] ?? 1.0;

  if (variant.isRatioVariant && variant.printRun && variant.variantRun) {
    const ratioMod = Math.sqrt(variant.printRun / variant.variantRun);
    channelMod *= ratioMod;
  }

  if (variant.coverType && variant.coverType !== 'standard') {
    const coverMods: Record<string, number> = {
      virgin: pricingConfig.variant.virgin_cover,
      foil: pricingConfig.variant.foil_cover,
      glow_in_dark: pricingConfig.variant.glow_in_dark,
      chromium: pricingConfig.variant.chromium,
      lenticular: pricingConfig.variant.lenticular,
      die_cut: pricingConfig.variant.die_cut,
      gatefold: pricingConfig.variant.gatefold
    };
    channelMod *= coverMods[variant.coverType] ?? 1.0;
  }

  return channelMod;
}

export function getFloatMultiplier(floatRatio: number): number {
  const floatConfig = pricingConfig.float_pressure;
  
  if (floatRatio < floatConfig.ultra_tight.max_ratio) return floatConfig.ultra_tight.multiplier;
  if (floatRatio < floatConfig.tight.max_ratio) return floatConfig.tight.multiplier;
  if (floatRatio < floatConfig.low.max_ratio) return floatConfig.low.multiplier;
  if (floatRatio < floatConfig.normal.max_ratio) return floatConfig.normal.multiplier;
  return floatConfig.high.multiplier;
}

export function getCreatorMultiplier(creators: CreatorInfo[]): number {
  if (creators.length === 0) return 1.0;

  const creatorConfig = pricingConfig.creator_tier as Record<string, number>;
  let totalWeight = 0;
  let weightedSum = 0;

  for (const creator of creators) {
    const tierMod = creatorConfig[creator.tier] ?? 1.0;
    const weight = creator.isPrimary 
      ? creatorConfig.primary_weight 
      : creatorConfig.secondary_weight;
    
    weightedSum += tierMod * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? weightedSum / totalWeight : 1.0;
}

export function getCharacterMultiplier(characters: CharacterInfo[]): number {
  if (characters.length === 0) return 1.0;

  const classConfig = pricingConfig.character_class as Record<string, number>;
  const participationConfig = pricingConfig.character_participation as Record<string, number>;
  
  let maxMultiplier = 0;

  for (const character of characters) {
    const classMod = classConfig[character.class] ?? 1.0;
    const participationMod = participationConfig[character.participationType] ?? 0.5;
    const combined = classMod * participationMod;
    maxMultiplier = Math.max(maxMultiplier, combined);
  }

  return maxMultiplier > 0 ? maxMultiplier : 1.0;
}

export function getHouseMultiplier(house: HouseInfo): number {
  const houseConfig = pricingConfig.house_competency;
  
  const stockMod = houseConfig.stock_skill[house.stockSkill] ?? 1.0;
  const preservationMod = houseConfig.preservation_skill[house.preservationSkill] ?? 1.0;

  return stockMod * preservationMod;
}

export function getRarityMultiplier(rarityTier: RarityTier): number {
  return pricingConfig.rarity_signal[rarityTier] ?? 1.0;
}

export function calculateWAV(input: WAVInput): WAVComponentBreakdown {
  const eraMultiplier = getEraMultiplier(input.era);
  const genreMultiplier = getGenreMultiplier(input.genre);
  const conditionMultiplier = getConditionMultiplier(input.grading);
  const keyMultiplier = getKeyMultiplier(input.keyTypes);
  const variantMultiplier = Math.min(getVariantMultiplier(input.variant), VARIANT_CAP);
  const floatMultiplier = getFloatMultiplier(input.floatRatio);
  const creatorMultiplier = getCreatorMultiplier(input.creators);
  const characterMultiplier = getCharacterMultiplier(input.characters);
  const houseMultiplier = getHouseMultiplier(input.house);
  const rarityMultiplier = getRarityMultiplier(input.rarityTier);

  let combinedMultiplier = 
    eraMultiplier
    * genreMultiplier
    * conditionMultiplier
    * keyMultiplier
    * variantMultiplier
    * floatMultiplier
    * creatorMultiplier
    * characterMultiplier
    * houseMultiplier
    * rarityMultiplier;

  combinedMultiplier = Math.min(combinedMultiplier, MAX_COMBINED_MULTIPLIER);

  const tfv = input.rawPrice * combinedMultiplier;

  let gradedValue = tfv;
  let gradingPremium = 0;

  if (input.grading.isGraded) {
    const gradeStateMultiplier = getGradeStateMultiplier(input.grading.gradeState || 'universal');
    const signatureMultiplier = getSignatureMultiplier(input.grading.signatures || []);
    gradedValue = tfv * gradeStateMultiplier * signatureMultiplier;
    gradingPremium = GRADING_PREMIUM;
    
    // Add signature premium if gradeState is 'signature' OR if signatures array has items
    const hasSignatures = (input.grading.signatures && input.grading.signatures.length > 0) ||
                          input.grading.gradeState === 'signature';
    if (hasSignatures) {
      gradingPremium += SIGNATURE_GRADING_PREMIUM;
    }
  }

  // CANONICAL FORMULA: Premium is added LAST, after division
  // TSP = (gradedValue / 100) + premium
  const tsp = (gradedValue / TOTAL_SHARES) + gradingPremium;
  const finalTsp = input.grading.isGraded ? Math.max(tsp, GRADED_TSP_FLOOR) : tsp;
  const roundLotValue = finalTsp * ROUND_LOT;

  return {
    rawPrice: input.rawPrice,
    eraMultiplier,
    genreMultiplier,
    conditionMultiplier,
    keyMultiplier,
    variantMultiplier,
    floatMultiplier,
    creatorMultiplier,
    characterMultiplier,
    houseMultiplier,
    rarityMultiplier,
    gradingCarryCost: gradingPremium,
    wavBeforeGrading: tfv,
    wav: gradedValue,
    tsp: finalTsp,
    roundLotValue
  };
}

export function getGradeStateMultiplier(gradeState: GradeState): number {
  const gradeStateMap: Record<GradeState, number> = {
    universal: pricingConfig.grade_state.universal,
    qualified: pricingConfig.grade_state.qualified,
    modified: pricingConfig.grade_state.modified,
    signature: 1.0
  };
  return gradeStateMap[gradeState] ?? 1.0;
}

export function getSignatureMultiplier(signatures: SignatureType[]): number {
  if (!signatures || signatures.length === 0) return 1.0;
  
  const sigMap: Record<SignatureType, number> = {
    major: pricingConfig.signature_value.major,
    minor: pricingConfig.signature_value.minor
  };
  
  let multiplier = 1.0;
  for (const sig of signatures) {
    multiplier *= sigMap[sig] ?? 1.0;
  }
  
  return multiplier;
}

export function calculateTSP(wav: number): number {
  return wav / TOTAL_SHARES;
}

export function formatPrice(price: number): string {
  return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function getVolatility(
  era: Era, 
  genre: Genre, 
  isHero: boolean
): number {
  const volatilityConfig = pricingConfig.volatility;
  const eraVol = volatilityConfig.era_volatility[era] ?? 0.20;
  const genreVol = volatilityConfig.genre_volatility[genre] ?? 1.0;
  const characterMod = isHero 
    ? volatilityConfig.hero_dampening 
    : volatilityConfig.villain_amplification;
  
  return eraVol * genreVol * characterMod;
}

export function calculateSpread(
  tsp: number,
  volatility: number,
  floatRatio: number,
  houseLiquidity: HouseSkillLevel
): { bid: number; ask: number; spread: number } {
  const liquidityMod = pricingConfig.house_competency.liquidity_skill[houseLiquidity] ?? 1.0;
  const spreadPercent = volatility * floatRatio * liquidityMod;
  const halfSpread = (tsp * spreadPercent) / 2;

  return {
    bid: Math.max(0, tsp - halfSpread),
    ask: tsp + halfSpread,
    spread: halfSpread * 2
  };
}

export interface ComicEquityVariant {
  ticker: string;
  name: string;
  isRaw: boolean;
  company: GradingCompany | null;
  gradeState: GradeState | null;
  labelColor: string;
  labelName: string;
  tfv: number;
  tsp: number;
  roundLotValue: number;
}

export interface ComicBaseInfo {
  id: string;
  series: string;
  issueNumber: string;
  publisher: string;
  era: Era;
  wav: number;
  coverUrl?: string;
}

export function generateAll13Variants(comic: ComicBaseInfo): ComicEquityVariant[] {
  const variants: ComicEquityVariant[] = [];
  const labelTypes = pricingConfig.label_types;
  const companies: GradingCompany[] = ['cgc', 'pgx', 'cbcs'];
  const gradeStates: GradeState[] = ['universal', 'modified', 'qualified', 'signature'];

  const tfv = comic.wav;

  const rawTicker = `STK-${comic.id}-RAW`;
  variants.push({
    ticker: rawTicker,
    name: `${comic.series} #${comic.issueNumber} (RAW)`,
    isRaw: true,
    company: null,
    gradeState: null,
    labelColor: '#FFFFFF',
    labelName: 'Raw',
    tfv: tfv,
    tsp: tfv / TOTAL_SHARES,
    roundLotValue: tfv
  });

  for (const company of companies) {
    const companyConfig = pricingConfig.grading_companies[company];
    const companyWeight = companyConfig.weight;
    const companyLabel = companyConfig.label;

    for (const state of gradeStates) {
      const stateMultiplier = getGradeStateMultiplier(state);
      const gradedValue = tfv * stateMultiplier * companyWeight;
      const labelInfo = labelTypes[state];

      const tsp = (gradedValue / TOTAL_SHARES) + GRADING_PREMIUM;
      const ticker = `STK-${comic.id}-${companyLabel}-${state.toUpperCase().slice(0, 3)}`;

      variants.push({
        ticker,
        name: `${comic.series} #${comic.issueNumber} (${companyLabel} ${labelInfo.name})`,
        isRaw: false,
        company,
        gradeState: state,
        labelColor: labelInfo.color,
        labelName: labelInfo.name,
        tfv: tfv,
        tsp: Math.max(tsp, GRADED_TSP_FLOOR),
        roundLotValue: Math.max(tsp, GRADED_TSP_FLOOR) * ROUND_LOT
      });
    }
  }

  return variants;
}

export function calculateSimpleTFV(wav: number, era: Era): number {
  const eraMultiplier = getEraMultiplier(era);
  return wav * eraMultiplier;
}

export function calculateRawTSP(tfv: number): number {
  return tfv / TOTAL_SHARES;
}

export function calculateGradedTSP(
  tfv: number, 
  gradeState: GradeState, 
  company: GradingCompany,
  hasSig: boolean = false
): number {
  const stateMultiplier = getGradeStateMultiplier(gradeState);
  const companyWeight = pricingConfig.grading_companies[company].weight;
  const gradedValue = tfv * stateMultiplier * companyWeight;
  let premium = GRADING_PREMIUM;
  if (hasSig) premium += SIGNATURE_GRADING_PREMIUM;
  const tsp = (gradedValue / TOTAL_SHARES) + premium;
  return Math.max(tsp, GRADED_TSP_FLOOR);
}
