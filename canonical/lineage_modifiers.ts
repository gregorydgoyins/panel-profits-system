// ── PANEL PROFITS — LINEAGE MODIFIER TABLE ────────────────────────────────
// Auto-derived by server/scripts/deriveLineageModifiers.cjs
// Derivation: log10(median_price+1), mean-centered per productionAge, clamped [0.85, 1.25]
// Eligible productionAges: silver, independent, postmodern, modern
// Ineligible ages (copper, bronze, platinum, golden, atomic): all modifiers = 1.0
// Feature flag (default OFF — sandbox only): ENABLE_LINEAGE_GRAVITY
// ─────────────────────────────────────────────────────────────────────────────

import type { OriginEra, ProductionAge } from './era_definitions.js';

// ── Feature flag ──────────────────────────────────────────────────────────────
export const ENABLE_LINEAGE_GRAVITY: boolean = false;

// ── Eligible productionAge buckets ────────────────────────────────────────────
export const LINEAGE_ELIGIBLE_AGES: ReadonlySet<ProductionAge> = new Set([
  'silver', 'independent', 'postmodern', 'modern',
] as ProductionAge[]);

// ── Clamp policy ──────────────────────────────────────────────────────────────
// Global clamp: [0.85, 1.25] applied uniformly during derivation.
// Per-productionAge behaviour documented below.
//
// silver:      clamp [0.85, 1.25] — INTENTIONALLY COMPRESSED
//   golden-origin (raw 0.8456) and silver-origin (raw 0.7313) both floor at 0.85.
//   Atomic-origin (raw 1.423) clips at 1.25.
//   Silver is the canonical anchor regime. Compression here is deliberate —
//   it protects hierarchy stability in the oldest well-traded cohort.
//   Resolution loss is accepted. Do NOT widen the floor for silver.
//
// modern:      clamp [0.85, 1.25] — NO COMPRESSION (all 5 eras within bounds)
// independent: clamp [0.85, 1.25] — NO COMPRESSION (all 6 eras within bounds)
// postmodern:  clamp [0.85, 1.25] — NO COMPRESSION (all 7 eras within bounds)
//   Modern/independent/postmodern are fully expressive. The clamp has no effect
//   on their coefficients — all derived values already fall within [0.85, 1.25].
// ── Modifier table ────────────────────────────────────────────────────────────
// lineage_modifiers[productionAge][originEra]
// Applies multiplicatively to price amplitude and spread curvature only.
// No effect on: liquidity depth baseline, volume modeling, scarcity math.
export const LINEAGE_MODIFIERS: Record<ProductionAge, Record<OriginEra, number>> = {
  platinum: {
    platinum: 1.0000,
    golden: 1.0000,
    atomic: 1.0000,
    silver: 1.0000,
    bronze: 1.0000,
    copper: 1.0000,
    modern: 1.0000,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  golden: {
    platinum: 1.0000,
    golden: 1.0000,
    atomic: 1.0000,
    silver: 1.0000,
    bronze: 1.0000,
    copper: 1.0000,
    modern: 1.0000,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  atomic: {
    platinum: 1.0000,
    golden: 1.0000,
    atomic: 1.0000,
    silver: 1.0000,
    bronze: 1.0000,
    copper: 1.0000,
    modern: 1.0000,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  silver: {
    platinum: 1.0000,
    golden: 0.8500,
    atomic: 1.2500,
    silver: 0.8500,
    bronze: 1.0000,
    copper: 1.0000,
    modern: 1.0000,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  bronze: {
    platinum: 1.0000,
    golden: 1.0000,
    atomic: 1.0000,
    silver: 1.0000,
    bronze: 1.0000,
    copper: 1.0000,
    modern: 1.0000,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  copper: {
    platinum: 1.0000,
    golden: 1.0000,
    atomic: 1.0000,
    silver: 1.0000,
    bronze: 1.0000,
    copper: 1.0000,
    modern: 1.0000,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  modern: {
    platinum: 1.0000,
    golden: 1.0067,
    atomic: 1.0000,
    silver: 0.9107,
    bronze: 1.0227,
    copper: 1.0117,
    modern: 1.0482,
    independent: 1.0000,
    postmodern: 1.0000,
  },
  independent: {
    platinum: 1.0000,
    golden: 0.9292,
    atomic: 1.0000,
    silver: 0.9234,
    bronze: 1.0795,
    copper: 0.9731,
    modern: 1.1564,
    independent: 0.9385,
    postmodern: 1.0000,
  },
  postmodern: {
    platinum: 1.0000,
    golden: 0.9227,
    atomic: 1.0000,
    silver: 0.9802,
    bronze: 1.0904,
    copper: 0.9816,
    modern: 1.0552,
    independent: 0.9397,
    postmodern: 1.0302,
  },
};

// ── Lookup function ───────────────────────────────────────────────────────────
// Returns 1.0 if:
//   - feature flag is off
//   - productionAge is ineligible
//   - originEra is unknown
export function getLineageModifier(
  productionAge: ProductionAge | string,
  originEra: OriginEra | string | null | undefined,
): number {
  if (!ENABLE_LINEAGE_GRAVITY) return 1.0;
  if (!LINEAGE_ELIGIBLE_AGES.has(productionAge as ProductionAge)) return 1.0;
  if (!originEra) return 1.0;
  return LINEAGE_MODIFIERS[productionAge as ProductionAge]?.[originEra as OriginEra] ?? 1.0;
}
