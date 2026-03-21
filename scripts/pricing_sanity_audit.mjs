import { priceAsset } from "./smart-real-pricing.audit.js";

const assetId = process.argv[2];
if (!assetId) {
  console.error("Usage: node pricing_sanity_audit.mjs <ASSET_ID>");
  process.exit(1);
}

console.log("=== PRICING SANITY AUDIT ===");
console.log("Asset:", assetId);
console.log("");

const result = priceAsset({
  assetId,
  audit: true
});

console.log(JSON.stringify(result, null, 2));
console.log("=== END AUDIT ===");
