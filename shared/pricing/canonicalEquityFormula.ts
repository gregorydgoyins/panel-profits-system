/**
 * PANEL PROFITS — CANONICAL EQUITY PRICING FORMULA
 * ================================================
 * 
 * THIS FILE IS LOCKED. DO NOT MODIFY.
 * 
 * If Replit deviates from this, it is WRONG.
 * 
 * Two separate ledgers:
 * 1. WAV (Whole Asset Value) - Intrinsic collectible value
 * 2. TSP (Tradeable Share Price) - WAV ÷ 100
 * 3. Hard Costs - Transactional overhead (grading, signature) - NEVER divided
 * 
 * Hard costs affect what the player PAYS, not what the asset IS WORTH.
 */

// =============================================
// CONSTANTS (LOCKED)
// =============================================

export const ROUND_LOT = 100;
export const GRADE_COST = 25.00;
export const SIGNATURE_GRADE_COST = 25.00;
export const SIGNATURE_MAJOR_MULTIPLIER = 0.20;
export const SIGNATURE_MINOR_MULTIPLIER = 0.10;

// =============================================
// ERA MULTIPLIERS (CANON LOCKED)
// =============================================

export const ERA_MULTIPLIERS: Record<string, number> = {
  'GOLDEN': 1.6,
  'SILVER': 1.35,
  'EARLY_BRONZE': 1.2,
  'LATE_BRONZE_COPPER': 1.1,
  'MODERN_MAINSTREAM_KEY': 1.0,
  'INDEPENDENT_ELIGIBLE': 0.9,
};

export function getEraMultiplier(era: string): number {
  return ERA_MULTIPLIERS[era?.toUpperCase()] ?? 1.0;
}

// =============================================
// PUBLISHER TIER MULTIPLIERS (CANON LOCKED)
// =============================================

export const PUBLISHER_TIER_MULTIPLIERS: Record<string, number> = {
  'MAJOR_X10': 1.25,
  'UPPER_INDIE_X6': 1.1,
  'MID_X4': 0.95,
  'MICRO_X3': 0.8,
};

export function getPublisherTierMultiplier(tier: string): number {
  return PUBLISHER_TIER_MULTIPLIERS[tier?.toUpperCase()] ?? 1.0;
}

// =============================================
// KEY ISSUE MULTIPLIERS (CANON LOCKED)
// =============================================

export const KEY_ISSUE_MULTIPLIERS: Record<string, number> = {
  'NONE': 1.0,
  'MINOR_KEY': 1.2,
  'MAJOR_KEY': 1.5,
};

export function getKeyIssueMultiplier(keyType: string): number {
  return KEY_ISSUE_MULTIPLIERS[keyType?.toUpperCase()] ?? 1.0;
}

// =============================================
// VARIANT MULTIPLIERS (CANON LOCKED)
// =============================================

export const VARIANT_MULTIPLIERS: Record<string, number> = {
  'BASE': 1.0,
  'A_COVER': 1.0,
  'B_COVER': 1.05,
  'C_COVER': 1.1,
  '1:10': 1.91,
  '1:25': 2.23,
  '1:50': 2.50,
  '1:100': 2.50,
  'RETAILER_EXCLUSIVE': 1.25,
  'FOIL': 1.15,
  'VIRGIN': 1.35,
  'SKETCH': 1.6,
  'ERROR_PRINTING': 1.15,
  'FACSIMILE': 0.8,
};

export function getVariantMultiplier(variant: string): number {
  return VARIANT_MULTIPLIERS[variant?.toUpperCase()] ?? 1.0;
}

export function getIncentiveRatioMultiplier(ratio: number): number {
  const mult = 1.10 + 0.35 * Math.log(ratio);
  return Math.min(2.50, Math.max(1.10, mult));
}

// =============================================
// GRADE MULTIPLIERS (CGC Scale)
// =============================================

export const GRADE_MULTIPLIERS: Record<number, number> = {
  10.0: 2.2,
  9.9: 1.9,
  9.8: 1.6,
  9.6: 1.35,
  9.4: 1.15,
  9.2: 1.0,
  9.0: 0.97,
  8.0: 0.9,
  6.0: 0.75,
  4.0: 0.6,
  2.0: 0.5,
  0.5: 0.4,
};

export function getGradeMultiplier(grade: number): number {
  if (GRADE_MULTIPLIERS[grade] !== undefined) {
    return GRADE_MULTIPLIERS[grade];
  }
  const sortedGrades = Object.keys(GRADE_MULTIPLIERS)
    .map(Number)
    .sort((a, b) => a - b);
  
  if (grade <= sortedGrades[0]) {
    return 0.4;
  }
  if (grade >= sortedGrades[sortedGrades.length - 1]) {
    return 2.2;
  }
  
  for (let i = 0; i < sortedGrades.length - 1; i++) {
    const lowerGrade = sortedGrades[i];
    const upperGrade = sortedGrades[i + 1];
    if (grade >= lowerGrade && grade < upperGrade) {
      const lowerMult = GRADE_MULTIPLIERS[lowerGrade];
      const upperMult = GRADE_MULTIPLIERS[upperGrade];
      const ratio = (grade - lowerGrade) / (upperGrade - lowerGrade);
      return lowerMult + ratio * (upperMult - lowerMult);
    }
  }
  return 0.4;
}

// =============================================
// GRADING COMPANY MULTIPLIERS
// =============================================

export const COMPANY_MULTIPLIERS: Record<string, number> = {
  CGC: 1.00,
  CBCS: 0.95,
  PGX: 0.85,
};

export function getCompanyMultiplier(company: string): number {
  return COMPANY_MULTIPLIERS[company?.toUpperCase()] ?? 0.85;
}

// =============================================
// LABEL MODIFIERS
// =============================================

export const LABEL_MULTIPLIERS: Record<string, number> = {
  UNIVERSAL: 1.0,
  BLUE: 1.0,
  QUALIFIED: 0.6,
  GREEN: 0.6,
  MODIFIED: 0.4,
  PURPLE: 0.4,
  SIGNATURE: 1.0,
  YELLOW: 1.0,
};

export function getLabelMultiplier(label: string): number {
  return LABEL_MULTIPLIERS[label?.toUpperCase()] ?? 1.0;
}

// =============================================
// ALL VALID GRADES (Blue Label)
// =============================================

export const ALL_GRADES: number[] = [
  0.5, 2.0, 4.0, 6.0, 8.0, 9.0, 9.2, 9.4, 9.6, 9.8, 9.9, 10.0
];

export const COMPANIES = ['CGC', 'CBCS', 'PGX'] as const;
export const LABELS = ['UNIVERSAL', 'QUALIFIED', 'MODIFIED'] as const;

// =============================================
// VARIANT STRUCTURE
// =============================================

export interface ComicVariant {
  variantId: string;
  baseComicId: string;
  title: string;
  series: string;
  issueNumber: string;
  isRaw: boolean;
  grade: number | null;
  company: string | null;
  label: string | null;
  hasMajorSignature: boolean;
  hasMinorSignature: boolean;
  fmvRaw: number;
  wav: number;
  tsp: number;
}

export interface HardCosts {
  gradingCost: number;
  signatureCost: number;
  totalHardCosts: number;
}

export interface PlayerCost {
  sharesCost: number;
  hardCosts: number;
  commission: number;
  totalOutlay: number;
}

// =============================================
// CANONICAL WAV CALCULATION
// =============================================

export interface WavInputs {
  fmvRaw: number;
  eraMultiplier?: number;
  publisherTierMultiplier?: number;
  keyIssueMultiplier?: number;
  variantMultiplier?: number;
  newsstandMultiplier?: number;
  scarcityMultiplier?: number;
  rawConditionMultiplier?: number;
  gradeMultiplier?: number;
  companyMultiplier?: number;
  labelMultiplier?: number;
  majorSignatures?: number;
  minorSignatures?: number;
}

export function calculateWAV(inputs: WavInputs): number {
  const {
    fmvRaw,
    eraMultiplier = 1.0,
    publisherTierMultiplier = 1.0,
    keyIssueMultiplier = 1.0,
    variantMultiplier = 1.0,
    newsstandMultiplier = 1.0,
    scarcityMultiplier = 1.0,
    rawConditionMultiplier = 1.0,
    gradeMultiplier = 1.0,
    companyMultiplier = 1.0,
    labelMultiplier = 1.0,
    majorSignatures = 0,
    minorSignatures = 0,
  } = inputs;

  const rawAdjusted = fmvRaw
    * eraMultiplier
    * publisherTierMultiplier
    * keyIssueMultiplier
    * variantMultiplier
    * newsstandMultiplier
    * scarcityMultiplier
    * rawConditionMultiplier;

  const gradedBase = rawAdjusted * gradeMultiplier * companyMultiplier;

  const labelAdjusted = gradedBase * labelMultiplier;

  const signatureAdjusted = labelAdjusted
    * (1 + (majorSignatures * SIGNATURE_MAJOR_MULTIPLIER))
    * (1 + (minorSignatures * SIGNATURE_MINOR_MULTIPLIER));

  return signatureAdjusted;
}

// =============================================
// CANONICAL TSP CALCULATION
// =============================================

export function calculateTSP(wav: number): number {
  return Math.round((wav / ROUND_LOT) * 100) / 100;
}

// =============================================
// HARD COSTS (SEPARATE LEDGER - NEVER DIVIDED)
// =============================================

export function calculateHardCosts(isGraded: boolean, isSignatureSeries: boolean): HardCosts {
  const gradingCost = isGraded ? GRADE_COST : 0;
  const signatureCost = isSignatureSeries ? SIGNATURE_GRADE_COST : 0;
  return {
    gradingCost,
    signatureCost,
    totalHardCosts: gradingCost + signatureCost,
  };
}

// =============================================
// PLAYER COST CALCULATION (WHAT THEY PAY)
// =============================================

export function calculatePlayerCost(
  tsp: number,
  shares: number,
  hardCosts: HardCosts,
  commissionRate: number = 0.01
): PlayerCost {
  const sharesCost = tsp * shares;
  const commission = sharesCost * commissionRate;
  return {
    sharesCost,
    hardCosts: hardCosts.totalHardCosts,
    commission,
    totalOutlay: sharesCost + hardCosts.totalHardCosts + commission,
  };
}

// =============================================
// VARIANT EXPANSION (Generate all variants for a comic)
// =============================================

export function expandComicVariants(
  baseComicId: string,
  title: string,
  series: string,
  issueNumber: string,
  fmvRaw: number
): ComicVariant[] {
  const variants: ComicVariant[] = [];

  variants.push({
    variantId: `${baseComicId}-RAW`,
    baseComicId,
    title,
    series,
    issueNumber,
    isRaw: true,
    grade: null,
    company: null,
    label: null,
    hasMajorSignature: false,
    hasMinorSignature: false,
    fmvRaw,
    wav: fmvRaw,
    tsp: calculateTSP(fmvRaw),
  });

  for (const company of COMPANIES) {
    for (const label of LABELS) {
      for (const grade of ALL_GRADES) {
        const gradeMultiplier = getGradeMultiplier(grade);
        const companyMultiplier = getCompanyMultiplier(company);
        const labelMultiplier = getLabelMultiplier(label);

        const wav = calculateWAV({
          fmvRaw,
          gradeMultiplier,
          companyMultiplier,
          labelMultiplier,
        });

        const tsp = calculateTSP(wav);

        const gradeSuffix = grade.toString().replace('.', '');
        const variantId = `${baseComicId}-${company}-${label}-${gradeSuffix}`;

        variants.push({
          variantId,
          baseComicId,
          title,
          series,
          issueNumber,
          isRaw: false,
          grade,
          company,
          label,
          hasMajorSignature: false,
          hasMinorSignature: false,
          fmvRaw,
          wav,
          tsp,
        });
      }
    }
  }

  return variants;
}

// =============================================
// QUICK VARIANT COUNT
// =============================================

export const VARIANTS_PER_COMIC = 1 + (COMPANIES.length * LABELS.length * ALL_GRADES.length);

// =============================================
// FORMAT HELPERS
// =============================================

export function formatPrice(value: number): string {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatTSP(tsp: number): string {
  return formatPrice(tsp);
}

export function formatWAV(wav: number): string {
  return formatPrice(wav);
}
