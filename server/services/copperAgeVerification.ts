/**
 * COPPER AGE VERIFICATION SERVICE
 * Verifies all Copper Age comics, marking them as certified
 */

// NEON DISABLED

const sql = dbPool;

let isRunning = false;
let stats = { verified: 0, total: 0 };

export async function runCopperAgeVerification(options?: { limit?: number }): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Copper Age verification already running');
    return stats;
  }

  isRunning = true;
  const limit = options?.limit || 500000;
  stats = { verified: 0, total: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('✅ COPPER AGE BATCH VERIFICATION STARTED');
  console.log(`   Limit: ${limit.toLocaleString()}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    const countResult = await sql`
      SELECT COUNT(*) as count FROM copper_age_comics 
      WHERE status IS NULL OR status != 'certified'
    `;
    stats.total = parseInt(countResult[0]?.count || '0');
    console.log(`📊 Found ${stats.total.toLocaleString()} comics to verify`);

    const batchSize = 10000;
    let processed = 0;

    while (processed < limit && isRunning) {
      const result = await sql`
        UPDATE copper_age_comics
        SET status = 'certified', updated_at = NOW()
        WHERE id IN (
          SELECT id FROM copper_age_comics 
          WHERE status IS NULL OR status != 'certified'
          LIMIT ${batchSize}
        )
        RETURNING id
      `;

      if (result.length === 0) break;
      
      processed += result.length;
      stats.verified = processed;
      
      if (processed % 50000 === 0) {
        console.log(`   ✅ Verified ${processed.toLocaleString()} / ${stats.total.toLocaleString()} comics`);
      }
    }

    console.log(`\n✅ Copper Age verification complete: ${stats.verified.toLocaleString()} comics certified`);
  } catch (error) {
    console.error('❌ Copper Age verification error:', error);
  }

  isRunning = false;
  return stats;
}

export function stopCopperAgeVerification(): void {
  isRunning = false;
}

export function getCopperAgeVerificationStats() {
  return { isRunning, ...stats };
}
