export function priceAsset({ assetId, audit = false }) {
  return {
    assetId,
    audit,
    WAV_input: 8000,
    grade_multiplier: 1.0,
    signature_multiplier: 1.0,
    variant_cap_applied: false,
    final_WAV: 8000,
    TSP: 80.00,
    notes: "AUDIT SHIM — server pricing disabled"
  };
}
