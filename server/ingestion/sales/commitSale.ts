import type { SaleRecordCandidate, SaleCommit } from '../../../shared/types/ingestion';
import { getDb, recordRejection } from '../hammer';
import { pfSaleRecords } from '../../../shared/ingestion-schema';
import { eq, and } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

export async function commitSale(
  candidate: SaleRecordCandidate,
  dryRun = false,
): Promise<SaleCommit> {
  const db = getDb();

  if (candidate.certNumber) {
    const existing = await db
      .select({ id: pfSaleRecords.id })
      .from(pfSaleRecords)
      .where(eq(pfSaleRecords.certNumber, candidate.certNumber))
      .limit(1);

    if (existing.length > 0) {
      throw new Error(`DUPLICATE_CERT: cert_number ${candidate.certNumber} already recorded (id=${existing[0].id})`);
    }
  } else {
    const existing = await db
      .select({ id: pfSaleRecords.id })
      .from(pfSaleRecords)
      .where(
        and(
          eq(pfSaleRecords.variantId, candidate.variantId),
          eq(pfSaleRecords.priceCents, candidate.priceCents),
          sql`DATE(${pfSaleRecords.soldAt}) = DATE(${candidate.soldAt.toISOString()})`,
        )
      )
      .limit(1);

    if (existing.length > 0) {
      throw new Error(`DUPLICATE_SALE: (variant_id, sold_at, price_cents) already recorded (id=${existing[0].id})`);
    }
  }

  if (dryRun) {
    const dryId = `dry-run-${Date.now()}`;
    console.log(`[COMMIT-SALE:DRY] Would insert sale — variant=${candidate.variantId} grade=${candidate.grade} price=$${(candidate.priceCents / 100).toFixed(2)} sold=${candidate.soldAt.toISOString().slice(0, 10)}`);
    return {
      saleId: dryId,
      variantId: candidate.variantId,
      grade: candidate.grade,
      priceCents: candidate.priceCents,
    };
  }

  try {
    const [row] = await db
      .insert(pfSaleRecords)
      .values({
        variantId: candidate.variantId,
        grade: candidate.grade,
        certNumber: candidate.certNumber ?? null,
        priceCents: candidate.priceCents,
        soldAt: candidate.soldAt,
        venue: candidate.venue,
        sourceUrl: candidate.sourceUrl,
        imageUrl: candidate.imageUrl ?? null,
        imageWidth: candidate.imageWidth ?? null,
        imageHeight: candidate.imageHeight ?? null,
        confidenceScore: candidate.confidenceScore ?? 100,
        scrapedAt: new Date(),
      })
      .returning({ id: pfSaleRecords.id });

    console.log(`[COMMIT-SALE:LIVE] Inserted sale id=${row.id} variant=${candidate.variantId} grade=${candidate.grade}`);

    return {
      saleId: row.id,
      variantId: candidate.variantId,
      grade: candidate.grade,
      priceCents: candidate.priceCents,
    };
  } catch (err: any) {
    await recordRejection(
      'sale_record',
      candidate.sourceUrl,
      'COMMIT_FAILED',
      err.message,
    );
    throw err;
  }
}
