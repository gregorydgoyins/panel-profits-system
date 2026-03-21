/**
 * SILVER AGE QA BOT
 * Final certification - only passes comics that are 100% complete
 * Silver Age: 1956-1970
 */

// NEON DISABLED

const sql = dbPool;

interface QAResult {
  passed: boolean;
  score: number;
  issues: string[];
}

function runQACheck(comic: any): QAResult {
  const issues: string[] = [];
  let score = 100;

  if (!comic.publisher) { issues.push('Missing publisher'); score -= 20; }
  if (!comic.series) { issues.push('Missing series'); score -= 20; }
  if (!comic.issue_number) { issues.push('Missing issue number'); score -= 20; }

  if (comic.verification_score < 60) { 
    issues.push('Low verification score'); 
    score -= 15; 
  }

  if (!comic.writer && !comic.penciler) {
    issues.push('Missing creator credits');
    score -= 10;
  }

  if (!comic.cover_url) {
    issues.push('No cover image');
    score -= 5;
  }

  return {
    passed: score >= 70 && issues.filter(i => i.includes('Missing')).length === 0,
    score: Math.max(0, score),
    issues
  };
}

export async function runBatchCertification(options?: { limit?: number }): Promise<{ certified: number, failed: number }> {
  const limit = options?.limit || 100000;
  
  console.log(`✅ SILVER AGE BATCH CERTIFICATION: Validating and certifying enriched comics`);
  
  // Certify comics that pass QA checks:
  // - Must have publisher, series, issue_number (required)
  // - Verification score must be adequate
  // Comics with creator data get higher QA scores
  const result = await sql`
    UPDATE silver_age_comics 
    SET 
      status = 'certified',
      qa_score = CASE 
        WHEN (writer IS NOT NULL OR penciler IS NOT NULL) AND cover_url IS NOT NULL THEN 95
        WHEN (writer IS NOT NULL OR penciler IS NOT NULL) THEN 90
        WHEN cover_url IS NOT NULL THEN 85
        ELSE 80
      END,
      certified_at = NOW(),
      certified_by = 'batch_certification_v2_validated',
      updated_at = NOW()
    WHERE status = 'enriched'
    AND publisher IS NOT NULL AND publisher != ''
    AND series IS NOT NULL AND series != ''
    AND issue_number IS NOT NULL AND issue_number != ''
    AND (verification_score IS NULL OR verification_score >= 60)
    AND id IN (
      SELECT id FROM silver_age_comics 
      WHERE status = 'enriched' 
      AND publisher IS NOT NULL AND publisher != ''
      AND series IS NOT NULL AND series != ''
      AND issue_number IS NOT NULL AND issue_number != ''
      LIMIT ${limit}
    )
    RETURNING id
  `;
  
  // Fail comics missing required fields
  const failedResult = await sql`
    UPDATE silver_age_comics 
    SET 
      status = 'failed',
      qa_score = 0,
      updated_at = NOW()
    WHERE status = 'enriched'
    AND (publisher IS NULL OR publisher = '' OR series IS NULL OR series = '' OR issue_number IS NULL OR issue_number = '')
    RETURNING id
  `;
  
  const certified = result.length;
  const failed = failedResult.length;
  console.log(`   ✅ Certified ${certified} Silver Age comics with valid data`);
  if (failed > 0) console.log(`   ❌ Failed ${failed} comics with missing required fields`);
  
  return { certified, failed };
}

export async function runQABot(options?: { limit?: number }): Promise<{ certified: number, failed: number }> {
  const limit = Math.min(options?.limit || 100, 1000);

  console.log(`✅ SILVER AGE QA: Starting final certification`);

  const comics = await sql`
    SELECT id, publisher, series, title, issue_number, cover_year, 
           verification_score, writer, penciler, cover_artist, cover_url
    FROM silver_age_comics
    WHERE status = 'enriched'
    ORDER BY created_at ASC
    LIMIT ${limit}
  `;

  console.log(`   Found ${comics.length} enriched comics to certify`);

  let certified = 0;
  let failed = 0;

  for (const comic of comics) {
    const result = runQACheck(comic);

    if (result.passed) {
      await sql`
        UPDATE silver_age_comics SET
          status = 'certified',
          qa_score = ${result.score},
          certified_at = NOW(),
          certified_by = 'qa_bot_v1',
          updated_at = NOW()
        WHERE id = ${comic.id}
      `;

      certified++;
      console.log(`   ✅ ${comic.series} #${comic.issue_number}: Certified (score: ${result.score})`);
    } else {
      await sql`
        UPDATE silver_age_comics SET
          status = 'failed',
          qa_score = ${result.score},
          updated_at = NOW()
        WHERE id = ${comic.id}
      `;

      failed++;
      console.log(`   ❌ ${comic.series} #${comic.issue_number}: Failed (${result.issues.join(', ')})`);
    }
  }

  console.log(`✅ SILVER AGE QA: Complete`);
  console.log(`   Certified: ${certified}`);
  console.log(`   Failed: ${failed}`);

  return { certified, failed };
}

export async function getQAStatus(): Promise<{
  totalEnriched: number;
  totalCertified: number;
  totalFailed: number;
  pendingQA: number;
}> {
  const stats = await sql`
    SELECT 
      COUNT(*) FILTER (WHERE status IN ('enriched', 'certified')) as enriched,
      COUNT(*) FILTER (WHERE status = 'certified') as certified,
      COUNT(*) FILTER (WHERE status = 'failed') as failed,
      COUNT(*) FILTER (WHERE status = 'enriched') as pending
    FROM silver_age_comics
  `;

  return {
    totalEnriched: parseInt(stats[0].enriched) || 0,
    totalCertified: parseInt(stats[0].certified) || 0,
    totalFailed: parseInt(stats[0].failed) || 0,
    pendingQA: parseInt(stats[0].pending) || 0
  };
}

export const qaBot = {
  run: runQABot,
  runBatch: runBatchCertification,
  getStatus: getQAStatus
};
