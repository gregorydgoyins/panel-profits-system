/**
 * COPPER AGE COVER BOT
 * Verified cover acquisition - NO fake data, only real working URLs
 */

// NEON DISABLED

const sql = dbPool;

let isRunning = false;
let stats = { verified: 0, failed: 0 };

async function verifyUrlExists(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
    return response.ok && response.status === 200;
  } catch {
    return false;
  }
}

async function searchInternetArchive(series: string, issueNumber: string): Promise<string | null> {
  const cleanSeries = series
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, '')
    .toLowerCase()
    .slice(0, 25);
  
  const paddedIssue = String(parseInt(issueNumber) || 1).padStart(3, '0');
  
  const patterns = [
    `${cleanSeries}${paddedIssue}`,
    `${cleanSeries}_${paddedIssue}`,
    `${cleanSeries}v1${paddedIssue}`,
  ];

  for (const pattern of patterns) {
    const url = `https://archive.org/services/img/${pattern}`;
    if (await verifyUrlExists(url)) {
      return url;
    }
  }
  return null;
}

export async function runCopperAgeCoverBot(options?: {
  batchSize?: number;
  maxCovers?: number;
}): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Copper Age cover bot already running');
    return stats;
  }

  isRunning = true;
  const batchSize = options?.batchSize || 50;
  const maxCovers = options?.maxCovers || 500000;
  stats = { verified: 0, failed: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ COPPER AGE VERIFIED COVER BOT STARTED');
  console.log(`   Batch: ${batchSize} | Max: ${maxCovers.toLocaleString()}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (stats.verified + stats.failed < maxCovers && isRunning) {
      const comics = await sql`
        SELECT id, publisher, series, issue_number
        FROM copper_age_comics 
        WHERE cover_url IS NULL AND status IN ('certified', 'enriched')
        ORDER BY RANDOM()
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ All Copper Age comics searched for covers!');
        break;
      }

      for (const comic of comics) {
        if (!isRunning) break;

        const coverUrl = await searchInternetArchive(comic.series, comic.issue_number);
        
        if (coverUrl) {
          await sql`
            UPDATE copper_age_comics
            SET cover_url = ${coverUrl}, cover_source = 'internet_archive', cover_verified = true
            WHERE id = ${comic.id}
          `;
          stats.verified++;
        } else {
          stats.failed++;
        }

        await new Promise(r => setTimeout(r, 50));
      }

      if ((stats.verified + stats.failed) % 500 === 0) {
        console.log(`   🖼️ Verified: ${stats.verified.toLocaleString()} | Failed: ${stats.failed.toLocaleString()}`);
      }
    }

    console.log(`\n✅ Copper Age cover bot complete: ${stats.verified.toLocaleString()} covers verified`);
  } catch (error) {
    console.error('❌ Copper Age cover bot error:', error);
  }

  isRunning = false;
  return stats;
}

export function stopCopperAgeCoverBot(): void {
  isRunning = false;
}

export function getCopperAgeCoverStats() {
  return { isRunning, ...stats };
}
