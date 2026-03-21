/**
 * CANON SCARCITY BRIDGE
 * 
 * Drop-in replacement for deriveScarcityTier() in pp_backend.mjs
 * Uses the Canon engine's census-based scarcity system instead of
 * the old scoring system.
 * 
 * Scarcity is determined by effective float at grade ≥9.0 Universal:
 *   Mythic: ≤5
 *   Legendary: 6-25
 *   Rare: 26-100
 *   Uncommon: 101-500
 *   Common: >500
 */

import {
  detectEra,
  classifyScarcityTier,
  estimateCensusAt9Plus,
  type Era,
  type ScarcityTier,
} from '../../shared/pricing/canonEngine.js';

interface ScarcityInput {
  era?: string;
  grade?: number;
  isKey?: boolean;
  keyScore?: number;
  publisher?: string;
  issueNumber?: string | number;
  variantType?: string;
  floatRatio?: number;
  buyPressure?: number;
  price?: number;
  basePrice?: number;
  assetType?: string;
  anchorWav?: number;
  wholeAssetValue?: number;
}

export function deriveScarcityTierCanon(options: ScarcityInput = {}): ScarcityTier {
  const era = normalizeEra(options.era || 'modern');
  const { count } = estimateCensusAt9Plus(era);

  let adjustedCount = count;

  if (options.isKey || (options.keyScore && options.keyScore > 40)) {
    adjustedCount = Math.max(1, Math.round(adjustedCount * 0.3));
  }

  const issueNum = typeof options.issueNumber === 'string'
    ? parseInt(options.issueNumber) || 999
    : options.issueNumber || 999;
  if (issueNum === 1) {
    adjustedCount = Math.max(1, Math.round(adjustedCount * 0.5));
  } else if (issueNum <= 10) {
    adjustedCount = Math.max(1, Math.round(adjustedCount * 0.7));
  }

  return classifyScarcityTier(adjustedCount);
}

function normalizeEra(era: string): Era {
  const e = (era || 'modern').toLowerCase().replace(/[\s_-]/g, '');
  if (e.includes('golden')) return 'golden';
  if (e.includes('silver')) return 'silver';
  if (e.includes('bronze')) return 'bronze';
  if (e.includes('copper')) return 'copper';
  if (e.includes('post') || e.includes('postmodern')) return 'post_modern';
  return 'modern';
}
