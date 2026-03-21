/**
 * HAMMER — AUTHORITY DAEMON
 * 
 * Constitutional Role: The ONLY authority. Decides what becomes canonical truth.
 * 
 * Hammer:
 *   - Reads from chain_claims
 *   - Writes ONLY to chain_facts
 *   - Is the ONLY writer of canonical identity
 *   - Is the ONLY thing pricing trusts
 * 
 * Hammer logic can be simple initially (first-claim-wins, whitelist, manual).
 * What is NOT fine is bypassing Hammer.
 * 
 * Nothing downstream of Hammer may mutate chain_facts.
 * This interface is FROZEN.
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

export interface ApprovalDecision {
  claimId: string;
  approved: boolean;
  reason?: string;
}

export async function decide(decision: ApprovalDecision): Promise<string | null> {
  if (!decision.approved) {
    await pool.query(
      `UPDATE chain_claims SET status = 'rejected' WHERE id = $1`,
      [decision.claimId]
    );
    return null;
  }

  const claim = await pool.query(
    `SELECT claim_type, normalized_key, normalized_payload
     FROM chain_claims WHERE id = $1 AND status = 'pending'`,
    [decision.claimId]
  );

  if (claim.rows.length === 0) return null;

  const { claim_type, normalized_key, normalized_payload } = claim.rows[0];

  const existing = await pool.query(
    `SELECT id FROM chain_facts WHERE canonical_key = $1 AND is_current = true`,
    [normalized_key]
  );

  let supersedesId: string | null = null;
  if (existing.rows.length > 0) {
    supersedesId = existing.rows[0].id;
    await pool.query(
      `UPDATE chain_facts SET is_current = false WHERE id = $1`,
      [supersedesId]
    );
  }

  const result = await pool.query(
    `INSERT INTO chain_facts (claim_id, fact_type, canonical_key, canonical_payload, authority_source, decided_by, supersedes, is_current)
     VALUES ($1, $2, $3, $4, 'hammer', 'hammer', $5, true)
     RETURNING id`,
    [decision.claimId, claim_type, normalized_key, JSON.stringify(normalized_payload), supersedesId]
  );

  await pool.query(
    `UPDATE chain_claims SET status = 'approved' WHERE id = $1`,
    [decision.claimId]
  );

  return result.rows[0].id;
}

export async function autoApproveFirstClaim(): Promise<number> {
  const pending = await pool.query(
    `SELECT cc.id, cc.claim_type, cc.normalized_key, cc.normalized_payload, cc.conflict_flags
     FROM chain_claims cc
     WHERE cc.status = 'pending'
     AND cc.conflict_flags IS NULL
     ORDER BY cc.processed_at ASC
     LIMIT 200`
  );

  let approved = 0;
  for (const row of pending.rows) {
    const result = await decide({
      claimId: row.id,
      approved: true,
      reason: 'auto-approved: no conflicts detected',
    });
    if (result) approved++;
  }
  return approved;
}

export async function getCanonicalFact(key: string): Promise<Record<string, unknown> | null> {
  const result = await pool.query(
    `SELECT canonical_payload FROM chain_facts WHERE canonical_key = $1 AND is_current = true`,
    [key]
  );
  return result.rows.length > 0 ? result.rows[0].canonical_payload : null;
}

export async function isIdentityGated(key: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM chain_facts WHERE canonical_key = $1 AND is_current = true LIMIT 1`,
    [key]
  );
  return result.rows.length > 0;
}
