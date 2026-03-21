"use strict";
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const RESULTS_FILE = path.join(__dirname, "../../canon/diagnostics/tick1000_results.json");
const LOG_FILE     = path.join(__dirname, "../../canon/diagnostics/tick1000_log.txt");
const TOTAL        = 1000;
const BATCH_SIZE   = 10;

fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true });

const log = (...args) => {
  const line = "[" + new Date().toISOString() + "] " + args.join(" ");
  process.stderr.write(line + "\n");
  fs.appendFileSync(LOG_FILE, line + "\n");
};

const pool = new Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

async function runBatch(n) {
  const client = await pool.connect();
  await client.query("SET default_transaction_read_only = off");
  const rows = [];
  for (let i = 0; i < n; i++) {
    const r = await client.query("SELECT * FROM run_market_tick()");
    rows.push(r.rows[0]);
  }
  client.release();
  return rows;
}

async function readGauges() {
  const client = await pool.connect();
  await client.query("SET default_transaction_read_only = off");
  const [rg, mp] = await Promise.all([
    client.query("SELECT risk_level, drawdown_pct, vol_band_pct, pct_down_10, deleverage_last_50_ticks, regime FROM v_systemic_risk_gauge"),
    client.query("SELECT margin_pressure_level, events_last_50, notional_shed_50 FROM v_margin_pressure_index"),
  ]);
  client.release();
  return { rg: rg.rows[0], mp: mp.rows[0] };
}

function buildSummary(ticks) {
  const ce50s  = ticks.map(t => parseFloat(t.ce50_value));
  const deltas = ticks.map(t => parseFloat(t.delta_pct));
  let peak = ce50s[0], maxDraw = 0;
  for (const v of ce50s) { if (v > peak) peak = v; const dd = (peak - v) / peak * 100; if (dd > maxDraw) maxDraw = dd; }
  let trough = ce50s[0], maxRally = 0;
  for (const v of ce50s) { if (v < trough) trough = v; const rl = (v - trough) / trough * 100; if (rl > maxRally) maxRally = rl; }
  let longestVol = 0, cur = 0, flips = 0;
  for (let i = 0; i < ticks.length; i++) {
    if (i > 0 && ticks[i].tick_regime !== ticks[i - 1].tick_regime) flips++;
    if (ticks[i].tick_regime === "VOLATILE") { cur++; if (cur > longestVol) longestVol = cur; } else cur = 0;
  }
  return {
    ticks_run: ticks.length,
    ce50_open: ce50s[0], ce50_close: ce50s[ce50s.length - 1],
    ce50_high: Math.max(...ce50s), ce50_low: Math.min(...ce50s),
    net_return_pct:     +((ce50s[ce50s.length - 1] - ce50s[0]) / ce50s[0] * 100).toFixed(3),
    max_drawdown_pct:   +maxDraw.toFixed(3),
    max_rally_pct:      +maxRally.toFixed(3),
    largest_up_delta:   +Math.max(...deltas).toFixed(4),
    largest_down_delta: +Math.min(...deltas).toFixed(4),
    calm_ticks:     ticks.filter(t => t.tick_regime === "CALM").length,
    volatile_ticks: ticks.filter(t => t.tick_regime === "VOLATILE").length,
    regime_flips:   flips,
    longest_volatile_streak: longestVol,
  };
}

async function main() {
  log("=== 1000-TICK HARDENING RUN STARTED ===");
  const allTicks = [];
  const snapshots = [];

  while (allTicks.length < TOTAL) {
    const n = Math.min(BATCH_SIZE, TOTAL - allTicks.length);
    try {
      const batch = await runBatch(n);
      allTicks.push(...batch);
      const last = batch[batch.length - 1];

      if (allTicks.length % 100 === 0) {
        const g = await readGauges();
        const snap = {
          at_tick: parseInt(last.tick_number),
          run_tick: allTicks.length,
          ce50: parseFloat(last.ce50_value),
          regime: last.tick_regime,
          risk_level: g.rg.risk_level,
          drawdown_pct: g.rg.drawdown_pct,
          vol_band_pct: g.rg.vol_band_pct,
          pct_down_10: g.rg.pct_down_10,
          deleverage_50t: g.rg.deleverage_last_50_ticks,
          margin_pressure: g.mp.margin_pressure_level,
        };
        snapshots.push(snap);
        log(`[${allTicks.length}/${TOTAL}] CE50:${last.ce50_value} | ${last.tick_regime} | risk:${g.rg.risk_level} | drawdown:${g.rg.drawdown_pct}% | down10:${g.rg.pct_down_10}%`);
      } else if (allTicks.length % 10 === 0) {
        log(`[${allTicks.length}/${TOTAL}] CE50:${last.ce50_value} ${last.tick_regime}`);
      }
    } catch (e) {
      log("BATCH ERROR:", e.message, "— retrying in 3s");
      await new Promise(r => setTimeout(r, 3000));
    }
  }

  const summary = buildSummary(allTicks);
  const output = { summary, snapshots, ticks: allTicks, completedAt: new Date().toISOString() };
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(output, null, 2));

  log("=== COMPLETE ===");
  log(JSON.stringify(summary, null, 2));
  await pool.end();
}

main().catch(e => { log("FATAL:", e.message); pool.end(); process.exit(1); });
