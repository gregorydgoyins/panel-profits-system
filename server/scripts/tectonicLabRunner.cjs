"use strict";
const { Pool } = require("pg");
const fs       = require("fs");
const path     = require("path");

const TOTAL      = 500;
const BATCH_SIZE = 10;
const CSV_FILE   = path.join(__dirname, "../../canon/diagnostics/tectonic_lab_500.csv");
const LOG_FILE   = path.join(__dirname, "../../canon/diagnostics/tectonic_lab_500.log");

fs.mkdirSync(path.dirname(CSV_FILE), { recursive: true });
if (fs.existsSync(LOG_FILE)) fs.unlinkSync(LOG_FILE);

const pool = new Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

const log = (...args) => {
  const line = args.join(" ");
  process.stdout.write(line + "\n");
  fs.appendFileSync(LOG_FILE, line + "\n");
};

async function runBatch(n) {
  const client = await pool.connect();
  await client.query("SET default_transaction_read_only = off");
  const rows = [];
  for (let i = 0; i < n; i++) {
    await client.query("SELECT * FROM run_market_tick()");
    const s = await client.query(`
      SELECT tick, ce50_last, regime, market_regime_4state,
             drawdown, regime_vol,
             stress_index, tectonic_tier, panic_duration_ticks,
             titan_overlay_active, titan_overlay_tier,
             titan_overlay_ticks_remaining, titan_overlay_total_duration,
             scar_vol_adjustment, scar_elasticity_adjustment, scar_spread_adjustment
      FROM market_state WHERE id = 1
    `);
    rows.push(s.rows[0]);
  }
  client.release();
  return rows;
}

async function getTitanEvents(sinceTickStart) {
  const client = await pool.connect();
  const r = await client.query(
    `SELECT titan_tier, tick_at_trigger, drawdown_at_trigger,
            stress_index_at_trigger, overlay_duration_ticks, intervention_type
     FROM titan_events
     WHERE tick_at_trigger >= $1
     ORDER BY tick_at_trigger`,
    [sinceTickStart]
  );
  client.release();
  return r.rows;
}

function f(v, d = 4) { return v != null ? parseFloat(v).toFixed(d) : "—"; }

const TIER_LABEL = ["T0 Equilibrium", "T1 SurfaceTremor", "T2 FaultTension",
                    "T3 StructShear", "T4 SeismicEvent", "T5 RegCollapse", "T6 SystCrisis"];

function analyse(rows, titanEvents, startTick) {
  const n = rows.length;
  if (n === 0) return;

  // Core series
  const ce50       = rows.map(r => parseFloat(r.ce50_last));
  const stress     = rows.map(r => parseFloat(r.stress_index));
  const drawdown   = rows.map(r => parseFloat(r.drawdown));
  const tiers      = rows.map(r => parseInt(r.tectonic_tier));
  const panicTicks = rows.map(r => parseInt(r.panic_duration_ticks));

  const mean  = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
  const std   = arr => { const m = mean(arr); return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / arr.length); };

  // StressIndex behaviour
  const sMin = Math.min(...stress), sMax = Math.max(...stress);
  const sMean = mean(stress), sStd = std(stress);
  let sRatchet = 0, sOscillate = 0;
  for (let i = 1; i < stress.length; i++) {
    if (stress[i] > stress[i - 1] + 0.002) sRatchet++;
    else if (stress[i] < stress[i - 1] - 0.002) sOscillate++;
  }
  const stressBehaviour = sRatchet > sOscillate * 2 ? "RATCHETING ⚠" : sOscillate > sRatchet * 2 ? "OSCILLATING ✓" : "MIXED ✓";

  // Tier distribution
  const tierCounts = Array(7).fill(0);
  tiers.forEach(t => tierCounts[t]++);

  // Tier transitions (count changes)
  let tierJumps = 0, tierMaxJump = 0;
  for (let i = 1; i < tiers.length; i++) {
    const jump = Math.abs(tiers[i] - tiers[i - 1]);
    if (jump > 0) { tierJumps++; tierMaxJump = Math.max(tierMaxJump, jump); }
  }

  // Drawdown stats
  const ddMin = Math.min(...drawdown) * 100;
  const ddMax = Math.max(...drawdown) * 100;

  // CE50 path
  const ce50First = ce50[0], ce50Last = ce50[n - 1];
  const netPct = (ce50Last - ce50First) / ce50First * 100;
  let peak = ce50[0], maxDraw = 0;
  for (const v of ce50) { if (v > peak) peak = v; const dd = (peak - v) / peak * 100; if (dd > maxDraw) maxDraw = dd; }

  // Overlay tracking
  const overlayActive = rows.filter(r => r.titan_overlay_active);
  const overlayTicks = overlayActive.length;

  // Scars
  const finalScars = {
    vol:  parseFloat(rows[n - 1].scar_vol_adjustment),
    elast: parseFloat(rows[n - 1].scar_elasticity_adjustment),
    spread: parseFloat(rows[n - 1].scar_spread_adjustment),
  };
  const initScars = {
    vol:   parseFloat(rows[0].scar_vol_adjustment),
    elast: parseFloat(rows[0].scar_elasticity_adjustment),
    spread: parseFloat(rows[0].scar_spread_adjustment),
  };

  // Regime phase split
  const calmCount     = rows.filter(r => r.regime === "CALM").length;
  const volatileCount = rows.filter(r => r.regime === "VOLATILE").length;
  const panicCount    = rows.filter(r => r.market_regime_4state === "PANIC").length;

  log("");
  log("═══════════════════════════════════════════════════════════════");
  log("  TECTONIC LAB RUN — CYCLE ANALYSIS");
  log(`  ${n} ticks  |  tick #${startTick} → #${rows[n-1].tick}`);
  log("═══════════════════════════════════════════════════════════════");
  log("");

  log("── CE50 PRICE PATH ──────────────────────────────────────────");
  log(`  Open:        ${f(ce50First, 2)}`);
  log(`  Close:       ${f(ce50Last, 2)}`);
  log(`  Net return:  ${netPct >= 0 ? "+" : ""}${netPct.toFixed(2)}%`);
  log(`  In-run peak drawdown: ${maxDraw.toFixed(2)}%`);
  log(`  Drawdown range: ${ddMin.toFixed(2)}% → ${ddMax.toFixed(2)}%`);
  log("");

  log("── STRESS INDEX ─────────────────────────────────────────────");
  log(`  Range:       ${sMin.toFixed(4)} → ${sMax.toFixed(4)}`);
  log(`  Mean:        ${sMean.toFixed(4)}   Std: ${sStd.toFixed(4)}`);
  log(`  Behaviour:   ${stressBehaviour}`);
  log(`  Up moves:    ${sRatchet}   Down moves: ${sOscillate}`);
  log("");

  log("── TECTONIC TIER DISTRIBUTION ───────────────────────────────");
  for (let t = 0; t <= 6; t++) {
    if (tierCounts[t] > 0) {
      const bar = "█".repeat(Math.round(tierCounts[t] / n * 40));
      log(`  ${TIER_LABEL[t].padEnd(20)}  ${String(tierCounts[t]).padStart(4)} ticks  ${bar}`);
    }
  }
  log(`  Tier transitions: ${tierJumps}   Max single jump: ${tierMaxJump} tier${tierMaxJump !== 1 ? "s" : ""}`);
  log(tierMaxJump > 2 ? "  ⚠ Jump > 2 detected — stress index may spike" : "  ✓ Transitions smooth");
  log("");

  log("── BINARY REGIME SPLIT ──────────────────────────────────────");
  log(`  CALM:     ${calmCount} ticks  (${(calmCount / n * 100).toFixed(1)}%)`);
  log(`  VOLATILE: ${volatileCount} ticks  (${(volatileCount / n * 100).toFixed(1)}%)`);
  log(`  PANIC 4-state: ${panicCount} ticks  (${(panicCount / n * 100).toFixed(1)}%)`);
  log("");

  log("── TITAN EVENTS ─────────────────────────────────────────────");
  if (titanEvents.length === 0) {
    log("  None fired. Market self-healed within thresholds.  ✓");
  } else {
    for (const e of titanEvents) {
      log(`  Tier ${e.titan_tier} — ${e.intervention_type}`);
      log(`    Tick: #${e.tick_at_trigger}  Drawdown: ${(e.drawdown_at_trigger * 100).toFixed(1)}%  Stress: ${parseFloat(e.stress_index_at_trigger).toFixed(3)}`);
      log(`    Overlay duration: ${e.overlay_duration_ticks} ticks`);
    }
  }
  log(`  Ticks under active overlay: ${overlayTicks} / ${n}`);
  log("");

  log("── SCAR TISSUE DELTA ────────────────────────────────────────");
  const scarVolDelta   = finalScars.vol   - initScars.vol;
  const scarElaDelta   = finalScars.elast - initScars.elast;
  const scarSprDelta   = finalScars.spread - initScars.spread;
  log(`  Vol adj:      ${initScars.vol.toFixed(6)}  →  ${finalScars.vol.toFixed(6)}  (Δ +${scarVolDelta.toFixed(6)})`);
  log(`  Elasticity:   ${initScars.elast.toFixed(4)}  →  ${finalScars.elast.toFixed(4)}  (Δ ${scarElaDelta.toFixed(4)})`);
  log(`  Spread:       ${initScars.spread.toFixed(4)}  →  ${finalScars.spread.toFixed(4)}  (Δ +${scarSprDelta.toFixed(4)})`);
  if (scarVolDelta === 0 && scarElaDelta === 0) {
    log("  No interventions → no scars. Baseline preserved.  ✓");
  }
  log("");

  log("── VERDICTS ─────────────────────────────────────────────────");
  const verdicts = [];
  if (sMax < 0.83) verdicts.push("✓ StressIndex capped below T6 threshold (no systemic crisis)");
  else             verdicts.push("⚠ StressIndex reached T6 — systemic territory entered");
  if (tierMaxJump <= 2) verdicts.push("✓ Tectonic transitions smooth — no spike jumps > 2 tiers");
  else                  verdicts.push("⚠ Tier spike detected — stress index may accelerate too fast");
  if (titanEvents.length === 0) verdicts.push("✓ No Titan needed — organism self-regulated");
  else if (titanEvents.every(e => e.titan_tier <= 2)) verdicts.push("✓ Titan tier stayed minor/structural — appropriate response");
  else verdicts.push(`⚠ Tier ${Math.max(...titanEvents.map(e => e.titan_tier))} Titan fired — inspect drawdown trajectory`);
  if (Math.abs(netPct) < 20) verdicts.push("✓ CE50 contained — no runaway spiral");
  else verdicts.push(`⚠ CE50 moved ${netPct.toFixed(1)}% — review amplification caps`);
  verdicts.forEach(v => log("  " + v));

  log("");
  log("═══════════════════════════════════════════════════════════════");
  log(`  CSV: ${CSV_FILE}`);
  log("═══════════════════════════════════════════════════════════════");
}

async function main() {
  const client = await pool.connect();
  const ms0 = await client.query("SELECT tick, drawdown, stress_index, tectonic_tier FROM market_state WHERE id = 1");
  client.release();
  const startTick = ms0.rows[0].tick;

  log("═══════════════════════════════════════════════════════════════");
  log("  TECTONIC LAB RUNNER — 500 TICKS");
  log(`  Entry: tick #${startTick}  drawdown ${(ms0.rows[0].drawdown * 100).toFixed(1)}%  stress ${parseFloat(ms0.rows[0].stress_index).toFixed(4)}  T${ms0.rows[0].tectonic_tier}`);
  log("═══════════════════════════════════════════════════════════════");

  // Write CSV header
  const CSV_HEADER = "run_tick,tick,ce50,regime,4state,drawdown,stress_index,tectonic_tier,panic_ticks,overlay_active,overlay_tier,overlay_remaining,scar_vol,scar_elast,scar_spread\n";
  fs.writeFileSync(CSV_FILE, CSV_HEADER);

  const allRows = [];
  let runTick   = 0;

  while (runTick < TOTAL) {
    const n     = Math.min(BATCH_SIZE, TOTAL - runTick);
    const batch = await runBatch(n);

    for (const r of batch) {
      runTick++;
      const line = [
        runTick, r.tick, parseFloat(r.ce50_last).toFixed(4),
        r.regime, r.market_regime_4state,
        parseFloat(r.drawdown).toFixed(6),
        parseFloat(r.stress_index).toFixed(6),
        r.tectonic_tier, r.panic_duration_ticks,
        r.titan_overlay_active ? 1 : 0, r.titan_overlay_tier,
        r.titan_overlay_ticks_remaining,
        parseFloat(r.scar_vol_adjustment).toFixed(6),
        parseFloat(r.scar_elasticity_adjustment).toFixed(4),
        parseFloat(r.scar_spread_adjustment).toFixed(4),
      ].join(",") + "\n";
      fs.appendFileSync(CSV_FILE, line);
    }

    allRows.push(...batch);
    const last = batch[batch.length - 1];

    // Progress every 50 ticks
    if (runTick % 50 === 0 || runTick === TOTAL) {
      const titanSoFar = await getTitanEvents(startTick);
      const titanNote  = titanSoFar.length > 0 ? `  TITANS:${titanSoFar.length}` : "";
      log(`  [${String(runTick).padStart(3)}/${TOTAL}] tick:#${last.tick}  CE50:${parseFloat(last.ce50_last).toFixed(2)}  ${last.regime}/${last.market_regime_4state}  stress:${parseFloat(last.stress_index).toFixed(4)}  T${last.tectonic_tier}  dd:${(parseFloat(last.drawdown)*100).toFixed(1)}%${titanNote}`);
    }
  }

  const titanEvents = await getTitanEvents(startTick);
  analyse(allRows, titanEvents, startTick);
  await pool.end();
}

main().catch(e => {
  log("FATAL:", e.message);
  pool.end();
  process.exit(1);
});
