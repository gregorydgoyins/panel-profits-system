/**
 * ORACLE — READ-ONLY INTERPRETATION DAEMON
 * 
 * Constitutional Role: Consume canonical facts and prices,
 *   produce interpretations, signals, and narratives
 *   WITHOUT MUTATING TRUTH.
 * 
 * Oracle:
 *   - Reads canonical truth (chain_facts)
 *   - Reads pricing (already gated)
 *   - Produces interpretations only
 *   - Writes ONLY to oracle_interpretations
 *   - NEVER mutates identity, pricing, grades, scarcity, or truth
 * 
 * Oracle is where meaning lives.
 * Oracle is never where truth changes.
 * 
 * There must be NO feedback loop from Oracle back into Hammer or pricing.
 * 
 * This interface is FROZEN.
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

export interface Interpretation {
  factId: string;
  interpretationType: string;
  payload: Record<string, unknown>;
  confidence?: number;
  validUntil?: Date;
}

export async function interpret(input: Interpretation): Promise<string> {
  const currentVersion = await pool.query(
    `SELECT COALESCE(MAX(version), 0) as max_version
     FROM oracle_interpretations
     WHERE fact_id = $1 AND interpretation_type = $2`,
    [input.factId, input.interpretationType]
  );
  const nextVersion = (currentVersion.rows[0]?.max_version ?? 0) + 1;

  const result = await pool.query(
    `INSERT INTO oracle_interpretations (fact_id, interpretation_type, interpretation_payload, confidence, version, valid_until, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, 'oracle')
     RETURNING id`,
    [
      input.factId,
      input.interpretationType,
      JSON.stringify(input.payload),
      input.confidence ?? 0.5,
      nextVersion,
      input.validUntil ?? null,
    ]
  );
  return result.rows[0].id;
}

export async function getLatestInterpretation(
  factId: string,
  interpretationType: string
): Promise<Record<string, unknown> | null> {
  const result = await pool.query(
    `SELECT interpretation_payload, confidence, version, created_at
     FROM oracle_interpretations
     WHERE fact_id = $1 AND interpretation_type = $2
     AND (valid_until IS NULL OR valid_until > NOW())
     ORDER BY version DESC
     LIMIT 1`,
    [factId, interpretationType]
  );
  if (result.rows.length === 0) return null;
  return {
    payload: result.rows[0].interpretation_payload,
    confidence: result.rows[0].confidence,
    version: result.rows[0].version,
    createdAt: result.rows[0].created_at,
  };
}

export async function getInterpretationsForFact(factId: string): Promise<Array<Record<string, unknown>>> {
  const result = await pool.query(
    `SELECT id, interpretation_type, interpretation_payload, confidence, version, created_at
     FROM oracle_interpretations
     WHERE fact_id = $1
     AND (valid_until IS NULL OR valid_until > NOW())
     ORDER BY interpretation_type, version DESC`,
    [factId]
  );
  return result.rows.map(r => ({
    id: r.id,
    type: r.interpretation_type,
    payload: r.interpretation_payload,
    confidence: r.confidence,
    version: r.version,
    createdAt: r.created_at,
  }));
}
