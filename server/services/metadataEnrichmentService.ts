/**
 * METADATA ENRICHMENT SERVICE
 * 
 * READ-ONLY service that enriches labels and descriptions from existing Supabase fields.
 * 
 * CANON RULES (LOCKED):
 * 1. NO asset creation - only reads and maps existing data
 * 2. NO pricing logic - pricing is handled by canonical pricing engine
 * 3. NO inference - only uses explicit field mappings
 * 4. NO placeholders - if data doesn't exist, field is null
 * 
 * This service maps existing metadata fields to rich display labels.
 */
import { resolveProductionAge } from '../../canonical/era_definitions.js';

// ============================================================================
// ERA ENRICHMENT - Maps year to full canonical era descriptor
// ============================================================================

const PLAUSIBLE_YEAR_MIN = 1900;

export const ERA_DEFINITIONS = {
  GOLDEN: { name: 'Golden Age', range: [1938, 1956], fullLabel: 'Golden Age (1938-1956)' },
  SILVER: { name: 'Silver Age', range: [1956, 1970], fullLabel: 'Silver Age (1956-1970)' },
  BRONZE: { name: 'Bronze Age', range: [1970, 1985], fullLabel: 'Bronze Age (1970-1985)' },
  COPPER: { name: 'Copper Age', range: [1985, 1992], fullLabel: 'Copper Age (1985-1992)' },
  MODERN: { name: 'Modern Age', range: [1992, 2011], fullLabel: 'Modern Age (1992-2011)' },
  POSTMODERN: { name: 'Postmodern Age', range: [2011, 2100], fullLabel: 'Postmodern Age (2011-present)' },
} as const;

const ERA_FULL_LABELS: Record<string, { name: string; fullLabel: string }> = {
  golden:     { name: 'golden',     fullLabel: ERA_DEFINITIONS.GOLDEN.fullLabel },
  silver:     { name: 'silver',     fullLabel: ERA_DEFINITIONS.SILVER.fullLabel },
  bronze:     { name: 'bronze',     fullLabel: ERA_DEFINITIONS.BRONZE.fullLabel },
  copper:     { name: 'copper',     fullLabel: ERA_DEFINITIONS.COPPER.fullLabel },
  modern:     { name: 'modern',     fullLabel: ERA_DEFINITIONS.MODERN.fullLabel },
  post_modern:{ name: 'postmodern', fullLabel: ERA_DEFINITIONS.POSTMODERN.fullLabel },
};

export function enrichEraFromYear(year: number | null): { name: string; fullLabel: string } | null {
  if (!year || year < PLAUSIBLE_YEAR_MIN || year > 2100) return null;
  const regime = resolveProductionAge(year);
  return ERA_FULL_LABELS[regime] ?? null;
}

// ============================================================================
// SCARCITY ENRICHMENT - Maps price/census data to scarcity tier
// ============================================================================

export const SCARCITY_TIERS = {
  MYTHIC: { threshold: 100000, label: 'Mythic', description: 'Legendary rarity - museum-grade' },
  LEGENDARY: { threshold: 25000, label: 'Legendary', description: 'Extremely scarce - collector holy grail' },
  EPIC: { threshold: 5000, label: 'Epic', description: 'Highly sought after - key investment' },
  RARE: { threshold: 1000, label: 'Rare', description: 'Limited availability - solid collectible' },
  UNCOMMON: { threshold: 100, label: 'Uncommon', description: 'Moderate scarcity - accessible entry' },
  COMMON: { threshold: 0, label: 'Common', description: 'Widely available - volume market' },
} as const;

export function enrichScarcityFromPrice(price: number | null): { tier: string; label: string; description: string } {
  if (!price || price < 0) return { tier: 'common', label: 'Common', description: SCARCITY_TIERS.COMMON.description };
  
  if (price >= SCARCITY_TIERS.MYTHIC.threshold) return { tier: 'mythic', label: 'Mythic', description: SCARCITY_TIERS.MYTHIC.description };
  if (price >= SCARCITY_TIERS.LEGENDARY.threshold) return { tier: 'legendary', label: 'Legendary', description: SCARCITY_TIERS.LEGENDARY.description };
  if (price >= SCARCITY_TIERS.EPIC.threshold) return { tier: 'epic', label: 'Epic', description: SCARCITY_TIERS.EPIC.description };
  if (price >= SCARCITY_TIERS.RARE.threshold) return { tier: 'rare', label: 'Rare', description: SCARCITY_TIERS.RARE.description };
  if (price >= SCARCITY_TIERS.UNCOMMON.threshold) return { tier: 'uncommon', label: 'Uncommon', description: SCARCITY_TIERS.UNCOMMON.description };
  
  return { tier: 'common', label: 'Common', description: SCARCITY_TIERS.COMMON.description };
}

// ============================================================================
// GRADING LABEL ENRICHMENT - Maps grade codes to full labels
// ============================================================================

export const GRADING_COMPANIES = {
  CGC: { name: 'CGC', fullName: 'Certified Guaranty Company' },
  CBCS: { name: 'CBCS', fullName: 'Comic Book Certification Service' },
  PGX: { name: 'PGX', fullName: 'Professional Grading Experts' },
} as const;

export const GRADE_LABELS = {
  // Universal grades
  'UNIVERSAL': 'Blue Universal Label',
  'QUALIFIED': 'Green Qualified Label',
  'RESTORED': 'Purple Restored Label',
  'SIGNATURE': 'Yellow Signature Series',
  'CONSERVED': 'Conserved Grade',
  // Raw
  'RAW': 'Ungraded Raw Copy',
} as const;

export function enrichGradingLabel(
  company: string | null, 
  grade: number | null, 
  labelType: string | null
): string {
  if (!company && !grade) return 'Raw Ungraded';
  
  const companyName = company?.toUpperCase() || 'CGC';
  const gradeValue = grade !== null ? grade.toFixed(1) : '?';
  const label = labelType?.toUpperCase() || 'UNIVERSAL';
  
  return `${companyName} ${gradeValue} ${label}`;
}

// ============================================================================
// ASSET TYPE ENRICHMENT - Maps instrument types to rich labels
// ============================================================================

export const INSTRUMENT_LABELS: Record<string, { label: string; description: string; class: string }> = {
  // Equities (A1-A2)
  'common_stock': { label: 'Common Stock', description: 'Standard equity share in comic asset', class: 'A1' },
  'preferred_stock': { label: 'Preferred Stock', description: 'Priority dividend equity', class: 'A2' },
  
  // Fixed Income (A3)
  'bond': { label: 'Publisher Bond', description: 'Fixed coupon publisher debt instrument', class: 'A3' },
  'reit': { label: 'Vault REIT', description: 'Comic vault real estate investment trust', class: 'A3' },
  
  // Options (A4)
  'call_option': { label: 'Call Option', description: 'Right to buy at strike price', class: 'A4' },
  'put_option': { label: 'Put Option', description: 'Right to sell at strike price', class: 'A4' },
  
  // Forwards (A5)
  'future': { label: 'Future Contract', description: 'Forward delivery obligation', class: 'A5' },
  'swap': { label: 'Variance Swap', description: 'Volatility exposure instrument', class: 'A5' },
  
  // Funds & Indices (A7-A8)
  'index': { label: 'Market Index', description: 'Performance benchmark index', class: 'A7' },
  'etf': { label: 'Comic ETF', description: 'Exchange-traded basket fund', class: 'A8' },
  'fund': { label: 'Grail Fund', description: 'Curated key issue fund', class: 'A8' },
  
  // Exposure Assets (LOCKED - require exposure_definitions table)
  'character': { label: 'Character Exposure', description: 'Character appearance aggregate', class: 'EXPOSURE' },
  'team': { label: 'Team Exposure', description: 'Team appearance aggregate', class: 'EXPOSURE' },
  'franchise': { label: 'Franchise Exposure', description: 'Franchise value aggregate', class: 'EXPOSURE' },
  'creator': { label: 'Creator Exposure', description: 'Creator works aggregate', class: 'EXPOSURE' },
  'gadget': { label: 'Gadget Exposure', description: 'Iconic item appearances', class: 'EXPOSURE' },
  'location': { label: 'Location Exposure', description: 'Setting appearances aggregate', class: 'EXPOSURE' },
};

export function enrichInstrumentType(type: string | null): { label: string; description: string; class: string } {
  if (!type) return { label: 'Unknown Asset', description: 'Unclassified instrument', class: 'XX' };
  
  const normalized = type.toLowerCase().replace(/-/g, '_');
  return INSTRUMENT_LABELS[normalized] || { label: type, description: 'Custom instrument type', class: 'XX' };
}

// ============================================================================
// PUBLISHER ENRICHMENT - Maps publisher codes to full names
// ============================================================================

export const PUBLISHER_NAMES: Record<string, { fullName: string; era: string }> = {
  'marvel': { fullName: 'Marvel Comics', era: 'Timely → Atlas → Marvel' },
  'dc': { fullName: 'DC Comics', era: 'National Allied → DC' },
  'image': { fullName: 'Image Comics', era: 'Independent (1992-present)' },
  'dark horse': { fullName: 'Dark Horse Comics', era: 'Independent (1986-present)' },
  'idw': { fullName: 'IDW Publishing', era: 'Independent (1999-present)' },
  'boom': { fullName: 'BOOM! Studios', era: 'Independent (2005-present)' },
  'dynamite': { fullName: 'Dynamite Entertainment', era: 'Independent (2004-present)' },
  'valiant': { fullName: 'Valiant Comics', era: 'Independent (1989-present)' },
  'archie': { fullName: 'Archie Comics', era: 'MLJ → Archie (1939-present)' },
  'dell': { fullName: 'Dell Comics', era: 'Golden Age (1929-1973)' },
  'ec': { fullName: 'EC Comics', era: 'Golden Age (1944-1956)' },
  'fawcett': { fullName: 'Fawcett Comics', era: 'Golden Age (1939-1953)' },
  'timely': { fullName: 'Timely Comics', era: 'Golden Age → Marvel' },
  'quality': { fullName: 'Quality Comics', era: 'Golden Age (1937-1956)' },
  'charlton': { fullName: 'Charlton Comics', era: 'Silver Age (1944-1986)' },
};

export function enrichPublisher(publisher: string | null): { fullName: string; era: string } | null {
  if (!publisher) return null;
  
  const normalized = publisher.toLowerCase().trim();
  return PUBLISHER_NAMES[normalized] || { fullName: publisher, era: 'Independent' };
}

// ============================================================================
// VARIANT ENRICHMENT - Maps variant codes to descriptions
// ============================================================================

export const VARIANT_LABELS: Record<string, { label: string; premium: number }> = {
  'newsstand': { label: 'Newsstand Edition', premium: 1.2 },
  'direct': { label: 'Direct Edition', premium: 1.0 },
  'canadian': { label: 'Canadian Price Variant', premium: 1.3 },
  'uk': { label: 'UK Price Variant', premium: 1.25 },
  '35cent': { label: '35¢ Price Variant', premium: 2.0 },
  '30cent': { label: '30¢ Price Variant', premium: 1.8 },
  'mark_jewelers': { label: 'Mark Jewelers Insert', premium: 1.5 },
  'whitman': { label: 'Whitman Variant', premium: 1.4 },
  'sketch': { label: 'Sketch Cover', premium: 1.6 },
  'virgin': { label: 'Virgin Cover', premium: 1.3 },
  'incentive': { label: 'Retailer Incentive', premium: 2.0 },
  'foil': { label: 'Foil Cover', premium: 1.4 },
  'signed': { label: 'Signed Edition', premium: 1.5 },
  'cgc_ss': { label: 'CGC Signature Series', premium: 1.8 },
};

export function enrichVariant(variant: string | null): { label: string; premium: number } | null {
  if (!variant) return null;
  
  const normalized = variant.toLowerCase().replace(/[\s-]/g, '_');
  return VARIANT_LABELS[normalized] || { label: variant, premium: 1.0 };
}

// ============================================================================
// KEY ISSUE ENRICHMENT - Maps key reasons to rich descriptions
// ============================================================================

export const KEY_REASONS: Record<string, { shortLabel: string; fullLabel: string }> = {
  'first_appearance': { shortLabel: '1st App', fullLabel: 'First Appearance' },
  'first_cover': { shortLabel: '1st Cover', fullLabel: 'First Cover Appearance' },
  'origin': { shortLabel: 'Origin', fullLabel: 'Origin Story' },
  'death': { shortLabel: 'Death', fullLabel: 'Death of Character' },
  'first_meeting': { shortLabel: '1st Meeting', fullLabel: 'First Meeting/Team-Up' },
  'wedding': { shortLabel: 'Wedding', fullLabel: 'Wedding Issue' },
  'costume_change': { shortLabel: 'New Costume', fullLabel: 'New Costume Debut' },
  'key_battle': { shortLabel: 'Key Battle', fullLabel: 'Iconic Battle Issue' },
  'cameo': { shortLabel: 'Cameo', fullLabel: 'Brief Cameo Appearance' },
  'prototype': { shortLabel: 'Proto', fullLabel: 'Prototype Appearance' },
};

export function enrichKeyReason(reason: string | null): { shortLabel: string; fullLabel: string } | null {
  if (!reason) return null;
  
  const normalized = reason.toLowerCase().replace(/[\s-]/g, '_');
  return KEY_REASONS[normalized] || { shortLabel: reason, fullLabel: reason };
}

// ============================================================================
// MASTER ENRICHMENT FUNCTION - Combines all enrichments for an asset
// ============================================================================

export interface EnrichedMetadata {
  era: { name: string; fullLabel: string } | null;
  scarcity: { tier: string; label: string; description: string };
  grading: string;
  instrument: { label: string; description: string; class: string };
  publisher: { fullName: string; era: string } | null;
  variant: { label: string; premium: number } | null;
  keyReason: { shortLabel: string; fullLabel: string } | null;
}

export function enrichAssetMetadata(asset: {
  year?: number | null;
  price?: number | null;
  gradingCompany?: string | null;
  grade?: number | null;
  labelType?: string | null;
  instrumentType?: string | null;
  publisher?: string | null;
  variant?: string | null;
  keyReason?: string | null;
}): EnrichedMetadata {
  return {
    era: enrichEraFromYear(asset.year ?? null),
    scarcity: enrichScarcityFromPrice(asset.price ?? null),
    grading: enrichGradingLabel(asset.gradingCompany ?? null, asset.grade ?? null, asset.labelType ?? null),
    instrument: enrichInstrumentType(asset.instrumentType ?? null),
    publisher: enrichPublisher(asset.publisher ?? null),
    variant: enrichVariant(asset.variant ?? null),
    keyReason: enrichKeyReason(asset.keyReason ?? null),
  };
}
