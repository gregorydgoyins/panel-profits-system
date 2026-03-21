'use strict';

/**
 * Foreign Discovery Converter
 *
 * One-time adapter: converts global_superhero_discovery.json (research schema)
 * into the pipeline-compatible format expected by foreignIngestTranslator.cjs.
 *
 * Discovery schema uses:
 *   first_publication_year  → publication_year
 *   primary_character       → dropped (not needed by pipeline)
 *   superhero_type          → dropped (not needed by pipeline)
 *   notes                   → kept as notes (translator ignores extra fields)
 *   magazine_serial format  → remapped to 'magazine'
 *
 * Output: data/foreign_ingest/raw/global_indigenous_superheroes.json
 *
 * Usage:
 *   node server/scripts/foreignDiscoveryConverter.cjs
 */

const fs   = require('fs');
const path = require('path');

const INPUT  = path.resolve(__dirname, '../../data/foreign_ingest/raw/global_superhero_discovery.json');
const OUTPUT = path.resolve(__dirname, '../../data/foreign_ingest/raw/global_indigenous_superheroes.json');

const FORMAT_MAP = {
  magazine_serial: 'magazine',
  single_issue:    'single_issue',
  album:           'album',
  tankobon:        'tankobon',
  digest:          'digest',
  magazine:        'magazine',
};

function convert(record) {
  return {
    series_title:     record.series_title     || null,
    publisher:        record.publisher         || null,
    country:          record.country           || null,
    language:         record.language          || null,
    publication_year: record.first_publication_year || record.publication_year || null,
    format:           FORMAT_MAP[record.format] || record.format || null,
    issue_number:     record.issue_number      || null,
    variant_key:      record.variant_key       || 'direct',
    original_series:  record.original_series   || null,
    reprint_of:       record.reprint_of        || null,
    notes:            record.notes             || null,
    wikipedia_title:  record.wikipedia_title   || null,
  };
}

function main() {
  console.log('='.repeat(60));
  console.log('FOREIGN DISCOVERY CONVERTER');
  console.log('='.repeat(60));

  if (!fs.existsSync(INPUT)) {
    console.error(`Input not found: ${INPUT}`);
    process.exit(1);
  }

  const raw  = JSON.parse(fs.readFileSync(INPUT, 'utf8'));
  const out  = raw.map(convert);

  fs.writeFileSync(OUTPUT, JSON.stringify(out, null, 2));

  console.log(`\nInput:  ${INPUT}`);
  console.log(`Output: ${OUTPUT}`);
  console.log(`Records converted: ${out.length}`);

  const byFormat = {};
  out.forEach(r => { byFormat[r.format || 'null'] = (byFormat[r.format || 'null'] || 0) + 1; });
  console.log('\nFormat breakdown:');
  Object.entries(byFormat).sort().forEach(([f, n]) => console.log(`  ${f}: ${n}`));

  const byCountry = {};
  out.forEach(r => { byCountry[r.country || 'null'] = (byCountry[r.country || 'null'] || 0) + 1; });
  console.log('\nCountry breakdown:');
  Object.entries(byCountry).sort().forEach(([c, n]) => console.log(`  ${c}: ${n}`));
  console.log('='.repeat(60));
}

main();
