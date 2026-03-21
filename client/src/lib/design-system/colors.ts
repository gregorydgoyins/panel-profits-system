/**
 * PANEL PROFITS DESIGN SYSTEM — CANONICAL COLOR PALETTES
 * 
 * TWO INDEPENDENT COLOR SYSTEMS (never competing):
 * 
 * ERA = Environmental Context (mineral/historical tones)
 *   - Saturation: 25-45% (NEVER neon, never glowing fills)
 *   - Lightness: 28-42%
 *   - Used for: rim lights on hover, era indicator squares, contextual framing
 *   - Feel: ink, metal, aged paper, stone, museum labels
 * 
 * SCARCITY = Specimen Identity (jewel/biological tones)
 *   - Saturation: 55-75% (deeper with rarity, not brighter)
 *   - Lightness: 18-35%
 *   - Used for: card body fills, badges, price emphasis, rarity signaling
 *   - Feel: feathers, gemstones, rare insects, museum drawers
 * 
 * INTERACTION RULES:
 *   - Default card state: SCARCITY fill only (no rim)
 *   - Hover state: ERA rim light activates (2px, soft glow, 180ms fade)
 *   - Era color NEVER replaces scarcity color as fill
 *   - Hover lift: translateY(-2px) max
 * 
 * MOTION RULES:
 *   - Fade-in settle: 180-240ms
 *   - Hover lift: translateY(-2px) max
 *   - NO blinking, NO looping animations
 *   - Price changes: crossfade, not flash
 * 
 * FORBIDDEN:
 *   - Neon fills (over 75% saturation)
 *   - Traffic-light logic (red/green dominance)
 *   - Shared hue families between era and scarcity
 *   - Generic slate + neon combinations
 *   - Bright yellows, lime greens, hot pinks
 */

// =============================================================================
// ERA COLOR PALETTE — Environmental Context (Mineral/Historical Tones)
// =============================================================================
// Saturation: 25-45%, Lightness: 28-42%
// HEX RANGES provided for each - use rangeStart→rangeEnd for variety
// Used for: hover rim lights, era indicator squares, subtle gradients only

export const ERA_COLORS = {
  platinum: {
    label: 'Platinum Age',
    range: 'Pre-1938',
    fullLabel: 'Platinum Age (Pre-1938)',
    // HEX RANGE: aged parchment / ivory-cream spectrum — museum archive tone
    rangeStart: '#8A7A6A',   // Dark aged paper
    rangeEnd: '#C4B8A8',     // Pale ivory-cream
    primary: '#A89880',      // Midpoint faded parchment
    bg: 'rgba(168, 152, 128, 0.30)',
    bgHover: 'rgba(196, 184, 168, 0.45)',
    border: '#BEB0A0',
    glow: '0 0 12px rgba(190, 176, 160, 0.40)',
    texture: 'Aged newsprint, museum-quality. Pre-superhero. Faded ivory.'
  },
  golden: {
    label: 'Golden Age',
    range: '1938-1945',
    fullLabel: 'Golden Age (1938-1945)',
    // HEX RANGE: warm metallic amber spectrum
    rangeStart: '#8A6A1F',   // Darker antique gold
    rangeEnd: '#C9A227',     // Brighter aged gold
    primary: '#A57E2F',      // Midpoint
    // Backgrounds (for era indicators, not card fills)
    bg: 'rgba(138, 106, 31, 0.40)',
    bgHover: 'rgba(165, 126, 47, 0.55)',
    // Rim light on hover
    border: '#C9A227',
    glow: '0 0 12px rgba(201, 162, 39, 0.50)',
    texture: 'Warm matte metallic. NEVER bright yellow.'
  },
  atomic: {
    label: 'Atomic Age',
    range: '1946-1955',
    fullLabel: 'Atomic Age (1946-1955)',
    // HEX RANGE: military olive / radioactive amber-green — Cold War, EC Comics paranoia
    rangeStart: '#5A6A2A',   // Dark olive drab
    rangeEnd: '#8B9B3A',     // Warm yellowish-olive
    primary: '#6E803A',      // Midpoint
    bg: 'rgba(90, 106, 42, 0.38)',
    bgHover: 'rgba(110, 128, 58, 0.52)',
    border: '#8A9B3A',
    glow: '0 0 12px rgba(138, 155, 58, 0.45)',
    texture: 'Military surplus. Nuclear-era unease. Olive and khaki. No bright greens.'
  },
  silver: {
    label: 'Silver Age',
    range: '1956-1970',
    fullLabel: 'Silver Age (1956-1970)',
    // HEX RANGE: cool pale steel spectrum
    rangeStart: '#6A7A8A',   // Darker gunmetal
    rangeEnd: '#8A9A9C',     // Lighter silver
    primary: '#7A8A90',      // Midpoint
    bg: 'rgba(106, 122, 138, 0.35)',
    bgHover: 'rgba(138, 154, 156, 0.50)',
    border: '#8A9A9C',
    glow: '0 0 12px rgba(138, 154, 156, 0.45)',
    texture: 'Blue-gray, analytical, clean, restrained'
  },
  bronze: {
    label: 'Bronze Age',
    range: '1970-1985',
    fullLabel: 'Bronze Age (1970-1985)',
    // HEX RANGE: burnt umber spectrum
    rangeStart: '#5A3F2A',   // Dark umber
    rangeEnd: '#8B6914',     // Warmer bronze
    primary: '#724A31',      // Midpoint
    bg: 'rgba(90, 63, 42, 0.45)',
    bgHover: 'rgba(114, 74, 49, 0.55)',
    border: '#8B6914',
    glow: '0 0 12px rgba(139, 105, 20, 0.45)',
    texture: 'Earthy, slightly weathered. No bright reds.'
  },
  copper: {
    label: 'Copper Age',
    range: '1985-1992',
    fullLabel: 'Copper Age (1985-1992)',
    // HEX RANGE: oxidized copper spectrum
    rangeStart: '#7A4528',   // Dark copper
    rangeEnd: '#9A6233',     // Oxidized copper
    primary: '#8A5430',      // Midpoint
    bg: 'rgba(122, 69, 40, 0.40)',
    bgHover: 'rgba(154, 98, 51, 0.55)',
    border: '#9A6233',
    glow: '0 0 12px rgba(154, 98, 51, 0.45)',
    texture: 'Higher warmth than Bronze. Orange bias, controlled.'
  },
  modern: {
    label: 'Modern Age',
    range: '1992-2011',
    fullLabel: 'Modern Age (1992-2011)',
    // HEX RANGE: desaturated teal spectrum
    rangeStart: '#2A4A5A',   // Dark steel teal
    rangeEnd: '#5A7A6A',     // Muted forest teal
    primary: '#3A5A60',      // Midpoint
    bg: 'rgba(42, 74, 90, 0.40)',
    bgHover: 'rgba(58, 90, 96, 0.55)',
    border: '#5A7A6A',
    glow: '0 0 12px rgba(90, 122, 106, 0.45)',
    texture: 'Digital but grounded. NEVER bright blue or cyan.'
  },
  independent: {
    label: 'Independent',
    range: 'Various',
    fullLabel: 'Independent Era',
    // HEX RANGE: olive/moss spectrum
    rangeStart: '#3A5A3A',   // Dark olive
    rangeEnd: '#7A4A6A',     // Purple-shifted moss
    primary: '#556E41',      // Midpoint moss green
    bg: 'rgba(58, 90, 58, 0.40)',
    bgHover: 'rgba(85, 110, 65, 0.55)',
    border: '#7A4A6A',
    glow: '0 0 12px rgba(122, 74, 106, 0.45)',
    texture: 'Organic, imperfect. NO neon green.'
  },
  postmodern: {
    label: 'Postmodern Age',
    range: '2000-present',
    fullLabel: 'Postmodern Age (2000-present)',
    // HEX RANGE: dusty violet spectrum
    rangeStart: '#4A3A5A',   // Dark plum
    rangeEnd: '#6A5A7A',     // Dusty violet
    primary: '#5A4A6A',      // Midpoint
    bg: 'rgba(74, 58, 90, 0.40)',
    bgHover: 'rgba(90, 74, 106, 0.55)',
    border: '#6A5A7A',
    glow: '0 0 12px rgba(106, 90, 122, 0.45)',
    texture: 'Soft, uncanny, slightly alien. Avoid pinks.'
  }
} as const;

// Lookup with normalized keys
export const ERA_LOOKUP: Record<string, typeof ERA_COLORS[keyof typeof ERA_COLORS]> = {
  'platinum': ERA_COLORS.platinum,
  'platinum age': ERA_COLORS.platinum,
  'platinum_age': ERA_COLORS.platinum,
  'golden': ERA_COLORS.golden,
  'golden age': ERA_COLORS.golden,
  'golden_age': ERA_COLORS.golden,
  'atomic': ERA_COLORS.atomic,
  'atomic age': ERA_COLORS.atomic,
  'atomic_age': ERA_COLORS.atomic,
  'silver': ERA_COLORS.silver,
  'silver age': ERA_COLORS.silver,
  'silver_age': ERA_COLORS.silver,
  'bronze': ERA_COLORS.bronze,
  'bronze age': ERA_COLORS.bronze,
  'bronze_age': ERA_COLORS.bronze,
  'copper': ERA_COLORS.copper,
  'copper age': ERA_COLORS.copper,
  'copper_age': ERA_COLORS.copper,
  'modern': ERA_COLORS.modern,
  'modern age': ERA_COLORS.modern,
  'modern_age': ERA_COLORS.modern,
  'independent': ERA_COLORS.independent,
  'postmodern': ERA_COLORS.postmodern,
  'postmodern age': ERA_COLORS.postmodern,
  'postmodern_age': ERA_COLORS.postmodern
};

// =============================================================================
// SCARCITY COLOR PALETTE — Specimen Identity (Jewel/Biological Tones)
// =============================================================================
// Saturation: 55-75% (INCREASES with rarity)
// Lightness: 18-35% (stays controlled, no glowing fills)
// HEX RANGES for variety within each tier
// These are CARD BODY FILLS, not rims
// Feel: feathers, gemstones, rare insects, museum drawers

export const SCARCITY_COLORS = {
  mythic: {
    label: 'Mythic',
    // HEX RANGE: deep amethyst/arcane purple
    rangeStart: '#2B0F3F',   // Darkest amethyst
    rangeEnd: '#5A2A8A',     // Richer purple
    primary: '#3A1755',      // Core mythic
    bg: 'rgba(43, 15, 63, 0.88)',
    bgHover: 'rgba(58, 23, 85, 0.94)',
    bgGradient: 'linear-gradient(145deg, #2B0F3F 0%, #4A1F6A 50%, #3A1755 100%)',
    border: '#5A2A8A',
    text: '#E8E0F0',
    feel: 'Singular and dangerous. Deep violet, never pink.'
  },
  legendary: {
    label: 'Legendary',
    // HEX RANGE: rich amber/burnt orange (NOT yellow)
    rangeStart: '#7A4A1A',   // Dark burnt orange
    rangeEnd: '#D18A2A',     // Warm amber
    primary: '#AD6C24',      // Core legendary
    bg: 'rgba(122, 74, 26, 0.88)',
    bgHover: 'rgba(173, 108, 36, 0.94)',
    bgGradient: 'linear-gradient(145deg, #7A4A1A 0%, #AD6C24 50%, #D18A2A 100%)',
    border: '#D18A2A',
    text: '#F0E8D8',
    feel: 'Warm, heavy, famous. NEVER bright gold or yellow.'
  },
  epic: {
    label: 'Epic',
    // HEX RANGE: crimson/magenta
    rangeStart: '#5A0F1F',   // Dark crimson
    rangeEnd: '#9A2A4F',     // Rich magenta
    primary: '#7A1C37',      // Core epic
    bg: 'rgba(90, 15, 31, 0.88)',
    bgHover: 'rgba(122, 28, 55, 0.94)',
    bgGradient: 'linear-gradient(145deg, #5A0F1F 0%, #7A1C37 50%, #9A2A4F 100%)',
    border: '#9A2A4F',
    text: '#F0E0E8',
    feel: 'Emotional, volatile. Deep crimson, avoid hot pink.'
  },
  rare: {
    label: 'Rare',
    // HEX RANGE: sapphire/deep cobalt
    rangeStart: '#0F2A5A',   // Dark sapphire
    rangeEnd: '#2A5A8A',     // Brighter cobalt
    primary: '#173C7A',      // Core rare
    bg: 'rgba(15, 42, 90, 0.88)',
    bgHover: 'rgba(23, 60, 122, 0.94)',
    bgGradient: 'linear-gradient(145deg, #0F2A5A 0%, #173C7A 50%, #2A5A8A 100%)',
    border: '#2A5A8A',
    text: '#E0E8F0',
    feel: 'Cool, valuable, controlled. Deep blue, never electric.'
  },
  uncommon: {
    label: 'Uncommon',
    // HEX RANGE: emerald/jade
    rangeStart: '#0F4A3A',   // Dark emerald
    rangeEnd: '#4A7A5A',     // Jade green
    primary: '#1C6C52',      // Core uncommon
    bg: 'rgba(15, 74, 58, 0.88)',
    bgHover: 'rgba(28, 108, 82, 0.94)',
    bgGradient: 'linear-gradient(145deg, #0F4A3A 0%, #1C6C52 50%, #4A7A5A 100%)',
    border: '#4A7A5A',
    text: '#E0F0E8',
    feel: 'Growth, opportunity. Forest green, no lime tones.'
  },
  common: {
    label: 'Common',
    // HEX RANGE: bone/slate
    rangeStart: '#3A3F45',   // Dark slate
    rangeEnd: '#5A6A7A',     // Blue-gray slate
    primary: '#4A5560',      // Core common
    bg: 'rgba(58, 63, 69, 0.82)',
    bgHover: 'rgba(74, 85, 96, 0.90)',
    bgGradient: 'linear-gradient(145deg, #3A3F45 0%, #4A5560 50%, #5A6A7A 100%)',
    border: '#5A6A7A',
    text: '#E6E8EB',
    feel: 'Neutral, honest, unobtrusive. Should never dominate.'
  }
} as const;

export type ScarcityTier = keyof typeof SCARCITY_COLORS;
export type EraTier = keyof typeof ERA_COLORS;

// =============================================================================
// MOTION CONFIGURATION — Micro-motion only
// =============================================================================
// NO blinking, NO flashing, NO looping animations
// Motion implies weight and liquidity

export const MOTION_CONFIG = {
  entry: {
    fadeIn: '200ms',           // 180-240ms range
    translateY: '6px',         // Settle from above
    easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    stagger: '40ms'            // Between items
  },
  hover: {
    translateY: '-2px',        // MAX 2px lift
    rimFadeIn: '150ms',        // Rim light activation
    easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
  },
  priceUpdate: {
    crossfade: '120ms',        // Price change crossfade (NOT flash)
    verticalShift: '2px'       // Subtle number shift
  },
  ticker: {
    baseSpeed: 0.55,           // Pixels per frame at 60fps
    pauseOnHover: true
  }
} as const;

// =============================================================================
// TYPOGRAPHY + SPACING BY RARITY
// =============================================================================
// Weight increases with rarity, size increases with rarity
// Tighter tracking for rare items (more precious feeling)

export const RARITY_TYPOGRAPHY = {
  // STANDARDIZED: Same text sizes across all tiers for consistency
  // Only font weight varies slightly by rarity
  mythic: { 
    nameWeight: 550, 
    nameSize: 1.0,
    priceSize: 1.1,
    tracking: 0,
    padding: '12px 14px',
    lineHeight: 1.2,
    borderWidth: '2px'
  },
  legendary: { 
    nameWeight: 550, 
    nameSize: 1.0, 
    priceSize: 1.1, 
    tracking: 0, 
    padding: '12px 14px', 
    lineHeight: 1.2,
    borderWidth: '2px'
  },
  epic: { 
    nameWeight: 500, 
    nameSize: 1.0, 
    priceSize: 1.1, 
    tracking: 0, 
    padding: '12px 14px', 
    lineHeight: 1.2,
    borderWidth: '2px'
  },
  rare: { 
    nameWeight: 500, 
    nameSize: 1.0, 
    priceSize: 1.1, 
    tracking: 0, 
    padding: '12px 14px', 
    lineHeight: 1.2,
    borderWidth: '2px'
  },
  uncommon: { 
    nameWeight: 450, 
    nameSize: 1.0, 
    priceSize: 1.1, 
    tracking: 0, 
    padding: '12px 14px', 
    lineHeight: 1.2,
    borderWidth: '2px'
  },
  common: { 
    nameWeight: 450, 
    nameSize: 1.0, 
    priceSize: 1.1, 
    tracking: 0, 
    padding: '12px 14px', 
    lineHeight: 1.2,
    borderWidth: '2px'
  }
} as const;

// =============================================================================
// ERA → SCARCITY CONTRAST RULES (Compatibility Matrix)
// =============================================================================
// Determines if a scarcity fill can display at full saturation (PRIMARY) 
// or needs to be muted (MUTED) when paired with specific era rim light
// This prevents hue clashes (warm-on-warm, cool-on-cool)

export const COMPATIBILITY_MATRIX: Record<string, Record<ScarcityTier, 'PRIMARY' | 'MUTED'>> = {
  golden: {
    mythic: 'PRIMARY',     // Warm rim + cool fill = good contrast
    legendary: 'MUTED',    // Warm rim + warm fill = clash, mute fill
    epic: 'PRIMARY',       // Warm rim + crimson = acceptable
    rare: 'PRIMARY',       // Warm rim + cool blue = excellent contrast
    uncommon: 'PRIMARY',   // Warm rim + green = good
    common: 'PRIMARY'      // Neutral always works
  },
  silver: {
    mythic: 'PRIMARY',     // Cool rim + purple = good
    legendary: 'PRIMARY',  // Cool rim + warm = excellent contrast
    epic: 'PRIMARY',       // Cool rim + crimson = good
    rare: 'MUTED',         // Cool rim + cool blue = clash, mute
    uncommon: 'PRIMARY',   // Cool rim + green = acceptable
    common: 'PRIMARY'
  },
  bronze: {
    mythic: 'PRIMARY',     // Earth rim + purple = good contrast
    legendary: 'MUTED',    // Earth rim + amber = similar, mute
    epic: 'PRIMARY',       // Earth rim + crimson = good
    rare: 'PRIMARY',       // Earth rim + blue = excellent
    uncommon: 'PRIMARY',   // Earth rim + green = nature tones work
    common: 'PRIMARY'
  },
  copper: {
    mythic: 'PRIMARY',     // Copper rim + purple = good
    legendary: 'MUTED',    // Copper rim + amber = similar, mute
    epic: 'MUTED',         // Copper rim + crimson = too warm, mute
    rare: 'PRIMARY',       // Copper rim + blue = excellent contrast
    uncommon: 'PRIMARY',   // Copper rim + green = earth+nature
    common: 'PRIMARY'
  },
  modern: {
    mythic: 'PRIMARY',     // Teal rim + purple = good
    legendary: 'PRIMARY',  // Teal rim + amber = excellent contrast
    epic: 'PRIMARY',       // Teal rim + crimson = good
    rare: 'MUTED',         // Teal rim + blue = similar, mute
    uncommon: 'MUTED',     // Teal rim + green = similar, mute
    common: 'PRIMARY'
  },
  independent: {
    mythic: 'PRIMARY',     // Olive/moss rim + purple = good
    legendary: 'PRIMARY',  // Olive rim + amber = earth tones
    epic: 'PRIMARY',       // Olive rim + crimson = good
    rare: 'PRIMARY',       // Olive rim + blue = good
    uncommon: 'MUTED',     // Olive rim + green = clash, mute
    common: 'PRIMARY'
  },
  postmodern: {
    mythic: 'MUTED',       // Violet rim + purple = similar, mute
    legendary: 'PRIMARY',  // Violet rim + amber = excellent
    epic: 'PRIMARY',       // Violet rim + crimson = acceptable
    rare: 'PRIMARY',       // Violet rim + blue = good
    uncommon: 'PRIMARY',   // Violet rim + green = good
    common: 'PRIMARY'
  }
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

export function getEraColors(era: string | null | undefined) {
  if (!era) return ERA_COLORS.modern;
  const normalized = era.toLowerCase().replace(/_/g, ' ').replace(/\s+age$/, '').trim();
  return ERA_LOOKUP[normalized] || ERA_LOOKUP[era.toLowerCase()] || ERA_COLORS.modern;
}

export function getScarcityColors(scarcity: string | null | undefined): typeof SCARCITY_COLORS[keyof typeof SCARCITY_COLORS] {
  if (!scarcity) return SCARCITY_COLORS.common;
  const normalized = scarcity.toLowerCase() as ScarcityTier;
  return SCARCITY_COLORS[normalized] || SCARCITY_COLORS.common;
}

export function getRarityTypography(scarcity: string | null | undefined) {
  if (!scarcity) return RARITY_TYPOGRAPHY.common;
  const normalized = scarcity.toLowerCase() as ScarcityTier;
  return RARITY_TYPOGRAPHY[normalized] || RARITY_TYPOGRAPHY.common;
}

export function getCompatibility(era: string, scarcity: ScarcityTier): 'PRIMARY' | 'MUTED' {
  const normalized = era.toLowerCase().replace(/_/g, '').replace(/\s+age$/, '');
  const matrix = COMPATIBILITY_MATRIX[normalized];
  if (!matrix) return 'PRIMARY';
  return matrix[scarcity] || 'PRIMARY';
}

// Returns adjusted background based on era+scarcity compatibility
// If MUTED, reduces opacity to prevent hue clash
export function getAdjustedScarcityBg(era: string, scarcity: ScarcityTier): string {
  const compatibility = getCompatibility(era, scarcity);
  const scarcityColor = SCARCITY_COLORS[scarcity];
  
  if (compatibility === 'MUTED') {
    // Reduce opacity by 15% for muted combinations
    return scarcityColor.bg.replace(/0\.\d+\)$/, '0.72)');
  }
  return scarcityColor.bg;
}

// Returns a random color from within the hex range for variety
export function getEraColorVariant(era: string, variant: 'light' | 'dark' | 'mid' = 'mid'): string {
  const eraColor = getEraColors(era);
  if (variant === 'light') return eraColor.rangeEnd;
  if (variant === 'dark') return eraColor.rangeStart;
  return eraColor.primary;
}

export function getScarcityColorVariant(scarcity: ScarcityTier, variant: 'light' | 'dark' | 'mid' = 'mid'): string {
  const scarcityColor = SCARCITY_COLORS[scarcity];
  if (variant === 'light') return scarcityColor.rangeEnd;
  if (variant === 'dark') return scarcityColor.rangeStart;
  return scarcityColor.primary;
}

// Build inline styles for a card with proper motion
export function getCardStyles(era: string, scarcity: ScarcityTier) {
  const eraColors = getEraColors(era);
  const scarcityColors = getScarcityColors(scarcity);
  const typography = getRarityTypography(scarcity);
  const adjustedBg = getAdjustedScarcityBg(era, scarcity);
  
  return {
    default: {
      backgroundColor: adjustedBg,
      border: `${typography.borderWidth} solid ${scarcityColors.border}40`,
      padding: typography.padding,
      transition: `all ${MOTION_CONFIG.hover.rimFadeIn} ${MOTION_CONFIG.hover.easing}`,
    },
    hover: {
      border: `2px solid ${eraColors.border}`,
      boxShadow: eraColors.glow,
      transform: `translateY(${MOTION_CONFIG.hover.translateY})`,
    },
    typography: {
      nameWeight: typography.nameWeight,
      nameSize: `${typography.nameSize}rem`,
      priceSize: `${typography.priceSize}rem`,
      tracking: `${typography.tracking}em`,
      lineHeight: typography.lineHeight,
    }
  };
}
