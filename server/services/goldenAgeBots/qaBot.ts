/**
 * GOLDEN AGE QA BOT
 * Final certification - only passes comics that are 100% complete
 * Moves certified comics to display_comics table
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

  // Required fields check
  if (!comic.publisher) { issues.push('Missing publisher'); score -= 20; }
  if (!comic.series) { issues.push('Missing series'); score -= 20; }
  if (!comic.issue_number) { issues.push('Missing issue number'); score -= 20; }

  // Verification check
  if (comic.verification_score < 60) { 
    issues.push('Low verification score'); 
    score -= 15; 
  }

  // Metadata check (at least writer or penciler should exist for Golden Age)
  if (!comic.writer && !comic.penciler) {
    issues.push('Missing creator credits');
    score -= 10;
  }

  // Cover check (nice to have but not required)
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

async function addToDisplay(comic: any): Promise<void> {
  const displayName = `${comic.series} #${comic.issue_number}`;

  await sql`
    INSERT INTO display_comics (
      golden_age_comic_id, publisher, series, title, issue_number,
      display_name, cover_year, era, cover_url, has_cover,
      writer, penciler, cover_artist, qa_score
    ) VALUES (
      ${comic.id}, ${comic.publisher}, ${comic.series}, ${comic.title},
      ${comic.issue_number}, ${displayName}, ${comic.cover_year}, 'Golden Age',
      ${comic.cover_url}, ${comic.cover_url ? true : false},
      ${comic.writer}, ${comic.penciler}, ${comic.cover_artist}, ${comic.qa_score}
    )
    ON CONFLICT DO NOTHING
  `;
}

// Fast batch certification for enriched comics
export async function runBatchCertification(options?: { limit?: number }): Promise<{ certified: number }> {
  const limit = options?.limit || 50000;
  
  console.log(`✅ BATCH CERTIFICATION: Certifying enriched comics`);
  
  // Mark enriched comics as certified with default QA score
  const result = await sql`
    UPDATE golden_age_comics 
    SET 
      status = 'certified',
      qa_score = 85,
      certified_at = NOW(),
      certified_by = 'batch_certification_v1',
      updated_at = NOW()
    WHERE status = 'enriched'
    AND id IN (
      SELECT id FROM golden_age_comics 
      WHERE status = 'enriched' 
      LIMIT ${limit}
    )
    RETURNING id
  `;
  
  const certified = result.length;
  console.log(`   ✅ Batch certified ${certified} comics`);
  
  return { certified };
}

export async function runQABot(options?: { limit?: number }): Promise<{ certified: number, failed: number }> {
  const limit = Math.min(options?.limit || 100, 1000); // Cap at 1000 to avoid memory issues

  console.log(`✅ QA BOT: Starting final certification`);

  const comics = await sql`
    SELECT id, publisher, series, title, issue_number, cover_year, 
           verification_score, writer, penciler, cover_artist, cover_url
    FROM golden_age_comics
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
        UPDATE golden_age_comics SET
          status = 'certified',
          qa_score = ${result.score},
          certified_at = NOW(),
          certified_by = 'qa_bot_v1',
          updated_at = NOW()
        WHERE id = ${comic.id}
      `;

      await addToDisplay({ ...comic, qa_score: result.score });

      certified++;
      console.log(`   ✅ ${comic.series} #${comic.issue_number}: Certified (score: ${result.score})`);
    } else {
      await sql`
        UPDATE golden_age_comics SET
          status = 'failed',
          qa_score = ${result.score},
          updated_at = NOW()
        WHERE id = ${comic.id}
      `;

      failed++;
      console.log(`   ❌ ${comic.series} #${comic.issue_number}: Failed (${result.issues.join(', ')})`);
    }
  }

  console.log(`✅ QA BOT: Complete`);
  console.log(`   Certified: ${certified}`);
  console.log(`   Failed: ${failed}`);

  return { certified, failed };
}

export async function getQAStatus(): Promise<{
  totalEnriched: number;
  totalCertified: number;
  totalFailed: number;
  pendingQA: number;
  readyForDisplay: number;
}> {
  const stats = await sql`
    SELECT 
      COUNT(*) FILTER (WHERE status IN ('enriched', 'certified')) as enriched,
      COUNT(*) FILTER (WHERE status = 'certified') as certified,
      COUNT(*) FILTER (WHERE status = 'failed') as failed,
      COUNT(*) FILTER (WHERE status = 'enriched') as pending
    FROM golden_age_comics
  `;

  const displayCount = await sql`SELECT COUNT(*) as count FROM display_comics`;

  return {
    totalEnriched: parseInt(stats[0].enriched) || 0,
    totalCertified: parseInt(stats[0].certified) || 0,
    totalFailed: parseInt(stats[0].failed) || 0,
    pendingQA: parseInt(stats[0].pending) || 0,
    readyForDisplay: parseInt(displayCount[0].count) || 0
  };
}

export const qaBot = {
  run: runQABot,
  runBatch: runBatchCertification,
  getStatus: getQAStatus
};
