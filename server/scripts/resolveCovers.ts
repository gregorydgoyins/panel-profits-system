import pg from 'pg';
import * as cheerio from 'cheerio';

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 3 });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const CONCURRENCY = 3;
const DELAY_MS = 800;
const BATCH_LOG_INTERVAL = 25;

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

async function scrapeCoverUrl(productName: string, consoleName: string, pricechartingId?: string): Promise<string | null> {
  let url: string;
  if (pricechartingId) {
    url = `https://www.pricecharting.com/offers?product=${pricechartingId}`;
  } else {
    const slug = slugify(productName);
    const consoleSlug = slugify(consoleName);
    url = `https://www.pricecharting.com/game/${consoleSlug}/${slug}`;
  }

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return null;

    const html = await response.text();
    const $ = cheerio.load(html);

    const selectors = [
      '#product_image img',
      '.product-image img',
      '#game_image',
      '.cover img',
      'img[src*="images.pricecharting"]',
      'img[src*="commondatastorage"]',
    ];

    for (const sel of selectors) {
      const img = $(sel).first();
      const src = img.attr('src') || img.attr('data-src');
      if (src && !src.includes('placeholder') && !src.includes('no-image') && !src.includes('loading') && !src.includes('spinner')) {
        return src.startsWith('http') ? src : `https://www.pricecharting.com${src}`;
      }
    }

    const ogImage = $('meta[property="og:image"]').attr('content');
    if (ogImage && !ogImage.includes('placeholder') && !ogImage.includes('logo')) {
      return ogImage;
    }

    return null;
  } catch {
    return null;
  }
}

async function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms));
}

async function main() {
  console.log('[COVER-RESOLVER] Starting cover resolution for comic_instrument_market_artifacts...');

  const existingRes = await pool.query(
    `SELECT variant_id FROM pf_cover_evidence`
  );
  const alreadyResolved = new Set(existingRes.rows.map((r: any) => r.variant_id));
  console.log(`[COVER-RESOLVER] ${alreadyResolved.size} variants already have covers`);

  const variantsRes = await pool.query(`
    SELECT v.id as variant_id, v.product_name, v.pricecharting_id,
           w.name as work_name, w.pricecharting_console, i.issue_number
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE v.is_priceable = true
    ORDER BY (
      SELECT gp.price_cents FROM comic_market_instrument_grade_prices gp 
      WHERE gp.artifact_id = v.id AND gp.grade = '9.8' LIMIT 1
    ) DESC NULLS LAST
  `);

  const toResolve = variantsRes.rows.filter((r: any) => !alreadyResolved.has(r.variant_id));
  console.log(`[COVER-RESOLVER] ${toResolve.length} variants need covers (${variantsRes.rows.length} total)`);

  if (toResolve.length === 0) {
    console.log('[COVER-RESOLVER] All variants already have covers. Done.');
    await pool.end();
    return;
  }

  let resolved = 0;
  let failed = 0;
  let skipped = 0;

  for (let i = 0; i < toResolve.length; i += CONCURRENCY) {
    const batch = toResolve.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map(async (row: any) => {
        const consoleName = row.pricecharting_console || `Comic Books ${row.work_name}`;
        const coverUrl = await scrapeCoverUrl(row.product_name, consoleName, row.pricecharting_id);
        return { variantId: row.variant_id, coverUrl, productName: row.product_name };
      })
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        failed++;
        continue;
      }
      const { variantId, coverUrl, productName } = result.value;
      if (!coverUrl) {
        failed++;
        continue;
      }

      try {
        await pool.query(
          `INSERT INTO pf_cover_evidence (variant_id, image_url, image_source, status)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (variant_id) DO UPDATE SET image_url = $2, image_source = $3, status = $4`,
          [variantId, coverUrl, 'pricecharting', 'resolved']
        );
        resolved++;
      } catch (err: any) {
        if (err.message?.includes('unique') || err.message?.includes('duplicate')) {
          skipped++;
        } else {
          console.error(`[COVER-RESOLVER] DB error for ${productName}: ${err.message}`);
          failed++;
        }
      }
    }

    if ((i / CONCURRENCY) % BATCH_LOG_INTERVAL === 0 || i + CONCURRENCY >= toResolve.length) {
      const pct = Math.round(((i + batch.length) / toResolve.length) * 100);
      console.log(`[COVER-RESOLVER] Progress: ${i + batch.length}/${toResolve.length} (${pct}%) | Resolved: ${resolved} | Failed: ${failed} | Skipped: ${skipped}`);
    }

    await sleep(DELAY_MS);
  }

  console.log(`[COVER-RESOLVER] Complete! Resolved: ${resolved}, Failed: ${failed}, Skipped: ${skipped}`);

  if (resolved > 0) {
    console.log('[COVER-RESOLVER] Regenerating hammer queues with cover data...');
    await pool.query('DELETE FROM hammer_queue_entries');
    await pool.query('DELETE FROM hammer_market_queues');
    console.log('[COVER-RESOLVER] Cleared old queues. Queue generator will rebuild on next tick.');
  }

  await pool.end();
}

main().catch((err) => {
  console.error('[COVER-RESOLVER] Fatal error:', err);
  process.exit(1);
});
