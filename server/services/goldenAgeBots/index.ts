/**
 * GOLDEN AGE BOT SWARM - Main Controller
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

export interface GoldenAgeStatus {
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
  readyForDisplay: number;
}

export async function getGoldenAgeStatus(): Promise<GoldenAgeStatus> {
  const stats = await sql`
    SELECT 
      COUNT(DISTINCT publisher) as total_publishers,
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'ingested') as ingested,
      COUNT(*) FILTER (WHERE status = 'verified') as verified,
      COUNT(*) FILTER (WHERE status = 'enriched') as enriched,
      COUNT(*) FILTER (WHERE status = 'certified') as certified,
      COUNT(*) FILTER (WHERE status = 'failed') as failed
    FROM golden_age_comics
  `;

  const displayCount = await sql`SELECT COUNT(*) as count FROM display_comics`;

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
    readyForDisplay: parseInt(displayCount[0].count) || 0
  };
}

export async function runFullPipeline(options?: {
  publishers?: string[];
  startYear?: number;
  endYear?: number;
  batchSize?: number;
}): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🚀 GOLDEN AGE PIPELINE: Starting full ingestion cycle');
  console.log('═══════════════════════════════════════════════════════════');

  // Step 1: Ingestion
  console.log('\n📥 STEP 1: INGESTION');
  await ingestionBot.run(options);

  // Step 2: Verification
  console.log('\n🔍 STEP 2: VERIFICATION');
  await verificationBot.run({ limit: 1000 });

  // Step 3: Metadata Enrichment
  console.log('\n📝 STEP 3: METADATA ENRICHMENT');
  await metadataBot.run({ limit: 1000 });

  // Step 4: QA Certification
  console.log('\n✅ STEP 4: QA CERTIFICATION');
  await qaBot.run({ limit: 1000 });

  // Final Status
  const status = await getGoldenAgeStatus();
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('📊 FINAL STATUS:');
  console.log(`   Total Publishers: ${status.totalPublishers}`);
  console.log(`   Total Verified Books: ${status.totalVerifiedBooks}`);
  console.log(`   Percent Complete: ${status.percentComplete}%`);
  console.log(`   Ready for Display: ${status.readyForDisplay}`);
  console.log('═══════════════════════════════════════════════════════════');
}

export { ingestionBot, verificationBot, metadataBot, qaBot, coverAgent };

export const goldenAgeBots = {
  ingestion: ingestionBot,
  verification: verificationBot,
  metadata: metadataBot,
  qa: qaBot,
  covers: coverAgent,
  getStatus: getGoldenAgeStatus,
  runFullPipeline
};
