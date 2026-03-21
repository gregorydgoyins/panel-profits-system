export const ACTORS = {
  RETAIL: {
    baseVolume: 0.3,
    volatilityBias: 0.6,
    reactsTo: ["BREAKING"]
  },
  INSTITUTIONAL: {
    baseVolume: 0.8,
    volatilityBias: 0.3,
    reactsTo: ["ADVANCE", "BREAKING"]
  },
  WHALE: {
    baseVolume: 1.5,
    volatilityBias: 0.9,
    reactsTo: ["BREAKING"]
  },
  MARKET_MAKER: {
    baseVolume: 2.0,
    volatilityBias: 0.1,
    reactsTo: ["ALL"]
  }
};
