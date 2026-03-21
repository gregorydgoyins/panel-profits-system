'use strict';

/**
 * Foreign Ingest Translator
 *
 * Stage 1 of the foreign ingestion pipeline.
 *
 * Reads raw JSON files from data/foreign_ingest/raw/
 * Normalizes each record to canonical shape + generates foreign_canonical_key.
 * Writes to data/foreign_ingest/translated/{basename}_translated.json
 *
 * Skips already-translated files unless --force is passed.
 *
 * Usage:
 *   node server/scripts/foreignIngestTranslator.cjs
 *   node server/scripts/foreignIngestTranslator.cjs --force
 */

const fs   = require('fs');
const path = require('path');

const FORCE = process.argv.includes('--force');

const RAW_DIR        = path.resolve(__dirname, '../../data/foreign_ingest/raw');
const TRANSLATED_DIR = path.resolve(__dirname, '../../data/foreign_ingest/translated');

const ALLOWED_FORMATS = new Set(['single_issue', 'album', 'tankobon', 'digest', 'magazine']);

// ── Slug helper ───────────────────────────────────────────────────────────────

function toSlug(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')   // strip accent marks
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

// ── Canonical key generator ───────────────────────────────────────────────────

function buildCanonicalKey(record) {
  const publisherSlug = toSlug(record.publisher);
  const seriesSlug    = toSlug(record.series_title);
  const issueToken    = record.issue_number != null && record.issue_number !== ''
    ? String(record.issue_number).trim()
    : 'album';
  const countryCode   = (record.country || '').toUpperCase();
  const year          = record.publication_year;

  return `${publisherSlug}_${seriesSlug}_${issueToken}_${countryCode}_${year}`;
}

// ── Normalize a single raw record ─────────────────────────────────────────────

function normalizeRecord(raw) {
  const country = raw.country ? String(raw.country).toUpperCase().trim() : null;
  const format  = ALLOWED_FORMATS.has(raw.format) ? raw.format : null;

  const normalized = {
    series_title:           raw.series_title || null,
    issue_number:           raw.issue_number != null ? String(raw.issue_number).trim() : null,
    publication_year:       raw.publication_year ? parseInt(raw.publication_year, 10) : null,
    publisher:              raw.publisher || null,
    country,
    language:               raw.language || null,
    format,
    original_series:        raw.original_series || null,
    reprint_of:             raw.reprint_of || null,
    variant_key:            raw.variant_key || 'direct',
    publisher_slug:         toSlug(raw.publisher),
    series_slug:            toSlug(raw.series_title),
    foreign_canonical_key:  null,
  };

  normalized.foreign_canonical_key = buildCanonicalKey(normalized);

  return normalized;
}

// ── Main ──────────────────────────────────────────────────────────────────────

function main() {
  console.log('='.repeat(60));
  console.log('FOREIGN INGEST TRANSLATOR');
  console.log('='.repeat(60));
  if (FORCE) console.log('** FORCE MODE — re-translating existing files **');

  if (!fs.existsSync(RAW_DIR)) {
    console.error(`Raw directory not found: ${RAW_DIR}`);
    process.exit(1);
  }
  fs.mkdirSync(TRANSLATED_DIR, { recursive: true });

  const rawFiles = fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.json'));
  console.log(`\nRaw files found: ${rawFiles.length}`);

  const stats = { files: 0, records: 0, skipped: 0 };

  for (const file of rawFiles) {
    const translatedName = file.replace(/\.json$/, '_translated.json');
    const outPath = path.join(TRANSLATED_DIR, translatedName);

    if (!FORCE && fs.existsSync(outPath)) {
      console.log(`  SKIP ${file} (already translated — use --force to redo)`);
      stats.skipped++;
      continue;
    }

    const rawPath = path.join(RAW_DIR, file);
    let rawData;
    try {
      rawData = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
    } catch (err) {
      console.error(`  ERROR reading ${file}: ${err.message}`);
      continue;
    }

    if (!Array.isArray(rawData)) {
      console.error(`  ERROR ${file}: root must be a JSON array`);
      continue;
    }

    const translated = rawData.map(normalizeRecord);
    fs.writeFileSync(outPath, JSON.stringify(translated, null, 2));

    console.log(`  ${file} → ${translatedName} (${translated.length} records)`);
    translated.forEach(r => console.log(`    key: ${r.foreign_canonical_key}`));

    stats.files++;
    stats.records += translated.length;
  }

  console.log('\n' + '='.repeat(60));
  console.log(`SUMMARY`);
  console.log(`  Files translated:  ${stats.files}`);
  console.log(`  Records produced:  ${stats.records}`);
  console.log(`  Files skipped:     ${stats.skipped}`);
  console.log('='.repeat(60));
}

main();
