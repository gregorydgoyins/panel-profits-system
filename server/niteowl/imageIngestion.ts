import { Pool } from 'pg';
import { 
  fetchImageWithRetry, 
  generateContentHash, 
  generatePerceptualHash, 
  extractImageMetadata,
  getIngestionFailures,
  clearOldFailures
} from './ingestionWorker';
import { 
  getSourceAdapter, 
  inferSourceType, 
  inferRegion, 
  getTrustNotes,
  SourceType 
} from './sourceAdapters';

export type ImageType = 
  | 'COVER_STANDARD' 
  | 'COVER_VARIANT' 
  | 'COVER_FOREIGN' 
  | 'PROMOTIONAL_ART' 
  | 'CREATOR_PORTRAIT' 
  | 'INTERIOR_PREVIEW' 
  | 'PUBLISHER_BRANDING';

export interface IngestionRequest {
  sourceUrl: string;
  imageType: ImageType;
  assetId?: string;
  variantCode?: string;
}

export interface IngestionResult {
  success: boolean;
  imageId?: string;
  sourceId?: string;
  contentHash?: string;
  error?: string;
  duplicate?: boolean;
}

export interface IngestionStats {
  totalIngested: number;
  totalDuplicates: number;
  totalFailures: number;
  bySource: Record<string, number>;
  byType: Record<string, number>;
}

let pool: Pool | null = null;

export function setDatabasePool(p: Pool): void {
  pool = p;
}

async function ensureSource(
  domain: string, 
  sourceType: SourceType, 
  region: string, 
  trustNotes: string
): Promise<string> {
  if (!pool) throw new Error('Database pool not configured');
  
  const existing = await pool.query(
    `SELECT source_id FROM niteowl_sources WHERE source_domain = $1`,
    [domain]
  );
  
  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE niteowl_sources SET last_seen_at = NOW() WHERE source_id = $1`,
      [existing.rows[0].source_id]
    );
    return existing.rows[0].source_id;
  }
  
  const result = await pool.query(
    `INSERT INTO niteowl_sources (source_domain, source_type, region, trust_notes)
     VALUES ($1, $2, $3, $4)
     RETURNING source_id`,
    [domain, sourceType, region, trustNotes]
  );
  
  return result.rows[0].source_id;
}

async function checkDuplicate(contentHash: string): Promise<string | null> {
  if (!pool) throw new Error('Database pool not configured');
  
  const result = await pool.query(
    `SELECT image_id FROM niteowl_images WHERE content_hash = $1`,
    [contentHash]
  );
  
  return result.rows.length > 0 ? result.rows[0].image_id : null;
}

export async function ingestImage(request: IngestionRequest): Promise<IngestionResult> {
  if (!pool) {
    return { success: false, error: 'Database pool not configured' };
  }
  
  try {
    const url = new URL(request.sourceUrl);
    const domain = url.hostname.replace(/^www\./, '');
    
    const adapter = getSourceAdapter(domain);
    const sourceType = adapter?.sourceType || inferSourceType(domain);
    const region = adapter?.region || inferRegion(domain);
    const trustNotes = adapter?.trustNotes || getTrustNotes(domain);
    
    const fetchResult = await fetchImageWithRetry(request.sourceUrl);
    if (!fetchResult) {
      return { success: false, error: 'Failed to fetch image after retries' };
    }
    
    const { buffer, contentType } = fetchResult;
    const contentHash = generateContentHash(buffer);
    
    const existingId = await checkDuplicate(contentHash);
    if (existingId) {
      console.log(`[NITEOWL] Duplicate detected: ${contentHash.substring(0, 16)}... -> ${existingId}`);
      return { 
        success: true, 
        imageId: existingId, 
        contentHash,
        duplicate: true 
      };
    }
    
    const perceptualHash = generatePerceptualHash(buffer);
    const metadata = extractImageMetadata(buffer, contentType);
    const sourceId = await ensureSource(domain, sourceType, region, trustNotes);
    
    const filename = url.pathname.split('/').pop() || 'unknown';
    
    const result = await pool.query(
      `INSERT INTO niteowl_images (
        image_type, asset_id, variant_code, source_id, source_url, source_domain,
        original_filename, mime_type, width, height, aspect_ratio, file_size_bytes,
        perceptual_hash, content_hash
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING image_id`,
      [
        request.imageType,
        request.assetId || null,
        request.variantCode || null,
        sourceId,
        request.sourceUrl,
        domain,
        filename,
        metadata.mimeType,
        metadata.width,
        metadata.height,
        metadata.aspectRatio,
        metadata.fileSize,
        perceptualHash,
        contentHash
      ]
    );
    
    const imageId = result.rows[0].image_id;
    
    await pool.query(
      `INSERT INTO niteowl_image_attribution (image_id, license_type, attribution_required)
       VALUES ($1, 'unknown', false)`,
      [imageId]
    );
    
    await pool.query(
      `INSERT INTO niteowl_image_consensus (image_id, source_count, verified)
       VALUES ($1, 1, false)`,
      [imageId]
    );
    
    await pool.query(
      `INSERT INTO niteowl_image_state (image_id, state, state_reason)
       VALUES ($1, 'active', 'Initial ingestion')`,
      [imageId]
    );
    
    console.log(`[NITEOWL] Ingested: ${imageId} from ${domain} (${metadata.width}x${metadata.height})`);
    
    return {
      success: true,
      imageId,
      sourceId,
      contentHash,
      duplicate: false
    };
    
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[NITEOWL] Ingestion error: ${message}`);
    return { success: false, error: message };
  }
}

export async function batchIngest(requests: IngestionRequest[]): Promise<IngestionResult[]> {
  const results: IngestionResult[] = [];
  
  for (const request of requests) {
    const result = await ingestImage(request);
    results.push(result);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  return results;
}

export async function getIngestionStats(): Promise<IngestionStats | null> {
  if (!pool) return null;
  
  try {
    const totalResult = await pool.query(
      `SELECT COUNT(*) as total FROM niteowl_images`
    );
    
    const bySourceResult = await pool.query(
      `SELECT source_domain, COUNT(*) as count FROM niteowl_images 
       GROUP BY source_domain ORDER BY count DESC LIMIT 20`
    );
    
    const byTypeResult = await pool.query(
      `SELECT image_type, COUNT(*) as count FROM niteowl_images 
       GROUP BY image_type ORDER BY count DESC`
    );
    
    const failures = getIngestionFailures();
    
    return {
      totalIngested: parseInt(totalResult.rows[0].total),
      totalDuplicates: 0,
      totalFailures: failures.length,
      bySource: Object.fromEntries(bySourceResult.rows.map(r => [r.source_domain, parseInt(r.count)])),
      byType: Object.fromEntries(byTypeResult.rows.map(r => [r.image_type, parseInt(r.count)])),
    };
  } catch (error) {
    console.error('[NITEOWL] Stats error:', error);
    return null;
  }
}

export { getIngestionFailures, clearOldFailures };
