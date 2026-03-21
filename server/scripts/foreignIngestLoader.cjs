'use strict';

/**
 * Foreign Ingest Loader
 *
 * Stage 3 of the foreign ingestion pipeline.
 *
 * Reads validated JSON files from data/foreign_ingest/validated/
 * Upserts into pp_series → pp_issues → comic_instrument_market_artifacts in Supabase.
 *
 * Idempotent — safe to re-run. Uses ON CONFLICT DO UPDATE.
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 *
 * Usage:
 *   node server/scripts/foreignIngestLoader.cjs
 *   node server/scripts/foreignIngestLoader.cjs --dry-run
 *
 * Full pipeline:
 *   node server/scripts/foreignIngestTranslator.cjs && \
 *   node server/scripts/foreignIngestValidator.cjs && \
 *   node server/scripts/foreignIngestLoader.cjs
 */

const pg   = require('pg');
const fs   = require('fs');
const path = require('path');

const DRY_RUN = process.argv.includes('--dry-run');

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

const VALIDATED_DIR = path.resolve(__dirname, '../../data/foreign_ingest/validated');

// ── ID generator (same pattern as other pf_ scripts) ─────────────────────────

function genId() {
  const { randomUUID } = require('crypto');
  return randomUUID();
}

// ── Slug builder ──────────────────────────────────────────────────────────────

function toSlug(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// The pp_series slug for a foreign series: {publisher_slug}-{series_slug}-{country}
// e.g. "editoriale-corno-l-uomo-ragno-it"
// Publisher is included because different publishers may release the same series title
// in the same country (e.g. EBAL vs Editora Abril both published "O Homem-Aranha").
// Without publisher differentiation, issue_number would collide on (work_id, issue_number).
function buildWorkSlug(record) {
  const pub     = toSlug(record.publisher);
  const series  = toSlug(record.series_title);
  const country = (record.country || '').toLowerCase();
  return `${pub}-${series}-${country}`;
}

// ── Step 1: Upsert pp_series ───────────────────────────────────────────────────

async function upsertWork(record) {
  const slug = buildWorkSlug(record);
  const now  = new Date().toISOString();

  if (DRY_RUN) {
    console.log(`    [DRY] pp_series upsert slug=${slug}`);
    return { id: `dry_${slug}`, slug };
  }

  const { rows } = await pool.query(`
    INSERT INTO pp_series (id, name, publisher, slug, country, language, origin_era, status, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
    ON CONFLICT (slug) DO UPDATE SET
      name       = EXCLUDED.name,
      publisher  = EXCLUDED.publisher,
      country    = EXCLUDED.country,
      language   = EXCLUDED.language,
      origin_era = EXCLUDED.origin_era,
      status     = EXCLUDED.status,
      updated_at = EXCLUDED.updated_at
    RETURNING id, slug
  `, [
    genId(),
    record.series_title,
    record.publisher,
    slug,
    record.country,
    record.language,
    'foreign',
    'active',
    now,
  ]);

  return rows[0];
}

// ── Step 2: Upsert pp_issues ──────────────────────────────────────────────────

async function upsertIssue(record, workId) {
  const now = new Date().toISOString();
  // issue_number is NOT NULL in pp_issues — fall back to canonical token for albums/unnumbered editions
  const issueNum = record.issue_number != null && record.issue_number !== ''
    ? String(record.issue_number)
    : 'album';

  if (DRY_RUN) {
    console.log(`    [DRY] pp_issues upsert key=${record.foreign_canonical_key}`);
    return { id: `dry_issue_${record.foreign_canonical_key}` };
  }

  const { rows } = await pool.query(`
    INSERT INTO pp_issues (
      id, work_id, issue_number, year,
      format, original_series_slug, reprint_of, foreign_canonical_key,
      anchor_price_cents, sovereign_price_cents,
      is_priceable, status, created_at, updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, NULL, false, 'active', $9, $9)
    ON CONFLICT (foreign_canonical_key) WHERE foreign_canonical_key IS NOT NULL
    DO UPDATE SET
      work_id              = EXCLUDED.work_id,
      issue_number         = EXCLUDED.issue_number,
      year                 = EXCLUDED.year,
      format               = EXCLUDED.format,
      original_series_slug = EXCLUDED.original_series_slug,
      reprint_of           = EXCLUDED.reprint_of,
      updated_at           = EXCLUDED.updated_at
    RETURNING id
  `, [
    genId(),
    workId,
    issueNum,
    record.publication_year,
    record.format || null,
    record.original_series ? toSlug(record.original_series) : null,
    record.reprint_of || null,
    record.foreign_canonical_key,
    now,
  ]);

  return rows[0];
}

// ── Step 3: Upsert comic_instrument_market_artifacts ────────────────────────────────────────────────

async function upsertVariant(record, issueId) {
  const variantKey = record.variant_key || 'direct';
  const now        = new Date().toISOString();

  if (DRY_RUN) {
    console.log(`    [DRY] comic_instrument_market_artifacts upsert issue_id=${issueId} variant_key=${variantKey}`);
    return;
  }

  await pool.query(`
    INSERT INTO comic_instrument_market_artifacts (
      id, issue_id, variant_key,
      asset_class, market_lane, is_priceable,
      created_at, updated_at
    )
    VALUES ($1, $2, $3, 'STD', '3', false, $4, $4)
    ON CONFLICT (issue_id, variant_key) DO UPDATE SET
      asset_class = 'STD',
      market_lane = '3',
      is_priceable = false,
      updated_at  = EXCLUDED.updated_at
  `, [genId(), issueId, variantKey, now]);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('='.repeat(60));
  console.log('FOREIGN INGEST LOADER');
  console.log('NO WRITES TO: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state');
  console.log('='.repeat(60));
  if (DRY_RUN) console.log('** DRY RUN MODE — no writes **');

  if (!fs.existsSync(VALIDATED_DIR)) {
    console.error(`Validated directory not found: ${VALIDATED_DIR}`);
    console.error('Run foreignIngestValidator.cjs first.');
    process.exit(1);
  }

  const validatedFiles = fs.readdirSync(VALIDATED_DIR)
    .filter(f => f.endsWith('_validated.json'));

  console.log(`\nValidated files found: ${validatedFiles.length}`);

  const stats = { works: 0, issues: 0, variants: 0, errors: 0 };

  for (const file of validatedFiles) {
    const filePath = path.join(VALIDATED_DIR, file);
    let records;
    try {
      records = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      console.error(`  ERROR reading ${file}: ${err.message}`);
      continue;
    }

    console.log(`\nLoading ${file} (${records.length} records)…`);

    for (const record of records) {
      try {
        // Step 1: pp_series
        const work = await upsertWork(record);
        stats.works++;

        // Step 2: pp_issues
        const issue = await upsertIssue(record, work.id);
        stats.issues++;

        // Step 3: comic_instrument_market_artifacts
        await upsertVariant(record, issue.id);
        stats.variants++;

        console.log(`  ✓ ${record.foreign_canonical_key}`);
      } catch (err) {
        console.error(`  ✗ ${record.foreign_canonical_key || 'unknown'}: ${err.message}`);
        stats.errors++;
      }
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('SUMMARY');
  console.log(`  Works upserted:    ${stats.works}`);
  console.log(`  Issues upserted:   ${stats.issues}`);
  console.log(`  Variants upserted: ${stats.variants}`);
  console.log(`  Errors:            ${stats.errors}`);
  console.log('='.repeat(60));

  await pool.end();
}

main().catch(err => { console.error('FATAL:', err.message); process.exit(1); });
