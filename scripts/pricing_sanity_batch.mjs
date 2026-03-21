import { priceAsset } from "./smart-real-pricing.audit.js";

const assets = process.argv.slice(2);

if (assets.length === 0) {
  console.error("Usage: node pricing_sanity_batch.mjs <ASSET_ID> [ASSET_ID...]");
  process.exit(1);
}

console.log("asset_id,WAV_input,final_WAV,TSP,grade_mult,sig_mult,variant_cap");

for (const assetId of assets) {
  const r = priceAsset({ assetId, audit: true });
  console.log([
    assetId,
    r.WAV_input,
    r.final_WAV,
    r.TSP.toFixed(2),
    r.grade_multiplier,
    r.signature_multiplier,
    r.variant_cap_applied
  ].join(","));
}
