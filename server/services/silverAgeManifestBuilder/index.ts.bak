/**
 * SILVER AGE Manifest Builder - AI-powered catalog discovery (1956-1970)
 * 
 * Pipeline:
 * 1. Publisher Discovery - Find ALL publishers active 1956-1970
 * 2. Series Discovery - Find ALL series per publisher
 * 3. Issue Generation - Create issue entries for each series
 * 4. Verification - Run through verification/enrichment/QA pipeline
 */

import { discoverSilverAgePublishers, getSilverAgePublisherCount, getSilverAgePublishers } from './publisherDiscovery';
import { discoverAllSilverAgeSeries, getSilverAgeSeriesCount } from './seriesDiscovery';
import { generateAllSilverAgeIssues, getSilverAgeIssueCount } from './issueDiscovery';
import { runBatchVerification } from '../silverAgeBots/verificationBot';
import { runBatchEnrichment } from '../silverAgeBots/metadataBot';
import { runBatchCertification } from '../silverAgeBots/qaBot';

export interface ManifestStatus {
  era: string;
  publishers: number;
  series: number;
  issues: number;
  certified: number;
  percentComplete: number;
}

export async function runSilverAgeManifestDiscovery(): Promise<ManifestStatus> {
  console.log('🚀 SILVER AGE MANIFEST DISCOVERY: Starting full pipeline...');
  console.log('   Era: 1956-1970 (Silver Age of Comics)');
  
  // Phase 1: Publisher Discovery
  console.log('\n📚 PHASE 1: Publisher Discovery');
  const pubResult = await discoverSilverAgePublishers();
  console.log(`   Total Publishers: ${pubResult.total}`);
  
  // Phase 2: Series Discovery  
  console.log('\n📖 PHASE 2: Series Discovery');
  const seriesResult = await discoverAllSilverAgeSeries();
  console.log(`   Total Series: ${seriesResult.total}`);
  
  // Phase 3: Issue Generation
  console.log('\n📰 PHASE 3: Issue Generation');
  const issueResult = await generateAllSilverAgeIssues();
  console.log(`   Total Issues: ${issueResult.total}`);
  
  // Phase 4: Verification Pipeline
  console.log('\n✅ PHASE 4: Verification Pipeline');
  await runBatchVerification();
  await runBatchEnrichment();
  const qaResult = await runBatchCertification();
  console.log(`   Certified: ${qaResult.certified}`);
  
  const status = await getSilverAgeManifestStatus();
  
  console.log('\n🎉 SILVER AGE MANIFEST DISCOVERY COMPLETE!');
  console.log(`   Publishers: ${status.publishers}`);
  console.log(`   Series: ${status.series}`);
  console.log(`   Issues: ${status.issues}`);
  console.log(`   Certified: ${status.certified} (${status.percentComplete}%)`);
  
  return status;
}

export async function getSilverAgeManifestStatus(): Promise<ManifestStatus> {
  const publishers = await getSilverAgePublisherCount();
  const series = await getSilverAgeSeriesCount();
  const issues = await getSilverAgeIssueCount();
  
  const [certResult] = await (await import('pg')).dbPool`
    SELECT COUNT(*) as count FROM silver_age_comics WHERE status = 'certified'
  `;
  const certified = parseInt(certResult.count) || 0;
  
  return {
    era: 'Silver Age (1956-1970)',
    publishers,
    series,
    issues,
    certified,
    percentComplete: issues > 0 ? Math.round((certified / issues) * 100) : 0
  };
}

export {
  discoverSilverAgePublishers,
  getSilverAgePublisherCount,
  getSilverAgePublishers,
  discoverAllSilverAgeSeries,
  getSilverAgeSeriesCount,
  generateAllSilverAgeIssues,
  getSilverAgeIssueCount
};
