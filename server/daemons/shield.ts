/**
 * SHIELD — NORMALIZATION DAEMON
 * 
 * Constitutional Role: Normalize, deduplicate, and detect conflicts.
 *   Shield does NOT approve or reject truth.
 * 
 * Shield:
 *   - Reads from raw_facts
 *   - Writes structured entries into chain_claims
 *   - Flags conflicts, duplicates, contradictions
 *   - Does not approve or reject
 * 
 * Shield lays out the battlefield. Shield does not choose winners.
 * This interface is FROZEN.
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

export interface ClaimInput {
  rawFactId: string;
  claimType: string;
  normalizedKey: string;
  normalizedPayload: Record<string, unknown>;
  confidence?: number;
}

export async function normalize(input: ClaimInput): Promise<string> {
  const conflicts = await detectConflicts(input.normalizedKey, input.normalizedPayload);

  const result = await pool.query(
    `INSERT INTO chain_claims (raw_fact_id, claim_type, normalized_key, normalized_payload, conflict_flags, confidence, status, processed_by)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending', 'shield')
     RETURNING id`,
    [
      input.rawFactId,
      input.claimType,
      input.normalizedKey,
      JSON.stringify(input.normalizedPayload),
      conflicts ? JSON.stringify(conflicts) : null,
      input.confidence ?? 1.0,
    ]
  );
  return result.rows[0].id;
}

async function detectConflicts(key: string, payload: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const existing = await pool.query(
    `SELECT cc.id, cc.normalized_payload
     FROM chain_claims cc
     WHERE cc.normalized_key = $1
     AND cc.status IN ('pending', 'approved')
     ORDER BY cc.processed_at DESC
     LIMIT 5`,
    [key]
  );

  if (existing.rows.length === 0) return null;

  const conflicts: Record<string, unknown>[] = [];
  for (const row of existing.rows) {
    const existingPayload = row.normalized_payload;
    const diffs = findPayloadDifferences(payload, existingPayload);
    if (diffs.length > 0) {
      conflicts.push({
        existingClaimId: row.id,
        differences: diffs,
      });
    }
  }

  return conflicts.length > 0 ? { conflicts } : null;
}

function findPayloadDifferences(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  const diffs: string[] = [];
  const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of allKeys) {
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) {
      diffs.push(key);
    }
  }
  return diffs;
}

export async function getPendingClaims(limit: number = 100): Promise<Array<{ id: string; claimType: string; normalizedKey: string; normalizedPayload: Record<string, unknown>; conflictFlags: Record<string, unknown> | null }>> {
  const result = await pool.query(
    `SELECT id, claim_type, normalized_key, normalized_payload, conflict_flags
     FROM chain_claims
     WHERE status = 'pending'
     ORDER BY processed_at ASC
     LIMIT $1`,
    [limit]
  );
  return result.rows.map(r => ({
    id: r.id,
    claimType: r.claim_type,
    normalizedKey: r.normalized_key,
    normalizedPayload: r.normalized_payload,
    conflictFlags: r.conflict_flags,
  }));
}
