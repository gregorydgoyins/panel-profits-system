#!/usr/bin/env node

/**
 * UI TRUTH AUDIT
 * Read-only, deterministic, CI-safe
 * Node 20 + ts-node/esm compatible
 */

import process from "node:process";

/* ----------------------------- CLI FLAGS ----------------------------- */

const args = process.argv.slice(2);
const sinceFlagIndex = args.indexOf("--since");

let sinceDays: number | null = null;

if (sinceFlagIndex !== -1) {
  const value = args[sinceFlagIndex + 1];
  if (!value || isNaN(Number(value))) {
    console.error("Invalid --since value (expected number of days)");
    process.exit(1);
  }
  sinceDays = Number(value);
}

const sinceISO =
  sinceDays !== null
    ? new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000).toISOString()
    : null;

/* ----------------------------- HELPERS ----------------------------- */

function fail(message: string): never {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function ok(message: string) {
  console.log(`OK: ${message}`);
}

/* ----------------------------- MAIN ----------------------------- */

(async function run() {
  console.log("UI TRUTH AUDIT");
  console.log("---------------------");

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    fail("Missing Supabase credentials");
  }

  // 🔑 CRITICAL FIX:
  // Lazy-load Supabase to avoid ESM/CJS loader cycle
  const { createClient } = await import("@supabase/supabase-js");

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });

  /* ----------------------------- AUDITS ----------------------------- */

  // LIVE VIEW
  {
    const { data, count, error } = await supabase
      .from("asset_current_prices")
      .select(
        "id, asset_id, grade, grading_company, price_confidence, synthesized_at",
        { count: "exact" }
      )
      .limit(1);

    if (error) fail(`asset_current_prices read failed: ${error.message}`);
    if (!count || count === 0) fail("No rows in asset_current_prices");

    const row = data![0];
    if (
      row.price_confidence == null ||
      row.price_confidence < 0 ||
      row.price_confidence > 1
    ) {
      fail("Invalid price_confidence value");
    }

    ok("LIVE_VIEW");
  }

  // HISTORICAL REPLAY
  if (sinceISO) {
    const { data, error } = await supabase
      .from("oracle_confidence_snapshots")
      .select("asset_id, confidence, captured_at")
      .gte("captured_at", sinceISO)
      .limit(5);

    if (error)
      fail(`oracle_confidence_snapshots read failed: ${error.message}`);
    if (!data || data.length === 0)
      fail("No historical confidence snapshots");

    for (const snap of data) {
      if (snap.confidence < 0 || snap.confidence > 1) {
        fail("Historical confidence out of bounds");
      }
    }

    ok(`HISTORICAL_REPLAY (since ${sinceDays}d)`);
  } else {
    ok("HISTORICAL_REPLAY (skipped)");
  }

  // LINEAGE
  {
    const { data, error } = await supabase
      .from("asset_current_prices")
      .select("id, source_observation_ids")
      .not("source_observation_ids", "is", null)
      .limit(5);

    if (error) fail(`Lineage read failed: ${error.message}`);
    if (!data || data.length === 0) fail("No lineage data found");

    for (const row of data) {
      if (
        !Array.isArray(row.source_observation_ids) ||
        row.source_observation_ids.length === 0
      ) {
        fail("Invalid lineage reference");
      }
    }

    ok("LINEAGE");
  }

  // ALERTS
  {
    const { error } = await supabase
      .from("oracle_alerts")
      .select("id, alert_type, severity, created_at")
      .limit(5);

    if (error) fail(`oracle_alerts read failed: ${error.message}`);
    ok("ALERTS");
  }

  // UI CONTRACT + CACHE
  {
    const { data: contracts, error: cErr } = await supabase
      .from("ui_price_contracts")
      .select("*")
      .limit(1);

    if (cErr) fail(`ui_price_contracts read failed: ${cErr.message}`);
    if (!contracts || contracts.length === 0)
      fail("No ui_price_contracts rows");

    const { error: cacheErr } = await supabase
      .from("ui_price_contract_cache")
      .select("*")
      .limit(1);

    if (cacheErr)
      fail(`ui_price_contract_cache read failed: ${cacheErr.message}`);

    ok("UI_CACHE");
  }

  console.log("\nUI TRUTH AUDIT PASSED");
  process.exit(0);
})().catch((err) => {
  console.error("\nUI TRUTH AUDIT — FATAL");
  console.error(err instanceof Error ? err.stack : err);
  process.exit(1);
});
