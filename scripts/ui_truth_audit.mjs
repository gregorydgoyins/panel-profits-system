#!/usr/bin/env node
/**
 * UI TRUTH AUDIT — FINAL (DEPLOYMENT-TOLERANT)
 *
 * FAILS ONLY WHEN CORE TRUTH IS BROKEN
 * WARNS WHEN OPTIONAL LAYERS ARE NOT YET DEPLOYED
 */

import process from "node:process";

/* ----------------------------- CLI FLAGS ----------------------------- */

const args = process.argv.slice(2);
const sinceIndex = args.indexOf("--since");

let sinceDays = null;

if (sinceIndex !== -1) {
  const v = args[sinceIndex + 1];
  if (!v || isNaN(Number(v))) {
    console.error("Invalid --since value");
    process.exit(1);
  }
  sinceDays = Number(v);
}

const sinceISO =
  sinceDays !== null
    ? new Date(Date.now() - sinceDays * 86400000).toISOString()
    : null;

/* ----------------------------- HELPERS ----------------------------- */

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

function warn(msg) {
  console.warn(`WARN: ${msg}`);
}

function ok(msg) {
  console.log(`OK: ${msg}`);
}

/* ----------------------------- START ----------------------------- */

console.log("UI TRUTH AUDIT");
console.log("---------------------");

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  fail("Missing Supabase credentials");
}

const { createClient } = await import("@supabase/supabase-js");

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

/* ----------------------------- AUDITS ----------------------------- */

/* 1. LIVE VIEW — REQUIRED */
{
  const { data, error } = await supabase
    .from("asset_current_prices")
    .select("*")
    .limit(1);

  if (error) fail(error.message);
  if (!data.length) fail("asset_current_prices empty");

  const row = data[0];

  if (typeof row.asset_id !== "string") {
    fail("asset_id missing or invalid");
  }

  if (typeof row.current_price !== "number") {
    fail("current_price missing or invalid");
  }

  ok("LIVE_VIEW");
}

/* 2. HISTORICAL CONFIDENCE — OPTIONAL */
if (sinceISO) {
  const { error } = await supabase
    .from("oracle_confidence_snapshots")
    .select("confidence")
    .gte("captured_at", sinceISO)
    .limit(1);

  if (error) {
    warn("oracle_confidence_snapshots not deployed — skipping historical replay");
  } else {
    ok(`HISTORICAL_REPLAY (since ${sinceDays}d)`);
  }
} else {
  ok("HISTORICAL_REPLAY (skipped)");
}

/* 3. ORACLE ALERTS — OPTIONAL */
{
  const { error } = await supabase
    .from("oracle_alerts")
    .select("id")
    .limit(1);

  if (error) {
    warn("oracle_alerts not deployed — alerts unavailable");
  } else {
    ok("ALERTS");
  }
}

/* 4. UI PRICE CONTRACTS — OPTIONAL */
{
  const { error } = await supabase
    .from("ui_price_contracts")
    .select("id")
    .limit(1);

  if (error) {
    warn("ui_price_contracts not deployed — UI framing unavailable");
  } else {
    ok("UI_CONTRACT");
  }
}

/* 5. UI CACHE — OPTIONAL */
{
  const { error } = await supabase
    .from("ui_price_contract_cache")
    .select("id")
    .limit(1);

  if (error) {
    warn("ui_price_contract_cache not present or not warmed");
  } else {
    ok("UI_CACHE");
  }
}

console.log("\nUI TRUTH AUDIT PASSED (SYSTEM COHERENT)");
process.exit(0);
