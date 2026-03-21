import crypto from "crypto";
import fetch from "node-fetch";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function runWorker() {
  const client = await pool.connect();

  try {
    // 1. Claim ONE job
    const jobRes = await client.query(
      `
      UPDATE cover_jobs
      SET status = 'processing'
      WHERE id = (
        SELECT id
        FROM cover_jobs
        WHERE status = 'queued'
        ORDER BY created_at
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *;
      `
    );

    if (jobRes.rowCount === 0) {
      console.log("No queued cover jobs.");
      return;
    }

    const job = jobRes.rows[0];
    const comicId = job.payload?.comic_id;

    if (!comicId) {
      throw new Error("Missing comic_id in payload");
    }

    // 2. Fetch cover image (PriceCharting ID-based URL)
    const imageUrl = `https://www.pricecharting.com/product/${comicId}`;
    const res = await fetch(imageUrl);

    if (!res.ok) {
      throw new Error(`Fetch failed: ${res.status}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());

    // 3. Hash image
    const hash = crypto.createHash("sha256").update(buffer).digest("hex");

    // 4. Dedup
    const dupCheck = await client.query(
      `
      SELECT id
      FROM cover_images
      WHERE content_hash = $1
      LIMIT 1;
      `,
      [hash]
    );

    let coverImageId: string;

    if (dupCheck.rowCount > 0) {
      coverImageId = dupCheck.rows[0].id;
    } else {
      // 5. Store image
      const insertRes = await client.query(
        `
        INSERT INTO cover_images (
          source,
          source_id,
          content_hash,
          image_bytes,
          created_at
        )
        VALUES ($1, $2, $3, $4, NOW())
        RETURNING id;
        `,
        ["pricecharting", comicId, hash, buffer]
      );

      coverImageId = insertRes.rows[0].id;
    }

    // Mark job done
    await client.query(
      `
      UPDATE cover_jobs
      SET
        status = 'completed',
        ready_path = $1
      WHERE id = $2;
      `,
      [coverImageId, job.id]
    );

    console.log(`✔ Cover resolved for comic ${comicId}`);
  } catch (err: any) {
    console.error("Worker error:", err.message);

    await client.query(
      `
      UPDATE cover_jobs
      SET status = 'failed',
          error = $1
      WHERE status = 'processing';
      `,
      [err.message]
    );
  } finally {
    client.release();
  }
}

runWorker()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
