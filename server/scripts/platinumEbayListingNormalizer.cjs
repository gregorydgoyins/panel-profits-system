'use strict';

/**
 * platinumEbayListingNormalizer.cjs
 *
 * Pulls /srv/panel_workspace/api_ingest/platinum_comics_20260303_102017.csv
 * from the Linode server via SSH, normalizes it, and ingests usable rows
 * into pf_auction_observations as cohort 'ebay-listing-platinum-v1'.
 *
 * Filters applied:
 *   1. Remove noise rows (Shop on eBay, empty title)
 *   2. Keep only year < 1938 OR title contains "Platinum Age"
 *   3. Deduplicate by eBay item ID (extracted from URL)
 *   4. Skip multi-lot bundle rows (2+ comics in one listing)
 *
 * Grade normalization:
 *   CGC X.  → CGC X.0 (scraper decimal truncation fix)
 *   [1.5]   → 1.5 raw
 *   VG/FN/GD/NM etc → numerical via CONDITION_MAP
 *   Empty   → condition_grade='0.0', condition_type='raw' (ungraded)
 *
 * Observation flags:
 *   observation_type = 'listing' (active listings, no confirmed sale date)
 *   source_type      = 'fixed_price'
 *   observation_source = 'ebay' or 'gocollect'
 *   cohort_tag       = 'ebay-listing-platinum-v1'
 *
 * Run: node server/scripts/platinumEbayListingNormalizer.cjs [--dry-run]
 */

const { execSync } = require('child_process');
const path         = require('path');
const fs           = require('fs');
const pg           = require('pg');

const DRY_RUN    = process.argv.includes('--dry-run');
const COHORT_TAG = 'ebay-listing-platinum-v1';
const REMOTE_CSV = '/srv/panel_workspace/api_ingest/platinum_comics_20260303_102017.csv';
const REPORT_DIR = path.join(__dirname, '../../canon/reports');

const SSH_HOST = process.env.LINODE_SSH_HOST;
const SSH_USER = process.env.LINODE_SSH_USER;
const SSH_KEY  = process.env.LINODE_SSH_KEY;

if (!SSH_HOST || !SSH_USER || !SSH_KEY) {
  console.error('❌ Missing LINODE_SSH_HOST / LINODE_SSH_USER / LINODE_SSH_KEY');
  process.exit(1);
}

// ── Condition abbreviation → numerical grade ────────────────────────────────
const CONDITION_MAP = {
  'MT':   10.0,
  'GEM':  10.0,
  'NM/MT': 9.8,
  'NM+':  9.6,
  'NM':   9.4,
  'NM-':  9.2,
  'VF/NM': 9.0,
  'VF+':  8.5,
  'VF':   8.0,
  'VF-':  7.5,
  'FN/VF': 7.0,
  'FN+':  6.5,
  'FN':   6.0,
  'FN-':  5.5,
  'VG-FN': 5.0,
  'VG+':  4.5,
  'VG':   4.0,
  'VG-':  3.5,
  'GD/VG': 3.0,
  'GD+':  2.5,
  'GD':   2.0,
  'GD-':  1.8,
  'FR/GD': 1.5,
  'FR':   1.0,
  'PR':   0.5,
};

// ── RFC-4180 CSV parser ─────────────────────────────────────────────────────
function parseCSV(text) {
  const rows = [];
  let cur = '', inQ = false, fields = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') inQ = false;
      else cur += c;
    } else {
      if (c === '"') { inQ = true; }
      else if (c === ',') { fields.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        fields.push(cur); cur = '';
        if (fields.some(f => f !== '')) rows.push([...fields]);
        fields = [];
      } else cur += c;
    }
  }
  if (fields.length) { fields.push(cur); rows.push(fields); }
  return rows;
}

// ── Year extraction from title ──────────────────────────────────────────────
function extractYear(title) {
  const m = (title || '').match(/\b(18[89]\d|19[0-3]\d)\b/);
  return m ? parseInt(m[1]) : null;
}

// ── Title cleanup ───────────────────────────────────────────────────────────
function cleanTitle(title) {
  return (title || '')
    .replace(/Opens in a new window or tab/gi, '')
    .replace(/Opens in a new tab/gi, '')
    .trim();
}

// ── eBay item ID from URL ───────────────────────────────────────────────────
function ebayItemId(url) {
  const m = (url || '').match(/\/itm\/(\d+)/);
  return m ? m[1] : null;
}

// ── Grade normalization ─────────────────────────────────────────────────────
function normalizeGrade(rawGrade, title) {
  let g = (rawGrade || '').trim();

  // Fix scraper decimal truncation: "CGC 3." → "CGC 3.0"
  if (/^CGC \d+\.$/.test(g)) g = g + '0';
  if (/^CBCS \d+\.$/.test(g)) g = g + '0';

  // Strip bracket notation: "[1.5]" → "1.5"
  const bracketMatch = g.match(/^\[(\d+\.?\d*)\]$/);
  if (bracketMatch) {
    return { grade: parseFloat(bracketMatch[1]), authority: null, conditionType: 'raw' };
  }

  // CGC / CBCS graded
  const cgcMatch = g.match(/^CGC ([\d.]+)$/i);
  if (cgcMatch) {
    return { grade: parseFloat(cgcMatch[1]), authority: 'CGC', conditionType: 'authoritative' };
  }
  const cbcsMatch = g.match(/^CBCS ([\d.]+)$/i);
  if (cbcsMatch) {
    return { grade: parseFloat(cbcsMatch[1]), authority: 'CBCS', conditionType: 'authoritative' };
  }

  // Bare numeric: "7.5"
  if (/^\d+\.?\d*$/.test(g)) {
    return { grade: parseFloat(g), authority: null, conditionType: 'raw' };
  }

  // Condition abbreviation lookup
  const upper = g.toUpperCase().replace(/\s+/g, '');
  for (const [key, val] of Object.entries(CONDITION_MAP)) {
    if (upper === key.replace(/\//g, '').replace(/\s+/g, '')) {
      return { grade: val, authority: null, conditionType: 'raw' };
    }
  }
  // Also try direct key match
  if (CONDITION_MAP[g]) {
    return { grade: CONDITION_MAP[g], authority: null, conditionType: 'raw' };
  }

  // Fallback: try to extract CGC grade from title text
  const titleCGC = (title || '').match(/CGC\s+([\d.]+)/i);
  if (titleCGC) {
    return { grade: parseFloat(titleCGC[1]), authority: 'CGC', conditionType: 'authoritative' };
  }

  // Ungraded / unknown
  return { grade: null, authority: null, conditionType: 'raw' };
}

// ── Multi-lot bundle detection ──────────────────────────────────────────────
function isBundle(title) {
  const t = (title || '').toLowerCase();
  return t.includes('lot of') || t.includes('lot of 2') || t.includes('lot of 3')
    || /bringing up father \(7/.test(t)
    || /lot\s+of\s+\d+/i.test(t)
    || /\d+\s+comics/i.test(t);
}

// ── Pull CSV from Linode ────────────────────────────────────────────────────
function pullRemoteCSV() {
  console.log(`\n📡 Pulling CSV from Linode: ${REMOTE_CSV}`);

  const keyFile = '/tmp/pp_linode_norm_key';
  fs.writeFileSync(keyFile, SSH_KEY, { mode: 0o600 });

  let content;
  try {
    content = execSync(
      `sshpass -p "${SSH_KEY}" ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 ${SSH_USER}@${SSH_HOST} "cat ${REMOTE_CSV}"`,
      { maxBuffer: 10 * 1024 * 1024, encoding: 'utf8' }
    );
  } catch (e) {
    // Fallback: check if we already have it locally
    const local = '/tmp/platinum_comics_remote.csv';
    if (fs.existsSync(local)) {
      console.log('   ⚠️  SSH failed — using cached local copy');
      content = fs.readFileSync(local, 'utf8');
    } else {
      throw new Error('SSH pull failed and no local cache: ' + e.message);
    }
  } finally {
    try { fs.unlinkSync(keyFile); } catch (_) {}
  }
  return content;
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

  console.log('════════════════════════════════════════════════════════════');
  console.log('  PLATINUM EBAY LISTING NORMALIZER');
  console.log(`  Cohort: ${COHORT_TAG}`);
  if (DRY_RUN) console.log('  ⚠️  DRY RUN — no writes');
  console.log('════════════════════════════════════════════════════════════');

  // 1. Pull CSV
  const csvContent = pullRemoteCSV();
  const rows = parseCSV(csvContent);
  const header = rows[0];
  console.log(`\n   Columns: ${header.join(' | ')}`);
  console.log(`   Raw rows: ${rows.length - 1}`);

  const data = rows.slice(1).map(r => ({
    source:          (r[0] || '').trim(),
    title:           cleanTitle(r[1] || ''),
    issue:           (r[2] || '').trim(),
    grade:           (r[3] || '').trim(),
    price:           parseFloat(r[4]),
    sale_date:       (r[5] || '').trim(),
    condition_notes: (r[6] || '').trim(),
    url:             (r[7] || '').trim(),
  }));

  // 2. Filter noise
  const noNoise = data.filter(r => r.title && !r.title.toLowerCase().includes('shop on ebay'));

  // 3. Platinum filter
  const platinumOnly = noNoise.filter(r => {
    const isPlatKeyword = r.title.toLowerCase().includes('platinum age');
    const yr = extractYear(r.title);
    return isPlatKeyword || (yr !== null && yr < 1938);
  });

  // 4. Remove bundles
  const noBundles = platinumOnly.filter(r => !isBundle(r.title));

  // 5. Deduplicate by eBay item ID
  const seen = new Set();
  const deduped = noBundles.filter(r => {
    const itemId = ebayItemId(r.url);
    const key = itemId ? `ebay:${itemId}` : `title:${r.title}:${r.price}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  console.log(`\n   After noise removal:  ${noNoise.length}`);
  console.log(`   After platinum filter: ${platinumOnly.length}`);
  console.log(`   After bundle removal:  ${noBundles.length}`);
  console.log(`   After dedup:           ${deduped.length}`);

  // 6. Build canonical observations
  const observations = deduped.map(r => {
    const yr          = extractYear(r.title);
    const itemId      = ebayItemId(r.url);
    const lotId       = itemId
      ? `ebay-listing:${itemId}`
      : `${r.source.toLowerCase()}-listing:${Buffer.from(r.title + r.price).toString('base64').substring(0, 20)}`;
    const gradeInfo   = normalizeGrade(r.grade, r.title);
    const obsSource   = r.source.toLowerCase().includes('gocollect') ? 'gocollect' : 'ebay';

    return {
      lot_id:                 lotId,
      observation_source:     obsSource,
      observation_type:       'listing',
      source_type:            'fixed_price',
      condition_grade:        gradeInfo.grade !== null ? Number(gradeInfo.grade).toFixed(1) : '0.0',
      condition_type:         gradeInfo.conditionType,
      grade_authority:        gradeInfo.authority,
      restoration_flag:       false,
      observed_price_usd:     isNaN(r.price) ? null : r.price,
      sale_date:              null,
      title:                  r.title,
      publication_year:       yr,
      external_instrument_id: itemId || null,
      cohort_tag:             COHORT_TAG,
      auction_house:          obsSource === 'gocollect' ? 'GoCollect' : 'eBay',
      buyer_premium_included: false,
      gradeRaw:               r.grade,
      gradeNorm:              gradeInfo.grade,
      hasGrade:               gradeInfo.grade !== null,
    };
  });

  // Reject rows with no price
  const withPrice   = observations.filter(o => o.observed_price_usd !== null && o.observed_price_usd > 0);
  const noPrice     = observations.filter(o => !o.observed_price_usd || o.observed_price_usd <= 0);
  const graded      = withPrice.filter(o => o.hasGrade);
  const ungraded    = withPrice.filter(o => !o.hasGrade);

  console.log(`\n   With valid price:   ${withPrice.length}`);
  console.log(`   Graded subset:      ${graded.length}`);
  console.log(`   Ungraded subset:    ${ungraded.length}  (stored as grade=0.0/raw)`);
  console.log(`   Zero-price dropped: ${noPrice.length}`);

  // 7. Preview
  console.log('\n   PREVIEW (first 8 observations):');
  withPrice.slice(0, 8).forEach((o, i) => {
    console.log(`   ${String(i+1).padStart(2)}. $${Number(o.observed_price_usd).toFixed(2).padStart(8)} | yr=${o.publication_year} | grade=${o.condition_grade.padStart(4)} (${o.condition_type.substring(0,3)}) | ${o.title.substring(0, 55)}`);
  });

  if (DRY_RUN) {
    console.log('\n   DRY RUN complete — no DB writes.');
    await pool.end();
    return;
  }

  // 8. Ensure table exists
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pf_auction_observations (
      id                     VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      variant_id             VARCHAR REFERENCES comic_instrument_market_artifacts(id),
      condition_grade        VARCHAR(10) NOT NULL,
      condition_type         VARCHAR(20) NOT NULL DEFAULT 'authoritative',
      grade_authority        VARCHAR(10),
      restoration_flag       BOOLEAN NOT NULL DEFAULT false,
      observed_price_usd     NUMERIC(12,2) NOT NULL,
      observation_type       VARCHAR(20) NOT NULL DEFAULT 'event',
      observation_source     VARCHAR(100) NOT NULL,
      source_type            VARCHAR(20) NOT NULL DEFAULT 'auction',
      auction_house          VARCHAR(100),
      buyer_premium_included BOOLEAN NOT NULL DEFAULT true,
      lot_id                 VARCHAR(100),
      sale_date              DATE,
      title                  TEXT,
      publication_year       INTEGER,
      external_instrument_id VARCHAR(100),
      cohort_tag             VARCHAR(100),
      observed_at            TIMESTAMP NOT NULL DEFAULT NOW(),
      created_at             TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT pf_auction_obs_lot_unique UNIQUE (lot_id, observation_source)
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_pf_auction_obs_cohort ON pf_auction_observations (cohort_tag, publication_year)`);

  // 9. Ingest
  console.log(`\n📥 Ingesting ${withPrice.length} observations → ${COHORT_TAG}`);
  let inserted = 0, skipped = 0, errors = 0;

  for (const o of withPrice) {
    try {
      const res = await pool.query(`
        INSERT INTO pf_auction_observations (
          condition_grade, condition_type, grade_authority, restoration_flag,
          observed_price_usd, observation_type, observation_source, source_type,
          auction_house, buyer_premium_included, lot_id, sale_date,
          title, publication_year, external_instrument_id,
          cohort_tag, observed_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (lot_id, observation_source) DO NOTHING
      `, [
        o.condition_grade,
        o.condition_type,
        o.grade_authority,
        o.restoration_flag,
        o.observed_price_usd,
        o.observation_type,
        o.observation_source,
        o.source_type,
        o.auction_house,
        o.buyer_premium_included,
        o.lot_id,
        o.sale_date,
        o.title,
        o.publication_year,
        o.external_instrument_id,
        o.cohort_tag,
        new Date(),
      ]);
      if (res.rowCount > 0) inserted++;
      else skipped++;
    } catch (err) {
      errors++;
      console.error(`   ❌ Insert error [${o.lot_id}]: ${err.message}`);
    }
  }

  console.log(`\n   ✅ Inserted: ${inserted}`);
  console.log(`   ⏭  Conflicts (skipped): ${skipped}`);
  if (errors > 0) console.log(`   ❌ Errors: ${errors}`);

  // 10. Promotion gate check
  const countRes = await pool.query(`
    SELECT COUNT(*) AS total FROM pf_auction_observations
    WHERE publication_year < 1938
  `);
  const totalPlatinum = parseInt(countRes.rows[0].total);
  const gateStatus = totalPlatinum >= 200 ? '✅ GATE MET' : `⚠️  GATE PENDING (need ${200 - totalPlatinum} more)`;
  console.log(`\n   Platinum observations in DB: ${totalPlatinum} — ${gateStatus}`);

  // 11. Write report
  const report = {
    run_at:          new Date().toISOString(),
    cohort_tag:      COHORT_TAG,
    source_file:     REMOTE_CSV,
    raw_rows:        rows.length - 1,
    after_noise_filter:    noNoise.length,
    after_platinum_filter: platinumOnly.length,
    after_bundle_removal:  noBundles.length,
    after_dedup:           deduped.length,
    with_valid_price:      withPrice.length,
    graded_observations:   graded.length,
    ungraded_observations: ungraded.length,
    inserted,
    skipped,
    errors,
    platinum_observations_total: totalPlatinum,
    promotion_gate_200_met: totalPlatinum >= 200,
    observation_type_note: 'listing — active eBay listings; no confirmed sale date; not hammer prices',
    observations: withPrice.map(o => ({
      lot_id:              o.lot_id,
      title:               o.title,
      publication_year:    o.publication_year,
      condition_grade:     o.condition_grade,
      condition_type:      o.condition_type,
      grade_authority:     o.grade_authority,
      observed_price_usd:  o.observed_price_usd,
      observation_source:  o.observation_source,
    })),
  };

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const reportPath = path.join(REPORT_DIR, 'ebay_listing_platinum_normalizer.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  const staticPath = path.join(__dirname, '../../client/public/reports/ebay_listing_platinum_normalizer.json');
  fs.writeFileSync(staticPath, JSON.stringify(report, null, 2));

  console.log(`\n   Report → ${reportPath}`);
  console.log('   Static → client/public/reports/ebay_listing_platinum_normalizer.json');
  console.log('\n════════════════════════════════════════════════════════════');
  console.log('  NORMALIZER COMPLETE');
  console.log('════════════════════════════════════════════════════════════\n');

  await pool.end();
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
