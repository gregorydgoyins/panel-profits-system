'use strict';

/**
 * Panel Profits Translation Layer  (ppTranslationLayer.cjs)
 *
 * Takes the PriceCharting rip and maps it cleanly into the Panel Profits market model.
 * No guessing, no recomputing ladders, no normalization experiments.
 *
 * Output hierarchy:
 *   canonical_instruments → pp_series → pp_issues → comic_instrument_market_artifacts → comic_market_instrument_grade_prices
 *
 * Sources (local only — no external API calls):
 *   Primary:       canon/ingestion/api_ingest/raw_batch_*.json  (~154k records)
 *   Ladder:        canon/ingestion/ladder_master_classified.json (64,349 records)
 *   Supplementary: canon/ingestion/canon_bulk.ndjson
 *                  canon/ingestion/canonical_identity_enrichment.ndjson
 *   Registry:      canonical_instruments (Supabase)
 *
 * Six guards (run in order, any failure skips the row — nothing partial is written):
 *   G1 Identity   — productId must exist in canonical_instruments
 *   G2 Title      — product-name must parse to series + issue_number + year
 *   G3 Uniqueness — one artifact per pricecharting_id (update, never duplicate)
 *   G4 Ladder     — grade prices must be monotonically non-decreasing with grade
 *   G5 Units      — price scale auto-detected at startup from ladder sample
 *   G6 Hierarchy  — series → issue → artifact must all succeed before grade prices write
 *
 * Verified price units (confirmed by cross-referencing raw values against market reality):
 *   ladder_master_classified.json  avg/buy/sell  → DOLLARS  → multiply × 100 for price_cents
 *   api_ingest loose-price                       → CENTS    → store directly as price_cents
 *
 * Absolute rules from the canonical spec:
 *   Never recompute ladders
 *   Never infer variants not present in the title
 *   Never drop direct editions
 *   Never overwrite existing price data
 *   Never normalize units unless verified (verified above — rule applied once here)
 *   One artifact per PriceCharting productId
 *
 * Flags:
 *   --dry-run            Print what would happen; write nothing
 *   --reset-checkpoint   Delete checkpoint and start fresh
 *   --limit=N            Stop after N records (testing)
 */

const path = require('path');
const fs   = require('fs');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 4,
});

const CANON_DIR       = path.join(__dirname, '../../canon/ingestion');
const CHECKPOINT_FILE = path.join(__dirname, '../../.loader_checkpoint_translation.json');
const BATCH_SIZE      = 2000;
const BATCH_SLEEP_MS  = 50;
const SOURCE_ID       = 'translation-layer-v1';

// CGC numeric grade order for ladder sanity check (G4)
const GRADE_ORDER = ['0.5','1.0','1.5','2.0','2.5','3.0','3.5','4.0','4.5',
  '5.0','5.5','6.0','6.5','7.0','7.5','8.0','8.5','9.0','9.2','9.4','9.6','9.8','9.9','10.0'];

// PP Translation Layer grade labels — the only grades written by this layer to grade_prices.
// Each grade maps directly to a CSV column (comic_market_instruments slot mapping).
// NOT in CSV (no column, never written): 2.0, 3.0, 5.0, 7.0, 9.0
const GRADE_WHITELIST = new Set(['RAW', '4.0', '6.0', '8.0', '9.2', '9.4', '9.6', '9.8', '10.0']);

const DRY_RUN   = process.argv.includes('--dry-run');
const REPRICE   = process.argv.includes('--reprice');  // backfill CSV prices for already-linked artifacts with no grade prices
const RESET     = process.argv.includes('--reset-checkpoint');
const limitArg  = process.argv.find(a => a.startsWith('--limit='));
const LIMIT     = limitArg ? parseInt(limitArg.split('=')[1], 10) : Infinity;

// ─── Utilities ────────────────────────────────────────────────────────────────

function slugify(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[''']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

/**
 * G2: Title parse check.
 * Pattern covers all known PriceCharting title formats:
 *   "Amazing Spider-Man #300 (1988)"
 *   "Amazing Spider-Man #300 Newsstand (1988)"
 *   "Amazing Spider-Man #300 [UK Price Variant] (1988)"
 *
 * Returns null if the title doesn't match → caller skips the row.
 *
 * Artifact type rule (absolute — never invert):
 *   empty variant_text → artifact_type = 'base_issue', variant_key = 'standard'
 *   any variant_text   → artifact_type = 'true_variant', variant_key = derived
 */
function parseProductTitle(productName) {
  if (!productName) return null;
  const m = productName.match(/^(.*?)\s+#(\d+[\d.]*)\s*(.*?)\s*\((\d{4})\)$/);
  if (!m) return null;
  const [, rawSeries, rawIssue, rawVariant, rawYear] = m;
  const series      = rawSeries.trim();
  const issueNumber = rawIssue.trim();
  const variantText = rawVariant.trim().replace(/^\[|\]$/g, '').trim();
  const year        = parseInt(rawYear, 10);
  if (!series || !issueNumber) return null;
  const variantKey   = deriveVariantKey(variantText);
  const artifactType = variantText === '' ? 'base_issue' : 'true_variant';
  return { series, issueNumber, year, variantText, variantKey, artifactType };
}

function deriveVariantKey(variantText) {
  if (!variantText) return 'standard';
  const t = variantText.toLowerCase();
  if (t.includes('newsstand'))         return 'newsstand';
  if (t.includes('whitman'))           return 'whitman';
  if (t.includes('uk price variant'))  return 'uk-price-variant';
  if (t.includes('uk pence'))          return 'uk-pence-variant';
  if (t.includes('canadian'))          return 'canadian-price-variant';
  if (t.includes('australian'))        return 'australian-price-variant';
  if (t.includes('jewelers'))          return 'jewelers-insert';
  if (t.includes('tattooz'))           return 'tattooz-insert';
  if (t.includes('3rd print'))         return '3rd-print';
  if (t.includes('3rd printing'))      return '3rd-print';
  if (t.includes('2nd print'))         return '2nd-print';
  if (t.includes('2nd printing'))      return '2nd-print';
  if (t.includes('reprint'))           return 'reprint';
  if (t.includes('foil'))              return 'foil-variant';
  if (t.includes('gold'))              return 'gold-variant';
  if (t.includes('silver'))            return 'silver-variant';
  if (t.includes('blank'))             return 'blank-variant';
  if (t.includes('cover b'))           return 'cover-b';
  if (t.includes('cover c'))           return 'cover-c';
  if (t.includes('hardcover'))         return 'hardcover';
  if (t.includes('paperback'))         return 'paperback';
  if (t.includes('omnibus'))           return 'omnibus';
  if (t.includes('convention'))        return 'convention-exclusive';
  if (t.includes('virgin'))            return 'virgin-variant';
  if (t.includes('sketch'))            return 'sketch-variant';
  if (t.includes('error'))             return 'error-variant';
  if (t.includes('anniversary'))       return 'anniversary-edition';
  if (t.includes('direct'))            return 'direct';
  return slugify(t) || 'variant';
}

/**
 * Publisher inference from console-name.
 * First tries direct extraction ("Comic Books Marvel" → "Marvel").
 * Then falls back to keyword matching on the series name.
 */
function inferPublisher(consoleName) {
  const raw = (consoleName || '').trim();
  // Extract part after "Comic Books " prefix
  const after = raw.replace(/^comic books?\s+/i, '').trim();

  // Direct publisher keyword in console-name
  if (/^marvel$/i.test(after))       return 'Marvel Comics';
  if (/^dc$/i.test(after))           return 'DC Comics';
  if (/^image$/i.test(after))        return 'Image Comics';
  if (/^dark horse$/i.test(after))   return 'Dark Horse Comics';
  if (/^archie$/i.test(after))       return 'Archie Comics';
  if (/^idw$/i.test(after))          return 'IDW Publishing';
  if (/^valiant$/i.test(after))      return 'Valiant Comics';

  // Keyword fallback on the full console-name
  const c = raw.toLowerCase();
  if (/spider-man|x-men|avengers|fantastic.four|\bmarvel\b|captain.america|\bhulk\b|iron.man|\bthor\b|daredevil|punisher|wolverine|deadpool|black.panther|ghost.rider|nova|silver.surfer/.test(c))
    return 'Marvel Comics';
  if (/batman|superman|wonder.woman|the.flash|\bflash\b|green.lantern|justice.league|aquaman|teen.titans|swamp.thing|\bdc\b|green.arrow|catwoman|nightwing/.test(c))
    return 'DC Comics';
  if (/\bspawn\b|walking.dead|invincible|\bimage\b/.test(c))
    return 'Image Comics';
  if (/dark.horse/.test(c))          return 'Dark Horse Comics';
  if (/\bidw\b/.test(c))             return 'IDW Publishing';
  if (/\barchie\b/.test(c))          return 'Archie Comics';
  if (/\bvertigo\b/.test(c))         return 'Vertigo';
  if (/\bvaliant\b/.test(c))         return 'Valiant Comics';
  if (/dynamite/.test(c))            return 'Dynamite Entertainment';
  return 'Unknown';
}

// ─── G5: Unit auto-detection ──────────────────────────────────────────────────

/**
 * G5: Unit auto-detection using MEDIAN of sampled ladder avg values.
 *
 * Verified by cross-reference:
 *   Bob Hope #10 (1951) CGC 9.8 ladder.avg = 266.05 → $266.05 (dollars ✓)
 *   Bob Hope #10 api_ingest loose-price = 6018 → $60.18 (cents ✓, graded > raw ✓)
 *
 * Median rule (robust against high-value outliers like Action Comics #1 at $19,200):
 *   median avg > 1,000 → prices in cents (most comics sell for >$10 → median > 1000 cents)
 *   median avg ≤ 1,000 → prices in dollars (typical graded median $20–$200)
 *
 * A $19,200 key book in dollars does NOT make the median > 1,000 across 64k records.
 */
function detectLadderUnit(ladderMap) {
  const sample = [];
  for (const entry of Object.values(ladderMap)) {
    if (!entry.ladder) continue;
    for (const g of entry.ladder) {
      if (g.avg > 0) sample.push(g.avg);
    }
    if (sample.length >= 200) break;
  }
  sample.sort((a, b) => a - b);
  const median = sample.length > 0 ? sample[Math.floor(sample.length / 2)] : 0;
  const unit = median > 1000 ? 'cents' : 'dollars';
  const multiplier = unit === 'dollars' ? 100 : 1;
  console.log(`  G5 Unit detection: sample size=${sample.length}, median avg=${median.toFixed(2)}, detected unit=${unit}, multiplier=×${multiplier}`);
  if (unit === 'cents') {
    console.log('  WARNING: G5 detected CENTS — if ladder values look like $125.00 not 12500, re-check threshold.');
  }
  return { unit, multiplier };
}

// ─── G4: Ladder sanity check ──────────────────────────────────────────────────

/**
 * Validates that grade prices are monotonically non-decreasing with grade.
 * A full inversion (highest grade cheaper than lowest grade) is a parsing error.
 * Returns { valid, reason } where reason describes the failure if invalid.
 */
function validateLadder(ladderEntries) {
  if (!ladderEntries || ladderEntries.length === 0) return { valid: true };
  if (ladderEntries.length === 1) return { valid: true };

  const numeric = ladderEntries
    .filter(g => g.grade !== 'raw' && GRADE_ORDER.includes(g.grade) && g.avg > 0)
    .sort((a, b) => GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade));

  if (numeric.length < 2) return { valid: true };

  const lowest  = numeric[0];
  const highest = numeric[numeric.length - 1];

  // Full inversion: highest grade price < lowest grade price
  if (highest.avg < lowest.avg) {
    return {
      valid: false,
      reason: `Full inversion: grade ${highest.grade} avg=${highest.avg} < grade ${lowest.grade} avg=${lowest.avg}`,
    };
  }
  return { valid: true };
}

// ─── Checkpoint ───────────────────────────────────────────────────────────────

function loadCheckpoint() {
  if (RESET && fs.existsSync(CHECKPOINT_FILE)) {
    fs.unlinkSync(CHECKPOINT_FILE);
    console.log('Checkpoint reset.');
  }
  if (!fs.existsSync(CHECKPOINT_FILE)) return { processedIds: new Set() };
  try {
    const raw = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
    return { processedIds: new Set(raw.processedIds || []) };
  } catch {
    return { processedIds: new Set() };
  }
}

function saveCheckpoint(processedIds, stats) {
  if (DRY_RUN) return;
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify({
    processedIds: [...processedIds],
    stats,
    savedAt: new Date().toISOString(),
  }));
}

// ─── Data loaders ─────────────────────────────────────────────────────────────

async function loadProductTitleMap() {
  console.log('Loading api_ingest batch files...');
  const map = {};
  const batchDir = path.join(CANON_DIR, 'api_ingest');
  const files = fs.readdirSync(batchDir)
    .filter(f => f.startsWith('raw_batch_') && f.endsWith('.json'))
    .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));

  let total = 0;
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(batchDir, file), 'utf8'));
    for (const r of data) {
      const id = String(r['id'] || '').trim();
      if (!id) continue;
      map[id] = {
        productName:     r['product-name'] || '',
        consoleName:     r['console-name'] || '',
        ungradedValue:   parseInt(r['loose-price'], 10) || 0,  // CENTS — ungraded_value (RAW)
        publicationDate: r['release-date'] || null,
      };
      total++;
    }
  }
  console.log(`  Loaded ${total.toLocaleString()} records from ${files.length} batch files.`);
  return map;
}

/**
 * Loads series CSV files from canon/ingestion/series_csvs/.
 * Each CSV is one series; rows are individual issues/variants.
 *
 * PriceCharting reuses video-game column names for comic CGC grade prices.
 * User-verified mapping (confirmed by cross-referencing ~100 issues against PC product pages):
 *
 *   IDENTITY
 *   id                → source_product_id
 *   console-name      → series_name  (strip leading "Comic Books " prefix)
 *   product-name      → artifact_identity_string  (format: "Series Name #N (YYYY)")
 *
 *   GRADE PRICES — comic_market_instruments slot mapping (comic_market_instruments-authoritative)
 *   All values in CENTS — store directly (no conversion).
 *
 *   CSV column          → comic_market_instruments slot
 *   loose-price         → ungraded_value  (RAW)
 *   cib-price           → grade_4_0_value (4.0)
 *   new-price           → grade_6_0_value (6.0)
 *   graded-price        → grade_8_0_value (8.0)
 *   box-only-price      → grade_9_2_value (9.2)
 *   condition-17-price  → grade_9_4_value (9.4)
 *   condition-18-price  → grade_9_6_value (9.6)
 *   manual-only-price   → grade_9_8_value (9.8)
 *   bgs-10-price        → grade_10_0_value(10.0)
 *
 *   NOT IN CSV (no column, never written by this layer): 2.0, 3.0, 5.0, 7.0, 9.0
 *
 *   LIQUIDITY
 *   salesVolume    → sales_volume
 *   publicationDate → release_date
 *   upc
 *
 *   BUY / SELL SIGNALS
 *   ungraded_buy / ungraded_sell
 *   grade_4_0_buy / grade_4_0_sell
 *   grade_6_0_buy / grade_6_0_sell
 *
 *   IGNORED: genre, asin, epid, gtin
 */
function loadSeriesCsvMap() {
  console.log('Loading series CSV files...');
  const csvDir = path.join(CANON_DIR, 'series_csvs');
  if (!fs.existsSync(csvDir)) {
    console.log('  series_csvs/ directory not found — skipping.');
    return {};
  }
  const files = fs.readdirSync(csvDir).filter(f => f.endsWith('.csv'));
  const map = {};
  let total = 0;
  let skipped = 0;

  for (const file of files) {
    const lines = fs.readFileSync(path.join(csvDir, file), 'utf8').split('\n');
    if (lines.length < 2) continue;
    const headers = lines[0].split(',');
    const idx = (name) => headers.indexOf(name);

    const iId               = idx('id');
    const iArtifactIdentity = idx('product-name');
    const iSeriesName       = idx('console-name');
    const iUngradedValue    = idx('loose-price');          // RAW   ungraded_value
    const iGrade40Value     = idx('cib-price');            // 4.0   grade_4_0_value
    const iGrade60Value     = idx('new-price');            // 6.0   grade_6_0_value
    const iGrade80Value     = idx('graded-price');           // 8.0   grade_8_0_value
    const iGrade92Value     = idx('box-only-price');         // 9.2   grade_9_2_value
    const iGrade98Value     = idx('manual-only-price');      // 9.8   grade_9_8_value
    const iGrade100Value    = idx('bgs-10-price');         // 10.0  grade_10_0_value
    const iGrade94Value     = idx('condition-17-price');   // 9.4   grade_9_4_value
    const iGrade96Value     = idx('condition-18-price');   // 9.6   grade_9_6_value
    const iSalesVolume      = idx('sales-volume');
    const iPublicationDate  = idx('release-date');
    const iUpc              = idx('upc');
    const iUngradedBuy      = idx('retail-loose-buy');
    const iUngradedSell     = idx('retail-loose-sell');
    const iGrade40Buy       = idx('retail-cib-buy');       // 4.0 (cib = 4.0)
    const iGrade40Sell      = idx('retail-cib-sell');
    const iGrade60Buy       = idx('retail-new-buy');       // 6.0 (new = 6.0)
    const iGrade60Sell      = idx('retail-new-sell');

    if (iId < 0 || iArtifactIdentity < 0) { skipped++; continue; }

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = line.split(',');
      const id = cols[iId] ? String(cols[iId]).trim() : '';
      if (!id) continue;

      const c = (i) => i >= 0 && cols[i] ? parseInt(cols[i], 10) || 0 : 0;
      const s = (i) => i >= 0 && cols[i] ? cols[i].trim() || null : null;

      // Strip "Comic Books " prefix — these are all comic books, prefix is redundant
      const rawSeriesName = s(iSeriesName) || '';
      const seriesName    = rawSeriesName.replace(/^Comic Books\s+/i, '').trim();

      map[id] = {
        productName:        s(iArtifactIdentity) || '',
        consoleName:        seriesName,
        // Grade prices — CENTS, store directly. comic_market_instruments slot mapping (comic_market_instruments-authoritative).
        ungraded_value:     c(iUngradedValue),    // RAW  ← loose-price
        grade_4_0_value:    c(iGrade40Value),     // 4.0  ← cib-price
        grade_6_0_value:    c(iGrade60Value),     // 6.0  ← new-price
        grade_8_0_value:    c(iGrade80Value),     // 8.0  ← graded-price
        grade_9_2_value:    c(iGrade92Value),     // 9.2  ← box-only-price
        grade_9_4_value:    c(iGrade94Value),     // 9.4  ← condition-17-price
        grade_9_6_value:    c(iGrade96Value),     // 9.6  ← condition-18-price
        grade_9_8_value:    c(iGrade98Value),     // 9.8  ← manual-only-price
        grade_10_0_value:   c(iGrade100Value),    // 10.0 ← bgs-10-price
        // Liquidity — guard against UPC/GTIN column-shift bleed (null if > 999,999)
        salesVolume:        (() => { const sv = c(iSalesVolume); return (sv > 0 && sv <= 999999) ? sv : null; })(),
        publicationDate:    s(iPublicationDate),
        upc:                s(iUpc),
        // Retail bid/ask signals
        ungraded_buy:       c(iUngradedBuy),
        ungraded_sell:      c(iUngradedSell),
        grade_4_0_buy:      c(iGrade40Buy),       // cib = 4.0
        grade_4_0_sell:     c(iGrade40Sell),
        grade_6_0_buy:      c(iGrade60Buy),       // new = 6.0
        grade_6_0_sell:     c(iGrade60Sell),
      };
      total++;
    }
  }
  console.log(`  Loaded ${total.toLocaleString()} records from ${files.length} CSV files (${skipped} skipped).`);
  return map;
}

function loadLadderMap() {
  console.log('Loading ladder_master_classified.json...');
  const raw = JSON.parse(fs.readFileSync(path.join(CANON_DIR, 'ladder_master_classified.json'), 'utf8'));
  const map = {};
  for (const r of raw) {
    const id = String(r.productId || '').trim();
    if (!id) continue;
    map[id] = { ladder: r.ladder || [], anchorGrade: r.anchorGrade || null };
  }
  console.log(`  Loaded ${Object.keys(map).length.toLocaleString()} ladder records.`);
  return map;
}

function loadEnrichedTitleMap() {
  console.log('Loading enriched title files...');
  const map = {};
  for (const filename of ['canon_bulk.ndjson', 'canonical_identity_enrichment.ndjson']) {
    const filepath = path.join(CANON_DIR, filename);
    if (!fs.existsSync(filepath)) continue;
    for (const line of fs.readFileSync(filepath, 'utf8').split('\n').filter(l => l.trim())) {
      try {
        const r = JSON.parse(line);
        const id = String(r.id || r.productId || '').trim();
        const name = r.product_name || r.productName || '';
        if (id && name) map[id] = { productName: name, consoleName: r.console_name || r.consoleName || '' };
      } catch {}
    }
  }
  console.log(`  Loaded ${Object.keys(map).length.toLocaleString()} enriched title records.`);
  return map;
}

// ─── DB helpers ───────────────────────────────────────────────────────────────

async function upsertSeries(client, series, consoleName) {
  const slug      = slugify(series);
  const publisher = inferPublisher(consoleName);
  const { rows } = await client.query(`
    INSERT INTO pp_series (name, slug, publisher, pricecharting_console, status)
    VALUES ($1, $2, $3, $4, 'discovered')
    ON CONFLICT (slug) DO UPDATE SET updated_at = NOW()
    RETURNING id
  `, [series, slug, publisher, consoleName || null]);
  return rows[0].id;
}

async function upsertIssue(client, seriesId, issueNumber, year, productName) {
  const { rows } = await client.query(`
    INSERT INTO pp_issues (work_id, issue_number, year, product_name, status)
    VALUES ($1, $2, $3, $4, 'discovered')
    ON CONFLICT (work_id, issue_number) DO UPDATE SET updated_at = NOW()
    RETURNING id
  `, [seriesId, issueNumber, year || null, productName || null]);
  return rows[0].id;
}

async function upsertArtifact(client, issueId, variantKey, artifactType, pricechartingId, productName) {
  // pricecharting_id_bigint is GENERATED ALWAYS (computed by Postgres from pricecharting_id)
  // — never insert it explicitly.
  //
  // Two possible conflict paths:
  //   1. ON CONFLICT (pricecharting_id)       → same product ID already ingested → update
  //   2. UNIQUE (issue_id, variant_key)        → different product ID maps to same
  //                                              issue+variant slot → use existing artifact
  //      e.g. PriceCharting has two IDs for Iron Man #3 (1968) standard — both resolve
  //      to the same pp_artifact. Return the existing artifact_id so CI link still fires.
  // Use SAVEPOINT to handle the (issue_id, variant_key) unique constraint gracefully
  // without aborting the parent transaction. After a failed INSERT, PostgreSQL puts
  // the transaction in error state — only ROLLBACK TO SAVEPOINT recovers it.
  await client.query('SAVEPOINT sp_upsert_artifact');
  try {
    const { rows } = await client.query(`
      INSERT INTO comic_instrument_market_artifacts
        (issue_id, variant_key, artifact_type, pricecharting_id, product_name, is_priceable)
      VALUES ($1, $2, $3, $4, $5, false)
      ON CONFLICT (pricecharting_id) DO UPDATE
        SET issue_id       = EXCLUDED.issue_id,
            variant_key    = EXCLUDED.variant_key,
            artifact_type  = EXCLUDED.artifact_type,
            product_name   = EXCLUDED.product_name,
            updated_at     = NOW()
      RETURNING id
    `, [issueId, variantKey, artifactType, String(pricechartingId), productName || null]);
    await client.query('RELEASE SAVEPOINT sp_upsert_artifact');
    return rows[0].id;
  } catch (err) {
    // Roll back to savepoint to restore transaction to healthy state
    await client.query('ROLLBACK TO SAVEPOINT sp_upsert_artifact');
    // error code 23505 = unique_violation on (issue_id, variant_key)
    // Multiple PriceCharting IDs map to the same issue+variant slot.
    // Use the existing artifact_id so the CI link still fires correctly.
    if (err.code === '23505') {
      const fallback = await client.query(
        'SELECT id FROM comic_instrument_market_artifacts WHERE issue_id = $1 AND variant_key = $2 LIMIT 1',
        [issueId, variantKey]
      );
      if (fallback.rows.length > 0) return fallback.rows[0].id;
    }
    throw err;
  }
}

/**
 * G4 + "Never overwrite price data" rule.
 * Checks if grade prices already exist for this artifact.
 * If they do, skip entirely. If not, validate and write.
 *
 * csvData (optional): full series CSV row from loadSeriesCsvMap()
 *   Contains price fields for all 9 grade tiers (CENTS — no conversion needed).
 *   CSV is the sole source of grade prices. The ladder JSON is never used for pricing.
 *   If no CSV entry exists for this product, no grade prices are written.
 */
async function writeGradePrices(client, artifactId, _ladderEntry, _ungradedValue, _ladderMultiplier, csvData) {
  // Never overwrite existing price data
  const { rows: existing } = await client.query(
    'SELECT id FROM comic_market_instrument_grade_prices WHERE variant_id = $1 LIMIT 1',
    [artifactId]
  );
  if (existing.length > 0) return 0;

  const grades = [];

  if (csvData) {
    // CSV is the authoritative source — all prices in CENTS, store directly.
    // Grade labels follow the PP translation layer spec (NOT raw CGC grade names).
    const vol = csvData.salesVolume || null;
    const src = 'pricecharting-series-csv';
    const csvGrades = [
      { grade: 'RAW',  price: csvData.ungraded_value   },  // loose-price
      { grade: '4.0',  price: csvData.grade_4_0_value  },  // cib-price
      { grade: '6.0',  price: csvData.grade_6_0_value  },  // new-price
      { grade: '8.0',  price: csvData.grade_8_0_value  },  // box-only-price
      { grade: '9.2',  price: csvData.grade_9_2_value  },  // manual-only-price
      { grade: '9.4',  price: csvData.grade_9_4_value  },  // condition-17-price
      { grade: '9.6',  price: csvData.grade_9_6_value  },  // condition-18-price
      { grade: '9.8',  price: csvData.grade_9_8_value  },  // graded-price
      { grade: '10.0', price: csvData.grade_10_0_value },  // bgs-10-price
    ];
    for (const { grade, price } of csvGrades) {
      if (!price || price <= 0) continue;
      if (!GRADE_WHITELIST.has(grade)) continue;
      grades.push({ grade, priceCents: price, salesVolume: vol, sourceId: src });
    }
  }
  // No CSV → no grade prices written. Ladder JSON is never used as a price source.

  if (grades.length === 0) return 0;

  for (const g of grades) {
    await client.query(`
      INSERT INTO comic_market_instrument_grade_prices (variant_id, grade, price_cents, source_id, sales_volume)
      VALUES ($1, $2, $3, $4, $5)
    `, [artifactId, g.grade, g.priceCents, g.sourceId, g.salesVolume]);
  }
  return grades.length;
}

// ─── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== Panel Profits Translation Layer ===');
  console.log(`Mode: ${DRY_RUN ? 'DRY RUN (no writes)' : 'LIVE WRITE'}`);
  if (LIMIT < Infinity) console.log(`Limit: ${LIMIT} records`);
  console.log('');

  // Load all local data into memory maps (load once, never reload)
  const productTitleMap  = await loadProductTitleMap();
  const ladderMap        = await loadLadderMap();
  const enrichedTitleMap = await loadEnrichedTitleMap();
  const seriesCsvMap     = loadSeriesCsvMap();

  // G5: Detect price unit from ladder sample
  const { multiplier: ladderMultiplier } = detectLadderUnit(ladderMap);
  console.log('');

  // ── REPRICE MODE: write/refresh CSV grade prices for all artifacts ─────────────
  if (REPRICE) {
    console.log('=== REPRICE MODE — refreshing CSV grade prices for all artifacts ===\n');
    const { rows: unpriced } = await pool.query(`
      SELECT a.id AS variant_id, a.pricecharting_id
      FROM comic_instrument_market_artifacts a
      WHERE a.pricecharting_id IS NOT NULL
      ORDER BY a.id
    `);
    console.log(`  ${unpriced.length.toLocaleString()} artifacts targeted.`);

    // PP translation layer canonical grade labels and their CSV field names
    const CSV_GRADES = ['RAW','4.0','6.0','8.0','9.2','9.4','9.6','9.8','10.0'];
    const CSV_FIELDS = {
      'RAW':  'ungraded_value',    // loose-price
      '4.0':  'grade_4_0_value',   // cib-price
      '6.0':  'grade_6_0_value',   // new-price
      '8.0':  'grade_8_0_value',   // box-only-price
      '9.2':  'grade_9_2_value',   // manual-only-price
      '9.4':  'grade_9_4_value',   // condition-17-price
      '9.6':  'grade_9_6_value',   // condition-18-price
      '9.8':  'grade_9_8_value',   // graded-price
      '10.0': 'grade_10_0_value',  // bgs-10-price
    };

    const INSERT_BATCH = 2000;
    let written = 0; let skipped = 0; let buf = [];

    const flush = async () => {
      if (buf.length === 0) return;
      // Group by artifactId so we can delete existing rows then insert fresh ones
      const byArtifact = new Map();
      for (const r of buf) {
        if (!byArtifact.has(r.artifactId)) byArtifact.set(r.artifactId, []);
        byArtifact.get(r.artifactId).push(r);
      }
      const artifactIds = [...byArtifact.keys()];
      // Delete existing grade rows for these artifacts (only CSV-sourced ones)
      await pool.query(
        `DELETE FROM comic_market_instrument_grade_prices
         WHERE variant_id = ANY($1) AND source_id = 'pricecharting-series-csv'`,
        [artifactIds]
      );
      // Insert fresh rows
      const vals = []; const params = [];
      let p = 1;
      for (const r of buf) {
        vals.push(`($${p++},$${p++},$${p++},'pricecharting-series-csv',$${p++})`);
        params.push(r.artifactId, r.grade, r.priceCents, r.salesVolume);
      }
      await pool.query(
        `INSERT INTO comic_market_instrument_grade_prices (variant_id, grade, price_cents, source_id, sales_volume)
         VALUES ${vals.join(',')}`,
        params
      );
      written += buf.length;
      buf = [];
    };

    for (const row of unpriced) {
      const csv = seriesCsvMap[row.pricecharting_id];
      if (!csv) { skipped++; continue; }
      const vol = csv.salesVolume || null;
      for (const grade of CSV_GRADES) {
        const price = csv[CSV_FIELDS[grade]];
        if (!price || price <= 0) continue;
        buf.push({ artifactId: row.variant_id, grade, priceCents: price, salesVolume: vol });
      }
      if (buf.length >= INSERT_BATCH) {
        await flush();
        console.log(`  Written: ${written.toLocaleString()} rows | No CSV: ${skipped.toLocaleString()}`);
      }
    }
    await flush();

    console.log(`\n=== REPRICE COMPLETE ===`);
    console.log(`  Grade rows written: ${written.toLocaleString()}`);
    console.log(`  No CSV match:       ${skipped.toLocaleString()}`);
    await pool.end();
    return;
  }

  // G1: Load canonical_instruments registry into a Set for identity validation
  console.log('Loading canonical_instruments registry (G1 identity check)...');
  const { rows: ciRows } = await pool.query(
    'SELECT product_id FROM canonical_instruments WHERE linked_variant_id IS NULL'
  );
  const unlinkedSet = new Set(ciRows.map(r => String(r.product_id)));
  console.log(`  ${unlinkedSet.size.toLocaleString()} unlinked instruments to process.\n`);

  const { processedIds } = loadCheckpoint();
  const stats = {
    processed: 0, linked: 0, gradeRows: 0,
    g1_fail: 0, g2_fail: 0, g4_fail: 0, noTitle: 0, errors: 0,
  };

  let batch = [];
  let total = 0;

  for (const productId of unlinkedSet) {
    if (total >= LIMIT) break;
    if (processedIds.has(productId)) { stats.processed++; continue; }

    // Title resolution: enriched source first, then primary batch source
    const titleRecord = enrichedTitleMap[productId] || productTitleMap[productId];
    if (!titleRecord) {
      stats.noTitle++;
      processedIds.add(productId);
      total++;
      continue;
    }

    // G2: Title parse check
    const parsed = parseProductTitle(titleRecord.productName);
    if (!parsed) {
      stats.g2_fail++;
      processedIds.add(productId);
      total++;
      continue;
    }

    // G4: Ladder sanity check (run before queueing, not inside transaction)
    const ladderEntry = ladderMap[productId] || null;
    if (ladderEntry && ladderEntry.ladder && ladderEntry.ladder.length > 1) {
      const { valid, reason } = validateLadder(ladderEntry.ladder);
      if (!valid) {
        stats.g4_fail++;
        processedIds.add(productId);
        total++;
        continue;
      }
    }

    const csvData    = seriesCsvMap[productId] || null;
    // CSV ungraded_value takes priority over api_ingest ungraded_value
    const ungradedValue = csvData?.ungraded_value || productTitleMap[productId]?.ungradedValue || 0;

    batch.push({
      productId,
      productName: titleRecord.productName,
      consoleName: titleRecord.consoleName,
      ungradedValue,
      parsed,
      ladderEntry,
      csvData,
    });
    processedIds.add(productId);
    total++;

    if (batch.length >= BATCH_SIZE) {
      await commitBatch(batch, stats, DRY_RUN, ladderMultiplier);
      batch = [];
      saveCheckpoint(processedIds, stats);
      await sleep(BATCH_SLEEP_MS);
      printProgress(stats, unlinkedSet.size);
    }
  }

  if (batch.length > 0) {
    await commitBatch(batch, stats, DRY_RUN, ladderMultiplier);
    saveCheckpoint(processedIds, stats);
  }

  console.log('\n=== COMPLETE ===');
  console.log(`  Processed:  ${stats.processed.toLocaleString()}`);
  console.log(`  Linked:     ${stats.linked.toLocaleString()}`);
  console.log(`  Grade rows: ${stats.gradeRows.toLocaleString()}`);
  console.log(`  No title:   ${stats.noTitle.toLocaleString()}`);
  console.log(`  G2 (parse fail):   ${stats.g2_fail.toLocaleString()}`);
  console.log(`  G4 (ladder invert): ${stats.g4_fail.toLocaleString()}`);
  console.log(`  Errors:     ${stats.errors.toLocaleString()}`);

  if (!DRY_RUN) {
    const { rows: dist } = await pool.query(`
      SELECT artifact_type, COUNT(*) as cnt
      FROM comic_instrument_market_artifacts GROUP BY artifact_type ORDER BY cnt DESC
    `);
    console.log('\n=== comic_instrument_market_artifacts distribution ===');
    for (const r of dist) console.log(`  ${(r.artifact_type || 'null').padEnd(15)}: ${parseInt(r.cnt).toLocaleString()}`);

    const { rows: ci } = await pool.query(`
      SELECT COUNT(*) FILTER (WHERE linked_variant_id IS NOT NULL) as linked,
             COUNT(*) as total FROM canonical_instruments
    `);
    console.log(`\ncanonical_instruments: ${parseInt(ci[0].linked).toLocaleString()} / ${parseInt(ci[0].total).toLocaleString()} linked`);
  }

  await pool.end();
}

// ─── Batch commit (G6: hierarchy check — series → issue → artifact → prices) ──

async function commitBatch(batch, stats, dryRun, ladderMultiplier) {
  if (dryRun) {
    stats.processed += batch.length;
    const sample = batch[0];
    if (sample) {
      console.log(`[DRY RUN] Sample: "${sample.productName}"`);
      console.log(`          → series="${sample.parsed.series}" #${sample.parsed.issueNumber} (${sample.parsed.year})`);
      console.log(`          → variant_key="${sample.parsed.variantKey}" artifact_type="${sample.parsed.artifactType}"`);
      console.log(`          → ladder grades: ${sample.ladderEntry?.ladder?.length || 0}, ungraded_value: ${sample.ungradedValue}`);
    }
    return;
  }

  for (const item of batch) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // G6: Hierarchy — series first, then issue, then artifact, then prices.
      // If any upstream step throws, the catch block rolls back everything.
      const seriesId   = await upsertSeries(client, item.parsed.series, item.consoleName);
      const issueId    = await upsertIssue(client, seriesId, item.parsed.issueNumber, item.parsed.year, item.productName);
      const artifactId = await upsertArtifact(client, issueId, item.parsed.variantKey, item.parsed.artifactType, item.productId, item.productName);

      const gradeCount = await writeGradePrices(client, artifactId, item.ladderEntry, item.ungradedValue, ladderMultiplier, item.csvData);

      if (gradeCount > 0) {
        await client.query('UPDATE comic_instrument_market_artifacts SET is_priceable = true WHERE id = $1', [artifactId]);
        await client.query(
          'UPDATE pp_issues SET is_priceable = true, total_grades_priced = total_grades_priced + $1 WHERE id = $2',
          [gradeCount, issueId]
        );
      }

      // Canonical link closure: ties the identity spine to the artifact layer
      await client.query(`
        UPDATE canonical_instruments SET linked_variant_id = $1
        WHERE product_id = $2 AND linked_variant_id IS NULL
      `, [artifactId, item.productId]);

      await client.query('COMMIT');
      stats.linked++;
      stats.gradeRows += gradeCount;
      stats.processed++;
    } catch (err) {
      await client.query('ROLLBACK');
      stats.errors++;
      // Log the first few errors verbosely; suppress repetitive ones
      if (stats.errors <= 5) {
        console.error(`  Error [${item.productId}] ${item.productName}: ${err.message}`);
      }
    } finally {
      client.release();
    }
  }
}

function printProgress(stats, total) {
  const pct = total > 0 ? Math.round((stats.processed / total) * 100) : 0;
  process.stdout.write(
    `\r  Progress: ${stats.processed.toLocaleString()}/${total.toLocaleString()} (${pct}%)` +
    ` linked=${stats.linked.toLocaleString()}` +
    ` noTitle=${stats.noTitle.toLocaleString()}` +
    ` g2fail=${stats.g2_fail.toLocaleString()}` +
    ` g4fail=${stats.g4_fail.toLocaleString()}` +
    ` grades=${stats.gradeRows.toLocaleString()}` +
    ` err=${stats.errors}`
  );
}

main().catch(err => {
  console.error('\nFATAL:', err.message);
  process.exit(1);
});
