/**
 * SWORD — INGRESS DAEMON
 * 
 * Constitutional Role: Capture raw claims WITHOUT deciding anything.
 * 
 * Sword:
 *   - Writes to raw_facts
 *   - Never deletes
 *   - Never interprets
 *   - Never decides truth
 *   - Never writes downstream
 * 
 * Sword can be dumb forever and the system still works.
 * This interface is FROZEN. Intelligence grows later, shape never changes.
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });

export interface RawFact {
  sourceType: string;
  sourceId?: string;
  sourceUrl?: string;
  factType: string;
  payload: Record<string, unknown>;
}

export async function ingest(fact: RawFact): Promise<string> {
  const result = await pool.query(
    `INSERT INTO raw_facts (source_type, source_id, source_url, fact_type, payload, ingested_by)
     VALUES ($1, $2, $3, $4, $5, 'sword')
     RETURNING id`,
    [fact.sourceType, fact.sourceId ?? null, fact.sourceUrl ?? null, fact.factType, JSON.stringify(fact.payload)]
  );
  return result.rows[0].id;
}

export async function ingestBatch(facts: RawFact[]): Promise<string[]> {
  const ids: string[] = [];
  for (const fact of facts) {
    const id = await ingest(fact);
    ids.push(id);
  }
  return ids;
}

export async function getUnprocessedFacts(limit: number = 100): Promise<Array<{ id: string } & RawFact>> {
  const result = await pool.query(
    `SELECT rf.id, rf.source_type, rf.source_id, rf.source_url, rf.fact_type, rf.payload
     FROM raw_facts rf
     LEFT JOIN chain_claims cc ON cc.raw_fact_id = rf.id
     WHERE cc.id IS NULL
     ORDER BY rf.ingested_at ASC
     LIMIT $1`,
    [limit]
  );
  return result.rows.map(r => ({
    id: r.id,
    sourceType: r.source_type,
    sourceId: r.source_id,
    sourceUrl: r.source_url,
    factType: r.fact_type,
    payload: r.payload,
  }));
}
