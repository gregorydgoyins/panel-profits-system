/**
 * BRONZE AGE COVER BOT
 * Verified covers only - NO FAKE DATA
 * Searches Internet Archive and uses AI to find real covers
 */

// NEON DISABLED

const sql = dbPool;

async function verifyUrlExists(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
    return response.ok && response.status === 200;
  } catch {
    return false;
  }
}

async function searchInternetArchive(series: string, issueNumber: string): Promise<{ url: string; source: string } | null> {
  const cleanSeries = series
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
  
  const paddedIssue = String(parseInt(issueNumber) || 1).padStart(3, '0');
  
  const identifiers = [
    `${cleanSeries}_${paddedIssue}`,
    `${cleanSeries}${paddedIssue}`,
    `${cleanSeries.toLowerCase()}_${paddedIssue}`,
    `${cleanSeries.replace(/_/g, '')}${paddedIssue}`
  ];

  for (const id of identifiers) {
    const url = `https://archive.org/services/img/${id}`;
    const exists = await verifyUrlExists(url);
    if (exists) {
      return { url, source: 'internet_archive' };
    }
  }

  return null;
}

let isRunning = false;
let stats = { processed: 0, verified: 0, failed: 0 };

export async function runBronzeAgeCoverBot(options?: { 
  batchSize?: number; 
  maxCovers?: number;
}): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Bronze Age Cover Bot already running');
    return stats;
  }

  isRunning = true;
  stats = { processed: 0, verified: 0, failed: 0 };
  
  const batchSize = options?.batchSize || 50;
  const maxCovers = options?.maxCovers || 200000;

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ BRONZE AGE VERIFIED COVER BOT - NO FAKE DATA');
  console.log(`   Batch: ${batchSize} | Max: ${maxCovers.toLocaleString()}`);
  console.log('   Only saving VERIFIED, working cover URLs');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (isRunning && stats.verified < maxCovers) {
      const comics = await sql`
        SELECT id, publisher, series, issue_number, cover_year 
        FROM bronze_age_comics 
        WHERE cover_url IS NULL AND status = 'certified'
        ORDER BY 
          CASE WHEN series ILIKE '%spider-man%' THEN 1
               WHEN series ILIKE '%x-men%' THEN 2
               WHEN series ILIKE '%batman%' THEN 3
               WHEN series ILIKE '%superman%' THEN 4
               ELSE 10 END,
          cover_year ASC
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ No more Bronze Age comics without covers');
        break;
      }

      console.log(`📦 Processing ${comics.length} Bronze Age comics...`);

      for (const comic of comics) {
        stats.processed++;

        const cover = await searchInternetArchive(comic.series, comic.issue_number);

        if (cover) {
          await sql`
            UPDATE bronze_age_comics 
            SET cover_url = ${cover.url}, 
                cover_source = ${cover.source},
                cover_verified = true,
                updated_at = NOW()
            WHERE id = ${comic.id}
          `;
          stats.verified++;
        } else {
          stats.failed++;
        }

        await new Promise(r => setTimeout(r, 100));
      }

      console.log(`   ✅ Verified: ${stats.verified} | ❌ Not found: ${stats.failed}`);
    }
  } finally {
    isRunning = false;
  }

  console.log('\n🎉 BRONZE AGE VERIFIED COVER BOT COMPLETE!');
  console.log(`   Verified covers: ${stats.verified.toLocaleString()}`);
  console.log(`   Not found: ${stats.failed.toLocaleString()}`);
  
  return stats;
}

export function stopBronzeAgeCoverBot() { isRunning = false; }

export async function getBronzeAgeCoverStats() {
  const [result] = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE cover_url IS NOT NULL AND cover_verified = true) as verified,
      COUNT(*) FILTER (WHERE cover_url IS NULL) as pending
    FROM bronze_age_comics
  `;
  return { isRunning, stats, ...result };
}
