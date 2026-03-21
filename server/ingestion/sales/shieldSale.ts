import type { SaleRecordCandidate, SaleShieldVerdict } from '../../../shared/types/ingestion';
import { getDb } from '../hammer';
import { ppArtifacts } from '../../../shared/ingestion-schema';
import { eq } from 'drizzle-orm';

const VALID_GRADES = new Set([
  '10.0', '9.9', '9.8', '9.6', '9.4', '9.2', '9.0',
  '8.5', '8.0', '7.5', '7.0', '6.5', '6.0', '5.5',
  '5.0', '4.5', '4.0', '3.5', '3.0', '2.5', '2.0',
  '1.8', '1.5', '1.0', '0.5',
  'RAW', 'CGC AUTH',
]);

function reject(candidate: SaleRecordCandidate, reason: string): SaleShieldVerdict {
  console.log(`[SHIELD-SALE:REJECT] ${candidate.sourceUrl} — ${reason}`);
  return { accepted: false, reason, candidate };
}

function accept(candidate: SaleRecordCandidate): SaleShieldVerdict {
  console.log(`[SHIELD-SALE:ACCEPT] variant=${candidate.variantId} grade=${candidate.grade} price=$${(candidate.priceCents / 100).toFixed(2)}`);
  return { accepted: true, reason: 'passed', candidate };
}

export async function shieldSale(candidate: SaleRecordCandidate): Promise<SaleShieldVerdict> {
  if (candidate.priceCents <= 0) {
    return reject(candidate, `Invalid price: ${candidate.priceCents} cents`);
  }

  if (!VALID_GRADES.has(candidate.grade)) {
    return reject(candidate, `Unrecognized grade: "${candidate.grade}"`);
  }

  const now = new Date();
  if (candidate.soldAt > now) {
    return reject(candidate, `soldAt is in the future: ${candidate.soldAt.toISOString()}`);
  }

  const db = getDb();
  const rows = await db
    .select({ id: ppArtifacts.id })
    .from(ppArtifacts)
    .where(eq(ppArtifacts.id, candidate.variantId))
    .limit(1);

  if (rows.length === 0) {
    return reject(candidate, `Variant not found: ${candidate.variantId}`);
  }

  return accept(candidate);
}
