'use strict';

/**
 * Foreign Ingest Validator
 *
 * Stage 2 of the foreign ingestion pipeline.
 *
 * Reads translated JSON files from data/foreign_ingest/translated/
 * Validates required fields, format values, country codes, year range.
 * Writes valid records to data/foreign_ingest/validated/{basename}_validated.json
 * Writes rejections to data/foreign_ingest/validated/rejections.json
 *
 * Usage:
 *   node server/scripts/foreignIngestValidator.cjs
 */

const fs   = require('fs');
const path = require('path');

const TRANSLATED_DIR = path.resolve(__dirname, '../../data/foreign_ingest/translated');
const VALIDATED_DIR  = path.resolve(__dirname, '../../data/foreign_ingest/validated');

const ALLOWED_FORMATS  = new Set(['single_issue', 'album', 'tankobon', 'digest', 'magazine']);
const COUNTRY_RE       = /^[A-Z]{2}$/;
const CURRENT_YEAR     = new Date().getFullYear();

// ── Validate a single record ──────────────────────────────────────────────────

function validate(record, sourceFile, index) {
  const errors = [];

  // Required fields
  const required = ['series_title', 'publisher', 'country', 'language', 'publication_year', 'foreign_canonical_key'];
  for (const field of required) {
    if (record[field] == null || record[field] === '') {
      errors.push(`missing required field: ${field}`);
    }
  }

  // Format
  if (record.format != null && !ALLOWED_FORMATS.has(record.format)) {
    errors.push(`invalid format "${record.format}" — must be one of: ${[...ALLOWED_FORMATS].join(', ')}`);
  }

  // Country code
  if (record.country && !COUNTRY_RE.test(record.country)) {
    errors.push(`country "${record.country}" must be exactly 2 uppercase letters (ISO 3166-1 alpha-2)`);
  }

  // Publication year
  if (record.publication_year != null) {
    const yr = parseInt(record.publication_year, 10);
    if (isNaN(yr) || yr < 1800 || yr > CURRENT_YEAR) {
      errors.push(`publication_year ${record.publication_year} out of range (1800–${CURRENT_YEAR})`);
    }
  }

  return errors;
}

// ── Main ──────────────────────────────────────────────────────────────────────

function main() {
  console.log('='.repeat(60));
  console.log('FOREIGN INGEST VALIDATOR');
  console.log('='.repeat(60));

  if (!fs.existsSync(TRANSLATED_DIR)) {
    console.error(`Translated directory not found: ${TRANSLATED_DIR}`);
    console.error('Run foreignIngestTranslator.cjs first.');
    process.exit(1);
  }
  fs.mkdirSync(VALIDATED_DIR, { recursive: true });

  const translatedFiles = fs.readdirSync(TRANSLATED_DIR)
    .filter(f => f.endsWith('_translated.json'));

  console.log(`\nTranslated files found: ${translatedFiles.length}`);

  const allRejections = [];
  const stats = { files: 0, total: 0, accepted: 0, rejected: 0 };

  for (const file of translatedFiles) {
    const inPath  = path.join(TRANSLATED_DIR, file);
    const outName = file.replace('_translated.json', '_validated.json');
    const outPath = path.join(VALIDATED_DIR, outName);

    let records;
    try {
      records = JSON.parse(fs.readFileSync(inPath, 'utf8'));
    } catch (err) {
      console.error(`  ERROR reading ${file}: ${err.message}`);
      continue;
    }

    const valid   = [];
    const invalid = [];

    records.forEach((record, i) => {
      const errors = validate(record, file, i);
      if (errors.length === 0) {
        valid.push(record);
      } else {
        invalid.push({
          source_file: file,
          record_index: i,
          foreign_canonical_key: record.foreign_canonical_key || null,
          series_title: record.series_title || null,
          errors,
        });
      }
    });

    fs.writeFileSync(outPath, JSON.stringify(valid, null, 2));
    allRejections.push(...invalid);

    const status = invalid.length === 0 ? 'OK' : `${invalid.length} rejected`;
    console.log(`  ${file} → ${outName} (${valid.length} valid, ${status})`);

    stats.files++;
    stats.total    += records.length;
    stats.accepted += valid.length;
    stats.rejected += invalid.length;
  }

  // Write rejection report
  const rejectPath = path.join(VALIDATED_DIR, 'rejections.json');
  fs.writeFileSync(rejectPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    totalRejections: allRejections.length,
    rejections: allRejections,
  }, null, 2));

  if (allRejections.length > 0) {
    console.log(`\nRejections written to: ${rejectPath}`);
    allRejections.forEach(r => {
      console.log(`  [${r.source_file} #${r.record_index}] ${r.series_title || 'unknown'}: ${r.errors.join('; ')}`);
    });
  }

  console.log('\n' + '='.repeat(60));
  console.log('SUMMARY');
  console.log(`  Files processed:  ${stats.files}`);
  console.log(`  Records total:    ${stats.total}`);
  console.log(`  Records accepted: ${stats.accepted}`);
  console.log(`  Records rejected: ${stats.rejected}`);
  console.log('='.repeat(60));

  if (stats.rejected > 0) {
    console.log('\nFix rejections in raw source files before loading.');
  }
}

main();
