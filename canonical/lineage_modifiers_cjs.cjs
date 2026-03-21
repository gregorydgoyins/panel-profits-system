'use strict';
// ── PANEL PROFITS — LINEAGE MODIFIER TABLE (CJS mirror) ───────────────────────
// Auto-derived by server/scripts/deriveLineageModifiers.cjs
// Mirror of canonical/lineage_modifiers.ts for CommonJS callers.
// ─────────────────────────────────────────────────────────────────────────────

const ENABLE_LINEAGE_GRAVITY = false;

const LINEAGE_ELIGIBLE_AGES = new Set(['silver', 'independent', 'postmodern', 'modern']);

// ── Clamp policy ──────────────────────────────────────────────────────────────
// Global clamp: [0.85, 1.25] applied uniformly during derivation.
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
const LINEAGE_MODIFIERS = {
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

function getLineageModifier(productionAge, originEra) {
  if (!ENABLE_LINEAGE_GRAVITY) return 1.0;
  if (!LINEAGE_ELIGIBLE_AGES.has(productionAge)) return 1.0;
  if (!originEra) return 1.0;
  return (LINEAGE_MODIFIERS[productionAge] && LINEAGE_MODIFIERS[productionAge][originEra]) || 1.0;
}

module.exports = { ENABLE_LINEAGE_GRAVITY, LINEAGE_ELIGIBLE_AGES, LINEAGE_MODIFIERS, getLineageModifier };
