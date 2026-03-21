/**
 * SILVER AGE BOT SWARM - Main Controller
 * Silver Age: 1956-1970
 * 
 * Status endpoint returns:
 * - Total publishers
 * - Total verified books
 * - Percentage completion
 */

// NEON DISABLED
import { ingestionBot } from './ingestionBot.js';
import { verificationBot } from './verificationBot.js';
import { metadataBot } from './metadataBot.js';
import { qaBot } from './qaBot.js';
import { coverAgent } from './coverAgent.js';

const sql = dbPool;

export interface SilverAgeStatus {
  totalPublishers: number;
  totalVerifiedBooks: number;
  percentComplete: number;
  breakdown: {
    ingested: number;
    verified: number;
    enriched: number;
    certified: number;
    failed: number;
  };
  withCovers: number;
}

export async function getSilverAgeStatus(): Promise<SilverAgeStatus> {
  const stats = await sql`
    SELECT 
      COUNT(DISTINCT publisher) as total_publishers,
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'ingested') as ingested,
      COUNT(*) FILTER (WHERE status = 'verified') as verified,
      COUNT(*) FILTER (WHERE status = 'enriched') as enriched,
      COUNT(*) FILTER (WHERE status = 'certified') as certified,
      COUNT(*) FILTER (WHERE status = 'failed') as failed,
      COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers
    FROM silver_age_comics
  `;

  const total = parseInt(stats[0].total) || 0;
  const certified = parseInt(stats[0].certified) || 0;

  return {
    totalPublishers: parseInt(stats[0].total_publishers) || 0,
    totalVerifiedBooks: certified,
    percentComplete: total > 0 ? Math.round((certified / total) * 100) : 0,
    breakdown: {
      ingested: parseInt(stats[0].ingested) || 0,
      verified: parseInt(stats[0].verified) || 0,
      enriched: parseInt(stats[0].enriched) || 0,
      certified: certified,
      failed: parseInt(stats[0].failed) || 0
    },
    withCovers: parseInt(stats[0].with_covers) || 0
  };
}

export async function runFullPipeline(options?: {
  publishers?: string[];
  batchSize?: number;
}): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🚀 SILVER AGE PIPELINE: Starting full ingestion cycle');
  console.log('═══════════════════════════════════════════════════════════');

  console.log('\n📥 STEP 1: INGESTION');
  await ingestionBot.run(options);

  console.log('\n🔍 STEP 2: BATCH VERIFICATION');
  await verificationBot.runBatch({ limit: 100000 });

  console.log('\n📝 STEP 3: BATCH ENRICHMENT');
  await metadataBot.runBatch({ limit: 100000 });

  console.log('\n✅ STEP 4: BATCH CERTIFICATION');
  await qaBot.runBatch({ limit: 100000 });

  const status = await getSilverAgeStatus();
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('📊 FINAL STATUS:');
  console.log(`   Total Publishers: ${status.totalPublishers}`);
  console.log(`   Total Certified: ${status.totalVerifiedBooks}`);
  console.log(`   Percent Complete: ${status.percentComplete}%`);
  console.log('═══════════════════════════════════════════════════════════');
}

export { ingestionBot, verificationBot, metadataBot, qaBot, coverAgent };

export const silverAgeBots = {
  ingestion: ingestionBot,
  verification: verificationBot,
  metadata: metadataBot,
  qa: qaBot,
  covers: coverAgent,
  getStatus: getSilverAgeStatus,
  runFullPipeline
};
