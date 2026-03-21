
const SHARES_PER_COPY = 100;

const ERA_MULTIPLIERS: Record<string, { scarcity: number; collectibility: number }> = {
  'GOLDEN': { scarcity: 8.5, collectibility: 5.0 },
  'SILVER': { scarcity: 4.2, collectibility: 3.5 },
  'BRONZE': { scarcity: 2.1, collectibility: 2.0 },
  'COPPER': { scarcity: 1.5, collectibility: 1.3 },
  'MODERN': { scarcity: 1.0, collectibility: 1.0 },
  'POST_MODERN': { scarcity: 0.9, collectibility: 0.95 },
};

const KEY_TIER_MULTIPLIERS: Record<string, number> = {
  'MEGA_GRAIL': 100.0,
  'MAJOR_KEY': 15.0,
  'MINOR_KEY': 4.0,
  'SPEC': 2.0,
  'STANDARD': 1.0,
};

const GRADE_CURVE: Record<number, number> = {
  10.0: 20.0, 9.9: 12.0, 9.8: 6.0, 9.6: 3.5, 9.4: 2.4, 9.2: 1.9, 9.0: 1.5,
  8.5: 1.25, 8.0: 1.0, 7.5: 0.80, 7.0: 0.65, 6.5: 0.52, 6.0: 0.42,
  5.5: 0.34, 5.0: 0.27, 4.5: 0.21, 4.0: 0.16, 3.5: 0.12, 3.0: 0.09,
  2.5: 0.07, 2.0: 0.05, 1.5: 0.035, 1.0: 0.02, 0.5: 0.01,
};

const PUBLISHER_MULTIPLIERS: Record<string, number> = {
  'MARVEL': 1.15,
  'DC': 1.10,
  'IMAGE': 0.95,
  'DARK HORSE': 0.85,
  'IDW': 0.80,
  'VALIANT': 0.85,
  'BOOM': 0.75,
  'DYNAMITE': 0.70,
};

const SCARCITY_MULTIPLIERS: Record<string, number> = {
  'ULTRA_RARE': 8.0,
  'VERY_RARE': 4.0,
  'RARE': 2.0,
  'UNCOMMON': 1.3,
  'COMMON': 1.0,
};

const DEMAND_MULTIPLIERS: Record<string, number> = {
  'VERY_HIGH': 2.5,
  'HIGH': 1.8,
  'MEDIUM': 1.2,
  'LOW': 0.9,
  'VERY_LOW': 0.6,
};

function getGradeMultiplier(grade: number | null): number {
  if (!grade) return 0.7;
  const roundedGrade = Math.round(grade * 2) / 2;
  return GRADE_CURVE[roundedGrade] || 1.0;
}

function getEraMultiplier(era: string | null): number {
  if (!era) return 1.0;
  const eraData = ERA_MULTIPLIERS[era.toUpperCase()];
  if (!eraData) return 1.0;
  return eraData.scarcity * 0.4 + eraData.collectibility * 0.6;
}

function getKeyMultiplier(keyType: string | null): number {
  if (!keyType) return 1.0;
  return KEY_TIER_MULTIPLIERS[keyType.toUpperCase()] || 1.0;
}

function getPublisherMultiplier(publisher: string | null): number {
  if (!publisher) return 0.8;
  const p = publisher.toUpperCase();
  for (const [key, mult] of Object.entries(PUBLISHER_MULTIPLIERS)) {
    if (p.includes(key)) return mult;
  }
  return 0.75;
}

function getScarcityMultiplier(scarcityTier: string | null): number {
  if (!scarcityTier) return 1.0;
  return SCARCITY_MULTIPLIERS[scarcityTier.toUpperCase()] || 1.0;
}

function getDemandMultiplier(demandTier: string | null): number {
  if (!demandTier) return 1.0;
  return DEMAND_MULTIPLIERS[demandTier.toUpperCase()] || 1.0;
}

export interface ComicPricingInput {
  id: string;
  current_price: number | null;
  grade_value: number | null;
  era: string | null;
  key_type: string | null;
  publisher: string | null;
  scarcity_tier: string | null;
  demand_tier: string | null;
  is_key: boolean | null;
}

export interface ComicPricingOutput {
  id: string;
  fairMarketValue: number;
  sharePrice: number;
  totalMultiplier: number;
  breakdown: {
    gradeMultiplier: number;
    eraMultiplier: number;
    keyMultiplier: number;
    publisherMultiplier: number;
    scarcityMultiplier: number;
    demandMultiplier: number;
  };
}

export function calculateComicPrice(comic: ComicPricingInput): ComicPricingOutput {
  const basePrice = comic.current_price || 2.99;
  
  const gradeMultiplier = getGradeMultiplier(comic.grade_value);
  const eraMultiplier = getEraMultiplier(comic.era);
  const keyMultiplier = comic.is_key ? getKeyMultiplier(comic.key_type) : 1.0;
  const publisherMultiplier = getPublisherMultiplier(comic.publisher);
  const scarcityMultiplier = getScarcityMultiplier(comic.scarcity_tier);
  const demandMultiplier = getDemandMultiplier(comic.demand_tier);

  const totalMultiplier = 
    gradeMultiplier * 
    eraMultiplier * 
    keyMultiplier * 
    publisherMultiplier *
    scarcityMultiplier * 
    demandMultiplier;

  const normalizedMultiplier = 1 + Math.log1p(totalMultiplier - 1) * 0.5;
  
  let fairMarketValue = basePrice * normalizedMultiplier;
  fairMarketValue = Math.max(fairMarketValue, 1.00);
  fairMarketValue = Math.round(fairMarketValue * 100) / 100;

  const sharePrice = Math.round((fairMarketValue / SHARES_PER_COPY) * 100) / 100;

  return {
    id: comic.id,
    fairMarketValue,
    sharePrice,
    totalMultiplier: Math.round(totalMultiplier * 100) / 100,
    breakdown: {
      gradeMultiplier: Math.round(gradeMultiplier * 100) / 100,
      eraMultiplier: Math.round(eraMultiplier * 100) / 100,
      keyMultiplier: Math.round(keyMultiplier * 100) / 100,
      publisherMultiplier: Math.round(publisherMultiplier * 100) / 100,
      scarcityMultiplier: Math.round(scarcityMultiplier * 100) / 100,
      demandMultiplier: Math.round(demandMultiplier * 100) / 100,
    },
  };
}

export async function recalculatePricesForBatch(limit: number = 1000, offset: number = 0): Promise<{
  processed: number;
  updated: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let updated = 0;

    .from('comic_issues')
    .select('id, current_price, grade_value, era, key_type, publisher, scarcity_tier, demand_tier, is_key')
    .range(offset, offset + limit - 1);

  if (error) {
    throw new Error(`Failed to fetch comics: ${error.message}`);
  }

  if (!comics || comics.length === 0) {
    return { processed: 0, updated: 0, errors: [] };
  }

  for (const comic of comics) {
    try {
      const pricing = calculateComicPrice(comic as ComicPricingInput);
      
        .from('comic_issues')
        .update({
          share_price: pricing.sharePrice,
          pricing_metadata: {
            fairMarketValue: pricing.fairMarketValue,
            totalMultiplier: pricing.totalMultiplier,
            breakdown: pricing.breakdown,
            calculatedAt: new Date().toISOString(),
          },
        })
        .eq('id', comic.id);

      if (updateError) {
        errors.push(`Failed to update ${comic.id}: ${updateError.message}`);
      } else {
        updated++;
      }
    } catch (err: any) {
      errors.push(`Error processing ${comic.id}: ${err.message}`);
    }
  }

  return { processed: comics.length, updated, errors };
}

export async function recalculateAllPrices(batchSize: number = 500): Promise<{
  totalProcessed: number;
  totalUpdated: number;
  allErrors: string[];
}> {
  let totalProcessed = 0;
  let totalUpdated = 0;
  const allErrors: string[] = [];
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const result = await recalculatePricesForBatch(batchSize, offset);
    totalProcessed += result.processed;
    totalUpdated += result.updated;
    allErrors.push(...result.errors);
    
    if (result.processed < batchSize) {
      hasMore = false;
    } else {
      offset += batchSize;
    }

    if (offset % 10000 === 0) {
      console.log(`Pricing progress: ${totalProcessed} processed, ${totalUpdated} updated`);
    }
  }

  return { totalProcessed, totalUpdated, allErrors };
}

export async function getComicWithCalculatedPrice(comicId: string): Promise<ComicPricingOutput | null> {
    .from('comic_issues')
    .select('id, current_price, grade_value, era, key_type, publisher, scarcity_tier, demand_tier, is_key')
    .eq('id', comicId)
    .single();

  if (error || !comic) {
    return null;
  }

  return calculateComicPrice(comic as ComicPricingInput);
}

export async function calculateSharePriceFromFMV(fairMarketValue: number): Promise<number> {
  return Math.round((fairMarketValue / SHARES_PER_COPY) * 100) / 100;
}

export async function calculateFMVFromSharePrice(sharePrice: number): Promise<number> {
  return Math.round(sharePrice * SHARES_PER_COPY * 100) / 100;
}
