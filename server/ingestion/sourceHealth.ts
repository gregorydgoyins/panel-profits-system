import { pool } from './supabaseUploader.js';
import { SourceDefinition, SourceHealthRecord } from './types.js';

export async function initSourceHealth(source: SourceDefinition): Promise<void> {
  try {
    const existing = await pool.query(
      'SELECT id FROM ingestion_source_health WHERE id = $1',
      [source.id]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE ingestion_source_health SET name=$1, source_type=$2, base_url=$3, 
         priority=$4, enabled=$5, config=$6, updated_at=NOW() WHERE id=$7`,
        [source.name, source.type, source.baseUrl, source.priority, source.enabled,
         JSON.stringify(source.config), source.id]
      );
    } else {
      await pool.query(
        `INSERT INTO ingestion_source_health (id, name, source_type, base_url, priority, enabled, config)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [source.id, source.name, source.type, source.baseUrl, source.priority, source.enabled,
         JSON.stringify(source.config)]
      );
    }
  } catch (err: any) {
    console.error(`[HEALTH] Init failed for ${source.id}: ${err.message}`);
  }
}

export async function recordSuccess(sourceId: string, latencyMs: number): Promise<void> {
  try {
    await pool.query(
      `UPDATE ingestion_source_health SET
         total_attempts = total_attempts + 1,
         total_successes = total_successes + 1,
         avg_latency_ms = CASE WHEN avg_latency_ms = 0 THEN $1::real ELSE avg_latency_ms * 0.9 + $1::real * 0.1 END,
         last_success_at = NOW(),
         degraded = false,
         updated_at = NOW()
       WHERE id = $2`,
      [latencyMs, sourceId]
    );
  } catch (err: any) {
    console.error(`[HEALTH] Record success failed: ${err.message}`);
  }
}

export async function recordFailure(sourceId: string, errorMsg: string, httpStatus?: number): Promise<void> {
  try {
    const result = await pool.query(
      'SELECT total_attempts, total_failures, priority FROM ingestion_source_health WHERE id=$1',
      [sourceId]
    );
    const row = result.rows[0];
    if (!row) return;

    const attempts = (row.total_attempts || 0) + 1;
    const failures = (row.total_failures || 0) + 1;
    const failRate = attempts > 10 ? failures / attempts : 0;
    const degraded = failRate > 0.5;
    const newPriority = degraded ? Math.max((row.priority || 50) - 10, 0) : row.priority || 50;

    await pool.query(
      `UPDATE ingestion_source_health SET
         total_attempts = $1,
         total_failures = $2,
         last_failure_at = NOW(),
         last_error = $3,
         degraded = $4,
         priority = $5,
         updated_at = NOW()
       WHERE id = $6`,
      [attempts, failures, errorMsg.substring(0, 500), degraded, newPriority, sourceId]
    );
  } catch (err: any) {
    console.error(`[HEALTH] Record failure failed: ${err.message}`);
  }
}

export async function getHealthySources(): Promise<string[]> {
  try {
    const result = await pool.query(
      'SELECT id FROM ingestion_source_health WHERE enabled = true AND degraded = false ORDER BY priority DESC'
    );
    return result.rows.map((r: any) => r.id);
  } catch {
    return [];
  }
}

export async function getAllSourceHealth(): Promise<SourceHealthRecord[]> {
  try {
    const result = await pool.query(
      'SELECT * FROM ingestion_source_health ORDER BY priority DESC'
    );
    return result.rows.map((r: any) => ({
      id: r.id,
      totalAttempts: r.total_attempts || 0,
      totalSuccesses: r.total_successes || 0,
      totalFailures: r.total_failures || 0,
      lastSuccessAt: r.last_success_at,
      lastFailureAt: r.last_failure_at,
      lastError: r.last_error,
      avgLatencyMs: r.avg_latency_ms || 0,
      httpStatusCounts: r.http_status_counts || {},
      degraded: r.degraded || false,
    }));
  } catch {
    return [];
  }
}

export async function logIngestion(
  sourceId: string,
  action: string,
  status: string,
  details: Record<string, any>,
  coversAdded: number,
  pricesUpdated: number,
  errors: number,
  durationMs: number
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO ingestion_log (source_id, action, status, details, covers_added, prices_updated, errors, duration_ms)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [sourceId, action, status, JSON.stringify(details), coversAdded, pricesUpdated, errors, durationMs]
    );
  } catch (err: any) {
    // Silently fail logging
  }
}
