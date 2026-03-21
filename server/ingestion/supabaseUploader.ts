import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import pg from 'pg';
import { CoverCandidate, PricingEntry, UploadResult } from './types.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = 'comic_covers';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 80);
}

function computeChecksum(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function buildStoragePath(candidate: CoverCandidate, variantHash: string): string {
  const publisher = slugify(candidate.publisher || 'unknown');
  const series = slugify(candidate.title || 'untitled');
  const issue = slugify(candidate.issueNumber || '0');
  return `${publisher}/${series}/${issue}/${variantHash}.jpg`;
}

export async function downloadImage(url: string): Promise<Buffer | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'PanelProfits-Ingestion/1.0',
        'Accept': 'image/*',
      },
    });
    clearTimeout(timeout);

    if (!response.ok) return null;

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length < 2000) return null;

    return buffer;
  } catch {
    return null;
  }
}

export async function uploadToStorage(
  candidate: CoverCandidate,
  imageBuffer: Buffer
): Promise<UploadResult | null> {
  const checksum = computeChecksum(imageBuffer);
  const variantHash = crypto
    .createHash('md5')
    .update(`${candidate.title}-${candidate.issueNumber}-${candidate.variant || 'standard'}-${candidate.sourceId}`)
    .digest('hex')
    .substring(0, 12);

  const storagePath = buildStoragePath(candidate, variantHash);

  const existingResult = await pool.query(
    'SELECT id FROM comic_cover_registry WHERE image_checksum = $1 LIMIT 1',
    [checksum]
  );

  if (existingResult.rows.length > 0) {
    return null;
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, imageBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (error) {
    if (error.message?.includes('already exists')) return null;
    console.error(`[UPLOAD] Failed ${storagePath}: ${error.message}`);
    return null;
  }

  return {
    storagePath,
    checksum,
    sizeBytes: imageBuffer.length,
  };
}

export async function persistCoverRecord(
  candidate: CoverCandidate,
  upload: UploadResult
): Promise<string | null> {
  try {
    const result = await pool.query(
      `INSERT INTO comic_cover_registry 
        (title, issue_number, publisher, year, writers, artists, cover_artist, editor,
         variant_description, storage_path, image_checksum, image_resolution, image_size_bytes,
         source_id, source_urls, pricing_sources, verified)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (storage_path) DO NOTHING
       RETURNING id`,
      [
        candidate.title,
        candidate.issueNumber,
        candidate.publisher,
        candidate.year,
        candidate.writers || [],
        candidate.artists || [],
        candidate.coverArtist || null,
        candidate.editor || null,
        candidate.variant || null,
        upload.storagePath,
        upload.checksum,
        upload.resolution || null,
        upload.sizeBytes,
        candidate.sourceId,
        [candidate.sourceUrl],
        candidate.pricingData?.length
          ? [...new Set(candidate.pricingData.map((p) => p.source))]
          : [],
        false,
      ]
    );

    return result.rows[0]?.id || null;
  } catch (err: any) {
    console.error(`[PERSIST] Failed: ${err.message}`);
    return null;
  }
}

export async function persistPricing(
  coverId: string,
  pricing: PricingEntry[]
): Promise<number> {
  if (!pricing.length) return 0;

  let count = 0;
  for (const p of pricing) {
    try {
      await pool.query(
        `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume, last_sale_date)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [coverId, p.grade, p.price, p.source, p.salesVolume || null, p.lastSaleDate || null]
      );
      count++;
    } catch (err: any) {
      console.error(`[PRICING] Failed: ${err.message}`);
    }
  }
  return count;
}

export async function persistPricingBatch(
  coverId: string,
  pricing: PricingEntry[]
): Promise<number> {
  if (!pricing.length) return 0;

  try {
    const values: any[] = [];
    const placeholders: string[] = [];
    let idx = 1;

    for (const p of pricing) {
      placeholders.push(`($${idx}, $${idx + 1}, $${idx + 2}, $${idx + 3}, $${idx + 4}, $${idx + 5})`);
      values.push(coverId, p.grade, p.price, p.source, p.salesVolume || null, p.lastSaleDate || null);
      idx += 6;
    }

    await pool.query(
      `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume, last_sale_date)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT DO NOTHING`,
      values
    );
    return pricing.length;
  } catch (err: any) {
    let count = 0;
    for (const p of pricing) {
      try {
        await pool.query(
          `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume, last_sale_date)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [coverId, p.grade, p.price, p.source, p.salesVolume || null, p.lastSaleDate || null]
        );
        count++;
      } catch {}
    }
    return count;
  }
}

export async function getCoverCount(): Promise<number> {
  const result = await pool.query('SELECT COUNT(*) as cnt FROM comic_cover_registry');
  return parseInt(result.rows[0]?.cnt || '0');
}

export async function getPublisherCount(): Promise<number> {
  const result = await pool.query('SELECT COUNT(DISTINCT publisher) as cnt FROM comic_cover_registry');
  return parseInt(result.rows[0]?.cnt || '0');
}

export async function getPricingCount(): Promise<number> {
  const result = await pool.query('SELECT COUNT(*) as cnt FROM cover_pricing');
  return parseInt(result.rows[0]?.cnt || '0');
}

export { supabase, pool };
