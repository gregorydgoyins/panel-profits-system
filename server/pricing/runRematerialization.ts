import { materializeCanonicalPrices, getCanonicalPriceStats } from './canonicalPriceMaterializer.js';

async function run() {
  console.log('[CANON RE-MATERIALIZATION] Starting...');
  const start = Date.now();
  const result = await materializeCanonicalPrices();
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[CANON RE-MATERIALIZATION] Complete in ${elapsed}s`);
  console.log(JSON.stringify(result, null, 2));
  
  console.log('\n[CANON STATS] Fetching...');
  const stats = await getCanonicalPriceStats();
  console.log(JSON.stringify(stats, null, 2));
  
  process.exit(0);
}

run().catch(err => {
  console.error('[CANON RE-MATERIALIZATION] Fatal error:', err);
  process.exit(1);
});
