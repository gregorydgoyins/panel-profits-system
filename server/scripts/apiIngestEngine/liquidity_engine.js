'use strict';

const GRADE_WEIGHTS = {
  ungraded:     1.00,
  cgc_90_equiv: 1.25,
  cgc_94_equiv: 1.35,
  cgc_98_equiv: 1.50,
};

const ERA_MULTIPLIERS = {
  Platinum:    1.60,
  Golden:      1.45,
  Atomic:      1.35,
  Silver:      1.25,
  Bronze:      1.15,
  Copper:      1.05,
  Modern:      1.00,
  Independent: 0.95,
  'Post-Modern': 0.90,
};

const SOVEREIGN_PRIORITY = ['cgc_98_equiv', 'cgc_94_equiv', 'cgc_90_equiv', 'ungraded'];

function scoreInstrument(instrument) {
  const normalized   = instrument.ladder.normalized;
  const liquidityBase = instrument.market.liquidityBase;
  const eraName      = instrument.identity.era ? instrument.identity.era.name : 'Modern';
  const eraMultiplier = ERA_MULTIPLIERS[eraName] || 1.00;

  const scores = {};

  for (const [bucket, weight] of Object.entries(GRADE_WEIGHTS)) {
    const price = normalized[bucket];
    if (price && price > 0) {
      scores[bucket] = liquidityBase * weight * eraMultiplier;
    }
  }

  let anchorGrade = null;
  let anchorScore = 0;
  for (const [bucket, score] of Object.entries(scores)) {
    if (score > anchorScore) {
      anchorScore = score;
      anchorGrade = bucket;
    }
  }

  let sovereignGrade = null;
  let sovereignPrice = 0;
  for (const bucket of SOVEREIGN_PRIORITY) {
    if (normalized[bucket] && normalized[bucket] > 0) {
      sovereignGrade = bucket;
      sovereignPrice = normalized[bucket];
      break;
    }
  }

  instrument.anchor = anchorGrade
    ? { grade: anchorGrade, score: Math.round(anchorScore * 10000) / 10000 }
    : null;

  instrument.sovereign = sovereignGrade
    ? { grade: sovereignGrade, price: sovereignPrice }
    : null;

  return instrument;
}

module.exports = { scoreInstrument, GRADE_WEIGHTS, ERA_MULTIPLIERS };
