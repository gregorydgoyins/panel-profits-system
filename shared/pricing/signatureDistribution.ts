/**
 * SIGNATURE DISTRIBUTION ENGINE FOR PANEL PROFITS
 * 
 * Signature variants are RANDOMLY distributed across ~800,000 titles.
 * Not every comic has signature variants - they're rare and collectible.
 * 
 * Distribution targets:
 * - ~15% of comics have ANY signature variant
 * - CGC has most signatures (weight 1.0)
 * - CBCS has moderate signatures (weight 0.6)
 * - PGX has fewest signatures (weight 0.35)
 * 
 * Multi-signature breakdown (when a comic HAS a signature):
 * - 70% single signature
 * - 22% dual signature
 * - 6% triple signature
 * - 2% sketch/signature remix
 */

export interface SignatureDistributionConfig {
  baseSignatureRate: number;
  keyIssueBonus: number;
  goldenSilverBonus: number;
  companyWeights: {
    CGC: number;
    CBCS: number;
    PGX: number;
  };
  multiSignatureOdds: {
    single: number;
    dual: number;
    triple: number;
    sketch: number;
  };
  minimumFloor: number;
}

export const SIGNATURE_DISTRIBUTION_CONFIG: SignatureDistributionConfig = {
  baseSignatureRate: 0.10,
  keyIssueBonus: 0.04,
  goldenSilverBonus: 0.02,
  companyWeights: {
    CGC: 1.0,
    CBCS: 0.6,
    PGX: 0.35
  },
  multiSignatureOdds: {
    single: 0.70,
    dual: 0.22,
    triple: 0.06,
    sketch: 0.02
  },
  minimumFloor: 0.005
};

function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

function seededRandom(seed: number): number {
  const a = 1664525;
  const c = 1013904223;
  const m = 2 ** 32;
  const next = (a * seed + c) % m;
  return next / m;
}

export function deterministicRandom(comicId: string | number, variantKey: string): number {
  const combinedKey = `${comicId}:${variantKey}`;
  const hash = hashString(combinedKey);
  return seededRandom(hash);
}

export type GradingCompany = 'CGC' | 'CBCS' | 'PGX';
export type SignatureCount = 0 | 1 | 2 | 3 | 4;

export interface SignatureAllocation {
  hasSignature: boolean;
  signatureCount: SignatureCount;
  signatureType: 'none' | 'single' | 'dual' | 'triple' | 'sketch';
}

export function calculateSignatureProbability(
  comicId: string | number,
  company: GradingCompany,
  isKeyIssue: boolean = false,
  era: string = 'modern'
): number {
  const config = SIGNATURE_DISTRIBUTION_CONFIG;
  
  let probability = config.baseSignatureRate;
  
  if (isKeyIssue) {
    probability += config.keyIssueBonus;
  }
  
  if (era === 'golden' || era === 'silver') {
    probability += config.goldenSilverBonus;
  }
  
  const companyWeight = config.companyWeights[company];
  probability *= companyWeight;
  
  probability = Math.max(probability, config.minimumFloor);
  
  probability = Math.min(probability, 0.25);
  
  return probability;
}

export function determineSignatureAllocation(
  comicId: string | number,
  company: GradingCompany,
  isKeyIssue: boolean = false,
  era: string = 'modern'
): SignatureAllocation {
  const probability = calculateSignatureProbability(comicId, company, isKeyIssue, era);
  
  const signatureRoll = deterministicRandom(comicId, `${company}:signature`);
  
  if (signatureRoll >= probability) {
    return {
      hasSignature: false,
      signatureCount: 0,
      signatureType: 'none'
    };
  }
  
  const multiRoll = deterministicRandom(comicId, `${company}:multi`);
  const config = SIGNATURE_DISTRIBUTION_CONFIG.multiSignatureOdds;
  
  let signatureCount: SignatureCount;
  let signatureType: 'single' | 'dual' | 'triple' | 'sketch';
  
  if (multiRoll < config.single) {
    signatureCount = 1;
    signatureType = 'single';
  } else if (multiRoll < config.single + config.dual) {
    signatureCount = 2;
    signatureType = 'dual';
  } else if (multiRoll < config.single + config.dual + config.triple) {
    signatureCount = 3;
    signatureType = 'triple';
  } else {
    signatureCount = 4;
    signatureType = 'sketch';
  }
  
  return {
    hasSignature: true,
    signatureCount,
    signatureType
  };
}

export function shouldIncludeSignatureVariant(
  comicId: string | number,
  company: GradingCompany,
  isKeyIssue: boolean = false,
  era: string = 'modern'
): boolean {
  const allocation = determineSignatureAllocation(comicId, company, isKeyIssue, era);
  return allocation.hasSignature;
}

export interface VariantGenerationResult {
  variants: string[];
  signatureInfo: Map<string, SignatureAllocation>;
}

export function generateVariantsForComic(
  comicId: string | number,
  isKeyIssue: boolean = false,
  era: string = 'modern'
): VariantGenerationResult {
  const companies: GradingCompany[] = ['CGC', 'CBCS', 'PGX'];
  const baseLabels = ['universal', 'modified', 'qualified'];
  
  const variants: string[] = ['RAW'];
  const signatureInfo = new Map<string, SignatureAllocation>();
  
  for (const company of companies) {
    for (const label of baseLabels) {
      variants.push(`${company}:${label}`);
    }
    
    const sigAllocation = determineSignatureAllocation(comicId, company, isKeyIssue, era);
    signatureInfo.set(company, sigAllocation);
    
    if (sigAllocation.hasSignature) {
      variants.push(`${company}:signature`);
    }
  }
  
  return { variants, signatureInfo };
}

export function getSignatureDistributionStats(sampleSize: number = 1000): {
  totalWithSignatures: number;
  percentageWithSignatures: number;
  byCompany: { [key: string]: number };
  bySignatureType: { [key: string]: number };
} {
  const companies: GradingCompany[] = ['CGC', 'CBCS', 'PGX'];
  let totalWithAnySignature = 0;
  const byCompany: { [key: string]: number } = { CGC: 0, CBCS: 0, PGX: 0 };
  const bySignatureType: { [key: string]: number } = { single: 0, dual: 0, triple: 0, sketch: 0 };
  
  for (let i = 0; i < sampleSize; i++) {
    const comicId = `sample-comic-${i}`;
    let hasAny = false;
    
    for (const company of companies) {
      const allocation = determineSignatureAllocation(comicId, company, false, 'modern');
      if (allocation.hasSignature) {
        hasAny = true;
        byCompany[company]++;
        bySignatureType[allocation.signatureType]++;
      }
    }
    
    if (hasAny) {
      totalWithAnySignature++;
    }
  }
  
  return {
    totalWithSignatures: totalWithAnySignature,
    percentageWithSignatures: (totalWithAnySignature / sampleSize) * 100,
    byCompany,
    bySignatureType
  };
}
