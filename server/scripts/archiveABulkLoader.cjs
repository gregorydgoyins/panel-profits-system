"use strict";

// HARD FREEZE — this loader produced corrupted grade prices (source: pricecharting-archive-a)
// Grade labels were misassigned — 9.8 sell prices stored against 6.0 grade slots.
// Running this script again will corrupt the database. It is permanently disabled.
process.exit(0);

/**
 * DEPRECATED — superseded by ppTranslationLayer.cjs
 *
 * This script targeted `pf_products`, a table that does not exist in the Panel Profits
 * schema. It silently wrote nothing. The pipeline is dead.
 *
 * Use ppTranslationLayer.cjs instead:
 *   - Correct target tables: pp_series → pp_issues → comic_instrument_market_artifacts → comic_market_instrument_grade_prices
 *   - Six guards: identity, title parse, uniqueness, ladder sanity, unit detection, hierarchy
 *   - Resumable checkpoint, dry-run mode, full coverage of 156k canonical_instruments
 *
 * node server/scripts/ppTranslationLayer.cjs [--dry-run] [--reset-checkpoint] [--limit=N]
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * Archive A Bulk Loader — Flat Mode (ORIGINAL DESCRIPTION, FOR REFERENCE ONLY)
 *
 * Input:  ladder_master_classified.json  (64k product objects from Linode)
 *         canonical_identity_enrichment.ndjson  (titles + cover URLs)
 *         canon_bulk.ndjson  (CSV backup titles)
 *
 * Output: pf_products  — one row per productId, flat, no hierarchy
 *
 * Flags:
 *   --dry-run                Skip DB writes. Print sample row + projected skip breakdown.
 *   --since-checkpoint-reset Reset progress checkpoint and start from record 0.
 */

const fs   = require("fs");
const path = require("path");
const { Pool } = require("pg");

// ── Paths ─────────────────────────────────────────────────────────────────────

const ROOT             = path.join(__dirname, "../../canon/ingestion");
const LADDER_FILE      = path.join(ROOT, "ladder_master_classified.json");
const ENRICHMENT_FILE  = path.join(ROOT, "canonical_identity_enrichment.ndjson");
const CSV_BULK_FILE    = path.join(ROOT, "canon_bulk.ndjson");
const SUMMARY_FILE     = path.join(ROOT, "archive_loader_run_summary.json");
const CHECKPOINT_FILE  = path.join(ROOT, ".loader_checkpoint.json");

const BATCH_SIZE = 200;

// ── DB ────────────────────────────────────────────────────────────────────────

const connStr = process.env.SUPABASE_POOLER_URL;
if (!connStr) { console.error("FATAL: SUPABASE_POOLER_URL not set"); process.exit(1); }
const connHost = new URL(connStr).hostname;
console.log("[LOADER] DB host:", connHost);
if (!connHost.includes("supabase")) {
  console.error("FATAL: DB host is not Supabase:", connHost);
  process.exit(1);
}

const pool = new Pool({ connectionString: connStr, ssl: { rejectUnauthorized: false }, max: 5 });

// ── Checkpoint ────────────────────────────────────────────────────────────────

function loadCheckpoint() {
  if (fs.existsSync(CHECKPOINT_FILE)) {
    try {
      const c = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, "utf8"));
      return { lastIndex: typeof c.lastIndex === "number" ? c.lastIndex : -1 };
    } catch { /* ignore corrupt checkpoint */ }
  }
  return { lastIndex: -1 };
}

function saveCheckpoint(lastIndex) {
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify({ lastIndex, saved_at: new Date().toISOString() }, null, 2));
}

// ── Identity map ──────────────────────────────────────────────────────────────

function loadIdentityMap() {
  const map = new Map();

  if (fs.existsSync(CSV_BULK_FILE)) {
    let n = 0;
    for (const line of fs.readFileSync(CSV_BULK_FILE, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const r = JSON.parse(line);
        const id = r.id || r.productId;
        if (id) { map.set(String(id), { title: r.product_name || r.productName || null, coverUrl: null }); n++; }
      } catch {}
    }
    console.log("[LOADER] CSV bulk loaded:", n, "records");
  }

  if (fs.existsSync(ENRICHMENT_FILE)) {
    let n = 0;
    for (const line of fs.readFileSync(ENRICHMENT_FILE, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const r = JSON.parse(line);
        if (r.productId) {
          map.set(String(r.productId), {
            title:    r.productName || null,
            coverUrl: r.imageUrl    || null,
          });
          n++;
        }
      } catch {}
    }
    console.log("[LOADER] Enrichment NDJSON loaded:", n, "records");
  }

  return map;
}

// ── Row builder ───────────────────────────────────────────────────────────────

function buildRow(rec, identity) {
  const anchor = rec.anchorGrade;
  const ladderEntry = anchor && rec.ladder
    ? rec.ladder.find(g => g.grade === anchor)
    : (rec.ladder && rec.ladder[0]) || null;

  const liqEntry = anchor && rec.liquidity && rec.liquidity.ladder
    ? rec.liquidity.ladder.find(g => g.grade === anchor)
    : null;

  return {
    product_id:      String(rec.productId),
    title:           identity ? identity.title : null,
    ladder_json:     JSON.stringify(rec.ladder || []),
    buy_price:       ladderEntry && ladderEntry.buy  != null ? ladderEntry.buy  : null,
    sell_price:      ladderEntry && ladderEntry.sell != null ? ladderEntry.sell : null,
    avg_price:       ladderEntry && ladderEntry.avg  != null ? ladderEntry.avg  : null,
    liquidity_score: liqEntry   && liqEntry.liquidityScore != null ? liqEntry.liquidityScore : null,
    annual_turnover: ladderEntry && ladderEntry.salesPerYear != null ? ladderEntry.salesPerYear : null,
    cover_url:       identity ? identity.coverUrl : null,
    raw_json:        JSON.stringify(rec),
  };
}

// ── Per-record skip analysis ──────────────────────────────────────────────────

function analyzeRecord(rec, identity) {
  if (!rec.productId)                       return "skipped_no_product_id";
  if (!rec.ladder || rec.ladder.length === 0) return "skipped_no_ladder";

  const anchor = rec.anchorGrade;
  const ladderEntry = anchor && rec.ladder
    ? rec.ladder.find(g => g.grade === anchor)
    : (rec.ladder && rec.ladder[0]) || null;

  if (!ladderEntry || ladderEntry.avg == null) return "skipped_no_avg";
  if (!identity)                              return "skipped_no_identity";
  if (!identity.title)                        return "skipped_no_title";

  return "ok";
}

// ── Batch insert ──────────────────────────────────────────────────────────────

async function insertBatch(client, rows) {
  if (rows.length === 0) return 0;

  const vals   = [];
  const params = [];
  let   p = 1;

  for (const r of rows) {
    vals.push(`($${p},$${p+1},$${p+2}::jsonb,$${p+3},$${p+4},$${p+5},$${p+6},$${p+7},$${p+8},$${p+9}::jsonb)`);
    params.push(
      r.product_id, r.title, r.ladder_json,
      r.buy_price, r.sell_price, r.avg_price,
      r.liquidity_score, r.annual_turnover,
      r.cover_url, r.raw_json
    );
    p += 10;
  }

  const sql = `
    INSERT INTO pf_products
      (product_id, title, ladder_json, buy_price, sell_price, avg_price,
       liquidity_score, annual_turnover, cover_url, raw_json)
    VALUES ${vals.join(",")}
    ON CONFLICT (product_id) DO NOTHING
  `;

  const res = await client.query(sql, params);
  return res.rowCount;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const args              = process.argv.slice(2);
  const dryRun            = args.includes("--dry-run");
  const resetCheckpoint   = args.includes("--since-checkpoint-reset");

  console.log("\n" + "=".repeat(70));
  console.log("  ARCHIVE A BULK LOADER — FLAT MODE");
  console.log("  Mode:", dryRun ? "DRY RUN" : "LIVE");
  if (resetCheckpoint) console.log("  Checkpoint: RESET (starting from record 0)");
  console.log("=".repeat(70) + "\n");

  if (!fs.existsSync(LADDER_FILE)) {
    console.error("[LOADER] FATAL: ladder file not found:", LADDER_FILE);
    process.exit(1);
  }

  console.log("[LOADER] Loading identity map...");
  const identityMap = loadIdentityMap();
  console.log("[LOADER] Identity map size:", identityMap.size);

  console.log("[LOADER] Loading ladder...");
  const ladder = JSON.parse(fs.readFileSync(LADDER_FILE, "utf8"));
  console.log("[LOADER] Ladder records:", ladder.length);

  // ── Checkpoint ─────────────────────────────────────────────────────────────

  const { lastIndex } = resetCheckpoint ? { lastIndex: -1 } : loadCheckpoint();
  const startIndex = lastIndex + 1;
  if (startIndex > 0 && !dryRun)
    console.log(`[LOADER] Resuming from record ${startIndex} (checkpoint: ${lastIndex})`);

  // ── Skip counters ──────────────────────────────────────────────────────────

  const skipCounts = {
    skipped_no_product_id: 0,
    skipped_no_ladder:     0,
    skipped_no_avg:        0,
    skipped_no_identity:   0,
    skipped_no_title:      0,
    skipped_conflict:      0,
  };

  // ── Dry run ────────────────────────────────────────────────────────────────

  if (dryRun) {
    console.log("[LOADER] DRY RUN — scanning all records for skip breakdown...\n");

    let okCount = 0;
    for (const rec of ladder) {
      const identity = identityMap.get(String(rec.productId));
      const result   = analyzeRecord(rec, identity);
      if (result === "ok") okCount++;
      else skipCounts[result] = (skipCounts[result] || 0) + 1;
    }

    const firstOk = ladder.find(rec => {
      const id = identityMap.get(String(rec.productId));
      return analyzeRecord(rec, id) === "ok";
    });
    if (firstOk) {
      const sampleRow = buildRow(firstOk, identityMap.get(String(firstOk.productId)));
      console.log("[LOADER] Sample row (first passing record):");
      console.log(JSON.stringify(sampleRow, null, 2));
    }

    const summary = {
      run_at:                 new Date().toISOString(),
      mode:                   "dry-run",
      ladder_total:           ladder.length,
      total_processed:        ladder.length,
      would_insert:           okCount,
      skipped_no_product_id:  skipCounts.skipped_no_product_id,
      skipped_no_ladder:      skipCounts.skipped_no_ladder,
      skipped_no_avg:         skipCounts.skipped_no_avg,
      skipped_no_identity:    skipCounts.skipped_no_identity,
      skipped_no_title:       skipCounts.skipped_no_title,
      identity_map_size:      identityMap.size,
    };

    fs.writeFileSync(SUMMARY_FILE, JSON.stringify(summary, null, 2));
    console.log("\n[LOADER] Summary:\n" + JSON.stringify(summary, null, 2));
    process.exit(0);
  }

  // ── Live run ───────────────────────────────────────────────────────────────

  let inserted  = 0;
  let attempted = 0;
  let lastSavedIndex = lastIndex;

  for (let i = startIndex; i < ladder.length; i += BATCH_SIZE) {
    const batch = ladder.slice(i, i + BATCH_SIZE);

    const rows = [];
    for (const rec of batch) {
      const identity = identityMap.get(String(rec.productId));
      const result   = analyzeRecord(rec, identity);
      if (result !== "ok") {
        skipCounts[result] = (skipCounts[result] || 0) + 1;
        continue;
      }
      rows.push(buildRow(rec, identity));
    }

    attempted += rows.length;

    if (rows.length > 0) {
      const client = await pool.connect();
      try {
        const n = await insertBatch(client, rows);
        inserted               += n;
        skipCounts.skipped_conflict += (rows.length - n);
      } catch (err) {
        console.error("[LOADER] Batch error at index", i, ":", err.message);
      } finally {
        client.release();
      }
    }

    lastSavedIndex = i + batch.length - 1;

    if (i % (BATCH_SIZE * 20) === 0) {
      saveCheckpoint(lastSavedIndex);
      console.log(`[LOADER] ${lastSavedIndex + 1} / ${ladder.length} processed | ${inserted} inserted | ${Object.values(skipCounts).reduce((a,b)=>a+b,0)} skipped`);
    }
  }

  saveCheckpoint(ladder.length - 1);

  console.log("\n" + "=".repeat(70));
  console.log("  ARCHIVE A BULK LOADER COMPLETE");
  console.log("=".repeat(70));

  const summary = {
    run_at:                 new Date().toISOString(),
    mode:                   "live",
    ladder_total:           ladder.length,
    total_processed:        ladder.length - startIndex,
    started_from_index:     startIndex,
    inserted_variants:      inserted,
    attempted_inserts:      attempted,
    skipped_no_product_id:  skipCounts.skipped_no_product_id,
    skipped_no_ladder:      skipCounts.skipped_no_ladder,
    skipped_no_avg:         skipCounts.skipped_no_avg,
    skipped_no_identity:    skipCounts.skipped_no_identity,
    skipped_no_title:       skipCounts.skipped_no_title,
    skipped_conflict:       skipCounts.skipped_conflict,
    identity_map_size:      identityMap.size,
  };

  fs.writeFileSync(SUMMARY_FILE, JSON.stringify(summary, null, 2));
  console.log("\n[LOADER] Summary:\n" + JSON.stringify(summary, null, 2));

  await pool.end();
  process.exit(0);
}

main().catch(err => {
  console.error("[LOADER] Fatal:", err);
  process.exit(1);
});
