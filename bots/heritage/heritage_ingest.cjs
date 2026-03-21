"use strict";

/**
 * HERITAGE REALIZED SALES INGESTOR
 *
 * Accepts: JSON or CSV export from Thunderbit Heritage Auctions scrape
 * Target:  heritage_realized_sales table (isolated — no canonical pricing table writes)
 *
 * Rejection rules:
 *   - Missing price_realized_usd → rejected
 *   - Missing sale_date          → rejected
 *
 * Grade parsing:
 *   Input:  "CGC FN+ 6.5", "CGC Apparent FN+ 6.5", "CGC NM- 9.2"
 *   Output: grading_company="CGC", grade_numeric=6.5, grade_qualifier=null/"Apparent"
 *
 * Output: post-run summary report only (no streaming)
 */

const path   = require("path");
const fs     = require("fs");
const crypto = require("crypto");
const pg     = require("pg");

const POOL = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

// ── File paths ────────────────────────────────────────────────────────────────

const ROOT = path.resolve(__dirname, "../..");
const ATTACHED = path.join(ROOT, "attached_assets");

const JSON_FILE = path.join(
  ATTACHED,
  "Thunderbit_d11fd3_20260303_151924_1772551216042.json"
);
const CSV_FILE = path.join(
  ATTACHED,
  "Thunderbit_d11fd3_20260303_151914_1772551232084.csv"
);

const SOURCE_BATCH_ID = "heritage-thunderbit-20260303";

// ── Regex ────────────────────────────────────────────────────────────────────

const ISSUE_RE   = /^(.+?)\s+#(\w[\w\s()]*?)\s+(?:[A-Z].*\s+)?\(([^,]+),\s*(\d{4})\)/;
const SERIES_RE  = /^(.+?)\s+#/;
const YEAR_RE    = /\(([^,]+),\s*(\d{4})\)/;
const GRADE_RE   = /^CGC\s+(?:(Apparent|Qualified|Conserved|Restored|Modified)\s+)?[A-Z][A-Z/+\-]+\s+(\d+\.\d+)/i;
const NUMERIC_RE = /(\d+\.\d+)$/;

// ── Grade parser ──────────────────────────────────────────────────────────────

/**
 * Parse "CGC FN+ 6.5" or "CGC Apparent VG- 3.5" or "" into components.
 *
 * Returns: { grading_company, grade_numeric, grade_qualifier }
 */
function parseGrade(gradeField, titleFallback) {
  const src = gradeField && gradeField.trim() ? gradeField.trim() : null;

  if (!src) {
    return { grading_company: null, grade_numeric: null, grade_qualifier: null };
  }

  const grading_company = src.startsWith("CGC") ? "CGC"
    : src.startsWith("CBCS") ? "CBCS"
    : src.startsWith("PGX") ? "PGX"
    : null;

  const qm = src.match(
    /^(?:CGC|CBCS|PGX)\s+(Apparent|Qualified|Conserved|Restored|Modified)\s/i
  );
  const grade_qualifier = qm ? qm[1] : null;

  const nm = NUMERIC_RE.exec(src);
  const grade_numeric   = nm ? nm[1] : null;

  return { grading_company, grade_numeric, grade_qualifier };
}

// ── Date parser ───────────────────────────────────────────────────────────────

/**
 * MM/DD/YY → YYYY-MM-DD.  Assumes 20xx for years 00-37, 19xx for 38-99.
 */
function parseDate(s) {
  if (!s || !s.trim()) return null;
  const parts = s.trim().split("/");
  if (parts.length !== 3) return null;
  const mm = parseInt(parts[0], 10);
  const dd = parseInt(parts[1], 10);
  const yy = parseInt(parts[2], 10);
  if (isNaN(mm) || isNaN(dd) || isNaN(yy)) return null;
  const year = yy <= 37 ? 2000 + yy : 1900 + yy;
  return `${year}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

// ── Title parser ──────────────────────────────────────────────────────────────

function parseTitle(title) {
  const sm = SERIES_RE.exec(title);
  const series_title = sm ? sm[1].trim() : null;

  const ym = YEAR_RE.exec(title);
  const publisher    = ym ? ym[1].trim() : null;
  const published_year = ym ? parseInt(ym[2], 10) : null;

  const im = /^.+?\s+#(\S+)/.exec(title);
  const issue_number = im ? im[1].replace(/[^a-zA-Z0-9]/g, "").substring(0, 20) : null;

  return { series_title, publisher, published_year, issue_number };
}

// ── CSV parser (no external deps) ────────────────────────────────────────────

function parseCsvLine(line) {
  const fields = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuote && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuote = !inQuote;
    } else if (ch === "," && !inQuote) {
      fields.push(cur); cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields.map(f => f.trim());
}

function loadCsv(filePath) {
  const lines = fs.readFileSync(filePath, "utf8").split("\n").filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map(h => h.replace(/^"|"$/g, "").trim());
  return lines.slice(1).map(line => {
    const vals = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = (vals[i] || "").replace(/^"|"$/g, "").trim(); });
    return obj;
  });
}

// ── Row normalizer ────────────────────────────────────────────────────────────

/**
 * Normalize one row from either JSON or CSV.
 * Returns null if rejected (missing price or date).
 *
 * Expected fields (JSON):
 *   "Comic Book Title", "Comic Book URL", "CGC Grade", "Price (USD)",
 *   "Published Date", "Publisher", "Front Cover Image"
 *
 * Expected fields (CSV — same headers).
 */
function normalizeRow(raw, seenUrls) {
  const title    = (raw["Comic Book Title"] || "").trim();
  const url      = (raw["Comic Book URL"] || "").trim();
  const gradeRaw = (raw["CGC Grade"] || "").trim();
  const priceRaw = (raw["Price (USD)"] || "").trim();
  const dateRaw  = (raw["Published Date"] || raw["Auction Date"] || "").trim();
  const pubRaw   = (raw["Publisher"] || "").trim();
  const imageUrl = (raw["Front Cover Image"] || raw["Comic Book Image"] || "").trim();

  if (!priceRaw || priceRaw === "0")   return { row: null, reason: "missing_price" };
  if (!dateRaw)                         return { row: null, reason: "missing_date" };

  const sale_date = parseDate(dateRaw);
  if (!sale_date)                       return { row: null, reason: "unparseable_date" };

  const price = parseFloat(priceRaw.replace(/,/g, ""));
  if (isNaN(price) || price <= 0)      return { row: null, reason: "invalid_price" };

  if (!url)                             return { row: null, reason: "missing_url" };
  if (seenUrls.has(url))               return { row: null, reason: "duplicate_url" };
  seenUrls.add(url);

  const { series_title, publisher, published_year, issue_number } = parseTitle(title);
  const { grading_company, grade_numeric, grade_qualifier } = parseGrade(gradeRaw, title);

  return {
    row: {
      id:                  crypto.randomUUID(),
      title_raw:           title,
      issue_number,
      series_title,
      publisher:           pubRaw || publisher,
      published_year,
      grading_company,
      grade_numeric:       grade_numeric ? parseFloat(grade_numeric) : null,
      grade_qualifier,
      price_realized_usd:  price,
      sale_date,
      heritage_url:        url,
      heritage_image_url:  imageUrl || null,
      source_batch_id:     SOURCE_BATCH_ID,
    },
    reason: null,
  };
}

// ── DB insert ─────────────────────────────────────────────────────────────────

async function insertRows(rows) {
  if (rows.length === 0) return 0;
  const client = await POOL.connect();
  let inserted = 0;
  try {
    for (const row of rows) {
      await client.query(
        `INSERT INTO heritage_realized_sales
           (id, title_raw, issue_number, series_title, publisher,
            published_year, grading_company, grade_numeric, grade_qualifier,
            price_realized_usd, sale_date, heritage_url, heritage_image_url,
            source_batch_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (heritage_url) DO NOTHING`,
        [
          row.id, row.title_raw, row.issue_number, row.series_title,
          row.publisher, row.published_year, row.grading_company,
          row.grade_numeric, row.grade_qualifier, row.price_realized_usd,
          row.sale_date, row.heritage_url, row.heritage_image_url,
          row.source_batch_id,
        ]
      );
      inserted++;
    }
  } finally {
    client.release();
  }
  return inserted;
}

// ── Loader ────────────────────────────────────────────────────────────────────

function loadRecords() {
  const records = [];

  if (fs.existsSync(JSON_FILE)) {
    const raw = JSON.parse(fs.readFileSync(JSON_FILE, "utf8"));
    for (const r of raw) records.push(r);
  } else {
    console.error(`JSON file not found: ${JSON_FILE}`);
  }

  if (fs.existsSync(CSV_FILE)) {
    const csv = loadCsv(CSV_FILE);
    for (const r of csv) records.push(r);
  } else {
    console.error(`CSV file not found: ${CSV_FILE}`);
  }

  return records;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const allRecords = loadRecords();
  const seenUrls   = new Set();

  const accepted = [];
  const rejected = { missing_price: 0, missing_date: 0, unparseable_date: 0, invalid_price: 0, missing_url: 0, duplicate_url: 0 };

  for (const raw of allRecords) {
    const { row, reason } = normalizeRow(raw, seenUrls);
    if (row) {
      accepted.push(row);
    } else {
      rejected[reason] = (rejected[reason] || 0) + 1;
    }
  }

  const inserted = await insertRows(accepted);
  await POOL.end();

  const uniqueTitles  = new Set(accepted.map(r => r.title_raw)).size;
  const parsedGrades  = accepted.filter(r => r.grade_numeric !== null).length;
  const qualifiers    = {};
  for (const r of accepted) {
    const q = r.grade_qualifier || "Universal";
    qualifiers[q] = (qualifiers[q] || 0) + 1;
  }

  const report = {
    source_batch_id:        SOURCE_BATCH_ID,
    generated_at:           new Date().toISOString(),
    input_files: {
      json: path.basename(JSON_FILE),
      csv:  path.basename(CSV_FILE),
    },
    total_rows_read:        allRecords.length,
    total_accepted:         accepted.length,
    total_inserted:         inserted,
    total_unique_titles:    uniqueTitles,
    total_parsed_grades:    parsedGrades,
    rejected_rows: {
      total:                allRecords.length - accepted.length,
      breakdown:            rejected,
    },
    grade_qualifier_distribution: qualifiers,
    price_range_usd: {
      min: Math.min(...accepted.map(r => r.price_realized_usd)),
      max: Math.max(...accepted.map(r => r.price_realized_usd)),
      median: (() => {
        const sorted = accepted.map(r => r.price_realized_usd).sort((a, b) => a - b);
        return sorted[Math.floor(sorted.length / 2)];
      })(),
    },
    sovereign_tables_touched: [],
  };

  const reportPath = path.join(ROOT, "reports", "heritage_ingest_report.json");
  fs.mkdirSync(path.join(ROOT, "reports"), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log("\n=== HERITAGE INGEST REPORT ===");
  console.log(`Batch ID:              ${report.source_batch_id}`);
  console.log(`Input records (total): ${report.total_rows_read}`);
  console.log(`Accepted:              ${report.total_accepted}`);
  console.log(`Inserted (new):        ${report.total_inserted}`);
  console.log(`Unique title strings:  ${report.total_unique_titles}`);
  console.log(`Parsed grades:         ${report.total_parsed_grades}`);
  console.log(`Rejected rows:         ${report.rejected_rows.total}`);
  if (report.rejected_rows.total > 0) {
    for (const [k, v] of Object.entries(rejected)) {
      if (v > 0) console.log(`  └─ ${k}: ${v}`);
    }
  }
  console.log(`\nGrade qualifier distribution:`);
  for (const [k, v] of Object.entries(qualifiers)) {
    console.log(`  ${k}: ${v}`);
  }
  console.log(`\nPrice range (USD):`);
  console.log(`  Min:    $${report.price_range_usd.min.toLocaleString("en-US", {minimumFractionDigits: 2})}`);
  console.log(`  Max:    $${report.price_range_usd.max.toLocaleString("en-US", {minimumFractionDigits: 2})}`);
  console.log(`  Median: $${report.price_range_usd.median.toLocaleString("en-US", {minimumFractionDigits: 2})}`);
  console.log(`\nSovereign tables touched: none`);
  console.log(`Report written: ${reportPath}`);
}

main().catch(err => {
  console.error("FATAL:", err.message);
  process.exit(1);
});
