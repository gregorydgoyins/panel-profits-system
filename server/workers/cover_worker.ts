import crypto from 'crypto';
import fetch from 'node-fetch';
import { Pool } from 'pg';
import fs from 'fs/promises';

const pool = new Pool({
  connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL,
});

async function sha256(buffer: Buffer): Promise<string> {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function runWorker() {
  const client = await pool.connect();

  try {
    const { rows } = await client.query(`
      SELECT id, payload, url
      FROM cover_jobs
      WHERE status = 'queued'
      ORDER BY created_at ASC
      LIMIT 10
      FOR UPDATE SKIP LOCKED
    `);

    for (const job of rows) {
      const { comic_id } = job.payload;

      try {
        const res = await fetch(job.url, { redirect: 'follow' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const arrayBuffer = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const checksum = await sha256(buffer);

        // Dedup by checksum
        const dup = await client.query(
          `SELECT 1 FROM cover_images WHERE checksum = $1`,
          [checksum]
        );

        if (dup.rowCount > 0) {
          await client.query(
            `UPDATE cover_jobs SET status = 'duplicate' WHERE id = $1`,
            [job.id]
          );
          continue;
        }

        const path = `/covers/${checksum}.jpg`;
        await fs.writeFile(`./storage${path}`, buffer);

        await client.query(
          `
          INSERT INTO cover_images (
            comic_id,
            checksum,
            storage_path,
            source,
            created_at
          ) VALUES ($1, $2, $3, 'pricecharting', now())
          `,
          [comic_id, checksum, path]
        );

        await client.query(
          `UPDATE cover_jobs SET status = 'completed' WHERE id = $1`,
          [job.id]
        );

      } catch (err: any) {
        await client.query(
          `UPDATE cover_jobs SET status = 'error', error = $2 WHERE id = $1`,
          [job.id, err.message]
        );
      }
    }

  } finally {
    client.release();
  }
}

runWorker().catch(console.error);
