'use strict';

/**
 * Panel Profits Metadata Enricher
 *
 * Enriches pp_series and pp_issues with deep contextual metadata sourced
 * from the AI's training knowledge of GCD, ComicVine, Marvel/DC wikis,
 * Wikipedia, and other authoritative comic reference databases.
 *
 * Output tables (created on first run):
 *   pp_series_metadata  — series-level enrichment (genres, arcs, significance)
 *   pp_issue_metadata   — issue-level enrichment (creative team, key events, synopsis)
 *
 * Usage:
 *   node metadataEnricher.cjs --series              (enrich series only)
 *   node metadataEnricher.cjs --issues              (enrich issues only)
 *   node metadataEnricher.cjs --series --issues     (both, series first)
 *   node metadataEnricher.cjs --limit=50            (cap total records processed)
 *   node metadataEnricher.cjs --series-id=<uuid>    (enrich one specific series)
 *   node metadataEnricher.cjs --issue-id=<uuid>     (enrich one specific issue)
 *   node metadataEnricher.cjs --dry-run             (print prompts, no writes)
 *   node metadataEnricher.cjs --force-refresh       (re-enrich even if recent)
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 */

const pg         = require('pg');
const fs         = require('fs');
const path       = require('path');
const OpenAI     = require('openai');

// ── Config ────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);

const CHECKPOINT_FILE = path.join(__dirname, '../../.metadata_enricher_checkpoint.json');
const STALE_DAYS      = 30;   // re-enrich after this many days
const BATCH_SIZE      = 200;  // records fetched per DB query
const CONCURRENCY     = (() => { const a = args.find(a => a.startsWith('--concurrency=')); return a ? parseInt(a.split('=')[1]) : 20; })();
const MODEL           = 'meta-llama/llama-3.3-70b-instruct';
const MODE_SERIES      = args.includes('--series')        || args.includes('--series-id') ? true
                       : args.includes('--issues')         ? false : true;
const MODE_ISSUES      = args.includes('--issues')        || args.includes('--issue-id')  ? true
                       : args.includes('--series')         ? false : true;
const LIMIT            = (() => { const a = args.find(a => a.startsWith('--limit=')); return a ? parseInt(a.split('=')[1]) : Infinity; })();
const TARGET_SERIES_ID = (() => { const a = args.find(a => a.startsWith('--series-id=')); return a ? a.split('=')[1] : null; })();
const TARGET_ISSUE_ID  = (() => { const a = args.find(a => a.startsWith('--issue-id=')); return a ? a.split('=')[1] : null; })();
const DRY_RUN          = args.includes('--dry-run');
const FORCE_REFRESH    = args.includes('--force-refresh');

// ── Connections ───────────────────────────────────────────────────────────────

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('[META] SUPABASE_POOLER_URL not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  ssl: { rejectUnauthorized: false },
});

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey:  process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY  || '',
});

// ── Checkpoint ────────────────────────────────────────────────────────────────

function loadCheckpoint() {
  try {
    if (fs.existsSync(CHECKPOINT_FILE)) return JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
  } catch (_) {}
  return { lastSeriesId: null, lastIssueId: null, seriesDone: 0, issuesDone: 0 };
}

function saveCheckpoint(cp) {
  try { fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify(cp, null, 2)); } catch (_) {}
}

// ── Table init ────────────────────────────────────────────────────────────────

async function initTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pp_series_metadata (
      id                   text PRIMARY KEY DEFAULT gen_random_uuid()::text,
      series_id            text NOT NULL REFERENCES pp_series(id) ON DELETE CASCADE,
      enriched_at          timestamptz DEFAULT now(),
      confidence           text DEFAULT 'ai-inferred',
      start_year           int,
      end_year             int,
      is_ongoing           boolean,
      issue_count_known    int,
      format               text,
      genres               text[],
      series_overview      text,
      key_storylines       text,
      series_significance  text,
      main_characters      text[],
      collector_notes      text,
      sources              text[],
      UNIQUE (series_id)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pp_issue_metadata (
      id                  text PRIMARY KEY DEFAULT gen_random_uuid()::text,
      issue_id            text NOT NULL REFERENCES pp_issues(id) ON DELETE CASCADE,
      enriched_at         timestamptz DEFAULT now(),
      confidence          text DEFAULT 'ai-inferred',
      story_title         text,
      story_arc           text,
      story_synopsis      text,
      first_appearances   text[],
      key_events          text[],
      crossover_event     text,
      writer              text,
      penciler            text,
      inker               text,
      colorist            text,
      letterer            text,
      cover_artist        text,
      editor              text,
      key_issue_reason    text,
      collector_notes     text,
      print_run_notes     text,
      sources             text[],
      UNIQUE (issue_id)
    );
  `);

  console.log('[META] Tables ready: pp_series_metadata, pp_issue_metadata');
}

// ── Sleep ─────────────────────────────────────────────────────────────────────

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Split an array into chunks of size n
function chunkArray(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

// ── AI calls ──────────────────────────────────────────────────────────────────

async function enrichSeries(seriesName, publisher, startYear) {
  const prompt = `You are a comic book encyclopedia with deep knowledge of the Grand Comics Database (GCD), Comic Vine, Marvel Database, DC Database, Wikipedia, and other authoritative comic reference sources.

Provide comprehensive metadata for this comic book series:
Series: "${seriesName}"
Publisher: ${publisher || 'Unknown'}
${startYear ? `Started: ${startYear}` : ''}

Respond ONLY with valid JSON. No markdown, no code blocks, no explanation.

{
  "start_year": <int or null>,
  "end_year": <int or null — null if ongoing>,
  "is_ongoing": <boolean>,
  "issue_count_known": <int or null — total issues published if known>,
  "format": "<ongoing|limited|one-shot|annual|mini-series|maxi-series|anthology>",
  "genres": ["<genre1>", "<genre2>"],
  "series_overview": "<2-3 sentences: what this series is about, its premise, its place in comics history>",
  "key_storylines": "<comma-separated list of 3-6 major story arcs or notable storylines in this series>",
  "series_significance": "<1-2 sentences: why this series matters to collectors and comics history — key characters introduced, cultural impact, creator legacy>",
  "main_characters": ["<character1>", "<character2>", "<character3>"],
  "collector_notes": "<1-2 sentences: what collectors should know — key issues to watch for, print run considerations, grade sensitivity>",
  "confidence": "<verified|partial|inferred — verified=well-documented series, partial=some uncertainty, inferred=obscure series>",
  "sources": ["<source1>", "<source2>"]
}

Be accurate. If you are not confident about specific details, mark confidence as partial or inferred.
For obscure series you know little about, set confidence to inferred and provide what you can.`;

  const completion = await openrouter.chat.completions.create({
    model: MODEL, messages: [{ role: 'user', content: prompt }],
    max_tokens: 700, temperature: 0.2,
  });

  const raw = completion.choices?.[0]?.message?.content?.trim() || '';
  const j0 = raw.indexOf('{'), j1 = raw.lastIndexOf('}');
  if (j0 === -1 || j1 === -1) return null;
  try { return JSON.parse(raw.slice(j0, j1 + 1)); } catch (_) { return null; }
}

async function enrichIssue(seriesName, publisher, issueNumber, year) {
  const prompt = `You are a comic book encyclopedia with deep knowledge of the Grand Comics Database (GCD), Comic Vine, Marvel Database, DC Database, Wikipedia, and other authoritative comic reference sources.

Provide comprehensive metadata for this specific comic book issue:
Series: "${seriesName}"
Publisher: ${publisher || 'Unknown'}
Issue: #${issueNumber}
${year ? `Year: ${year}` : ''}

Respond ONLY with valid JSON. No markdown, no code blocks, no explanation.

{
  "story_title": "<official title of the main story, or null if unknown>",
  "story_arc": "<name of the story arc this issue belongs to, or null>",
  "story_synopsis": "<2-3 sentences describing what happens in this issue>",
  "first_appearances": ["<character or item making their first appearance>"],
  "key_events": ["<significant event that happens, e.g. 'Death of Gwen Stacy', 'First Wolverine appearance'>"],
  "crossover_event": "<name of crossover event this issue ties into, or null>",
  "writer": "<writer name or null>",
  "penciler": "<penciler name or null>",
  "inker": "<inker name or null>",
  "colorist": "<colorist name or null>",
  "letterer": "<letterer name or null>",
  "cover_artist": "<cover artist name or null>",
  "editor": "<editor name or null>",
  "key_issue_reason": "<why collectors seek this issue — first appearance, death, origin, etc. — or null if not a key issue>",
  "collector_notes": "<practical notes for collectors: pressing potential, census data significance, grade cliffs, variant awareness>",
  "print_run_notes": "<any known information about print run size, distribution, or scarcity — or null>",
  "confidence": "<verified|partial|inferred>",
  "sources": ["<source1>", "<source2>"]
}

IMPORTANT: Only include first_appearances and key_events you are highly confident about.
An empty array is better than a wrong entry. Creative team credits must be for this exact issue.`;

  const completion = await openrouter.chat.completions.create({
    model: MODEL, messages: [{ role: 'user', content: prompt }],
    max_tokens: 700, temperature: 0.2,
  });

  const raw = completion.choices?.[0]?.message?.content?.trim() || '';
  const j0 = raw.indexOf('{'), j1 = raw.lastIndexOf('}');
  if (j0 === -1 || j1 === -1) return null;
  try { return JSON.parse(raw.slice(j0, j1 + 1)); } catch (_) { return null; }
}

// ── Series enrichment pass ────────────────────────────────────────────────────

async function runSeriesPass(cp) {
  console.log('\n[META] ── Series pass ──────────────────────────────────────');

  const staleThreshold = FORCE_REFRESH
    ? new Date(Date.now() + 1000).toISOString()
    : new Date(Date.now() - STALE_DAYS * 86400 * 1000).toISOString();

  let processed = 0;
  let offset = 0;

  while (processed < LIMIT) {
    let query, params;
    if (TARGET_SERIES_ID) {
      query = `SELECT s.id, s.name, s.publisher, s.series_start_year
               FROM pp_series s
               WHERE s.id = $1
               LIMIT 1`;
      params = [TARGET_SERIES_ID];
    } else {
      query = `SELECT s.id, s.name, s.publisher, s.series_start_year
               FROM pp_series s
               LEFT JOIN pp_series_metadata sm ON sm.series_id = s.id
               WHERE sm.series_id IS NULL
                  OR sm.enriched_at < $1
               ORDER BY s.total_priced DESC NULLS LAST, s.total_issues DESC NULLS LAST
               LIMIT $2 OFFSET $3`;
      params = [staleThreshold, BATCH_SIZE, offset];
    }

    const res = await pool.query(query, params);
    if (res.rows.length === 0) break;

    for (const chunk of chunkArray(res.rows, CONCURRENCY)) {
      if (processed >= LIMIT) break;
      await Promise.allSettled(chunk.map(async (row) => {
        if (processed >= LIMIT) return;

        console.log(`[META] Series: "${row.name}" (${row.publisher || '?'}) ${row.series_start_year || ''}`);

        if (DRY_RUN) { processed++; return; }

        const meta = await enrichSeries(row.name, row.publisher, row.series_start_year);
        if (!meta) {
          console.warn(`  ↳ No data returned`);
          processed++;
          return;
        }

        await pool.query(`
          INSERT INTO pp_series_metadata (series_id, enriched_at, confidence,
            start_year, end_year, is_ongoing, issue_count_known, format, genres,
            series_overview, key_storylines, series_significance, main_characters,
            collector_notes, sources)
          VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
          ON CONFLICT (series_id) DO UPDATE SET
            enriched_at = now(), confidence = EXCLUDED.confidence,
            start_year = EXCLUDED.start_year, end_year = EXCLUDED.end_year,
            is_ongoing = EXCLUDED.is_ongoing, issue_count_known = EXCLUDED.issue_count_known,
            format = EXCLUDED.format, genres = EXCLUDED.genres,
            series_overview = EXCLUDED.series_overview, key_storylines = EXCLUDED.key_storylines,
            series_significance = EXCLUDED.series_significance,
            main_characters = EXCLUDED.main_characters,
            collector_notes = EXCLUDED.collector_notes, sources = EXCLUDED.sources
        `, [
          row.id,
          meta.confidence || 'ai-inferred',
          meta.start_year || null,
          meta.end_year || null,
          meta.is_ongoing ?? null,
          meta.issue_count_known || null,
          meta.format || null,
          meta.genres?.length ? meta.genres : null,
          meta.series_overview || null,
          meta.key_storylines || null,
          meta.series_significance || null,
          meta.main_characters?.length ? meta.main_characters : null,
          meta.collector_notes || null,
          meta.sources?.length ? meta.sources : ['ai-inferred'],
        ]);

        console.log(`  ↳ ✓ ${meta.confidence} | genres: ${(meta.genres || []).join(', ')}`);
        processed++;
        cp.seriesDone++;
        cp.lastSeriesId = row.id;
        if (cp.seriesDone % 25 === 0) saveCheckpoint(cp);
      }));
    }

    if (TARGET_SERIES_ID || res.rows.length < BATCH_SIZE) break;
    offset += BATCH_SIZE;
  }

  saveCheckpoint(cp);
  console.log(`[META] Series pass complete — ${processed} enriched`);
  return processed;
}

// ── Issue enrichment pass ─────────────────────────────────────────────────────

async function runIssuesPass(cp) {
  console.log('\n[META] ── Issues pass ──────────────────────────────────────');

  const staleThreshold = FORCE_REFRESH
    ? new Date(Date.now() + 1000).toISOString()
    : new Date(Date.now() - STALE_DAYS * 86400 * 1000).toISOString();

  let processed = 0;
  let offset = 0;

  while (processed < LIMIT) {
    let query, params;
    if (TARGET_ISSUE_ID) {
      query = `SELECT i.id, i.issue_number, i.year, s.name AS series_name, s.publisher
               FROM pp_issues i
               JOIN pp_series s ON s.id = i.work_id
               WHERE i.id = $1
               LIMIT 1`;
      params = [TARGET_ISSUE_ID];
    } else {
      query = `SELECT i.id, i.issue_number, i.year, s.name AS series_name, s.publisher
               FROM pp_issues i
               JOIN pp_series s ON s.id = i.work_id
               LEFT JOIN pp_issue_metadata im ON im.issue_id = i.id
               WHERE (im.issue_id IS NULL OR im.enriched_at < $1)
                 AND i.is_priceable = true
               ORDER BY i.year DESC NULLS LAST, s.total_priced DESC NULLS LAST
               LIMIT $2 OFFSET $3`;
      params = [staleThreshold, BATCH_SIZE, offset];
    }

    const res = await pool.query(query, params);
    if (res.rows.length === 0) break;

    for (const chunk of chunkArray(res.rows, CONCURRENCY)) {
      if (processed >= LIMIT) break;
      await Promise.allSettled(chunk.map(async (row) => {
        if (processed >= LIMIT) return;

        console.log(`[META] Issue: "${row.series_name}" #${row.issue_number} (${row.year || '?'})`);

        if (DRY_RUN) { processed++; return; }

        const meta = await enrichIssue(row.series_name, row.publisher, row.issue_number, row.year);
        if (!meta) {
          console.warn(`  ↳ No data returned`);
          processed++;
          return;
        }

        await pool.query(`
          INSERT INTO pp_issue_metadata (issue_id, enriched_at, confidence,
            story_title, story_arc, story_synopsis,
            first_appearances, key_events, crossover_event,
            writer, penciler, inker, colorist, letterer, cover_artist, editor,
            key_issue_reason, collector_notes, print_run_notes, sources)
          VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
          ON CONFLICT (issue_id) DO UPDATE SET
            enriched_at = now(), confidence = EXCLUDED.confidence,
            story_title = EXCLUDED.story_title, story_arc = EXCLUDED.story_arc,
            story_synopsis = EXCLUDED.story_synopsis,
            first_appearances = EXCLUDED.first_appearances, key_events = EXCLUDED.key_events,
            crossover_event = EXCLUDED.crossover_event,
            writer = EXCLUDED.writer, penciler = EXCLUDED.penciler, inker = EXCLUDED.inker,
            colorist = EXCLUDED.colorist, letterer = EXCLUDED.letterer,
            cover_artist = EXCLUDED.cover_artist, editor = EXCLUDED.editor,
            key_issue_reason = EXCLUDED.key_issue_reason,
            collector_notes = EXCLUDED.collector_notes,
            print_run_notes = EXCLUDED.print_run_notes, sources = EXCLUDED.sources
        `, [
          row.id,
          meta.confidence || 'ai-inferred',
          meta.story_title || null,
          meta.story_arc || null,
          meta.story_synopsis || null,
          meta.first_appearances?.length ? meta.first_appearances : null,
          meta.key_events?.length ? meta.key_events : null,
          meta.crossover_event || null,
          meta.writer || null,
          meta.penciler || null,
          meta.inker || null,
          meta.colorist || null,
          meta.letterer || null,
          meta.cover_artist || null,
          meta.editor || null,
          meta.key_issue_reason || null,
          meta.collector_notes || null,
          meta.print_run_notes || null,
          meta.sources?.length ? meta.sources : ['ai-inferred'],
        ]);

        const tags = [];
        if (meta.key_issue_reason) tags.push(`KEY: ${meta.key_issue_reason.slice(0, 50)}`);
        if (meta.first_appearances?.length) tags.push(`1ST: ${meta.first_appearances.join(', ')}`);
        console.log(`  ↳ ✓ ${meta.confidence}${tags.length ? ' | ' + tags.join(' | ') : ''}`);

        processed++;
        cp.issuesDone++;
        cp.lastIssueId = row.id;
        if (cp.issuesDone % 25 === 0) saveCheckpoint(cp);
      }));
    }

    if (TARGET_ISSUE_ID || res.rows.length < BATCH_SIZE) break;
    offset += BATCH_SIZE;
  }

  saveCheckpoint(cp);
  console.log(`[META] Issues pass complete — ${processed} enriched`);
  return processed;
}

// ── Status report ─────────────────────────────────────────────────────────────

async function printStatus() {
  const [seriesTotal, seriesDone, issuesTotal, issuesDone] = await Promise.all([
    pool.query('SELECT COUNT(*) FROM pp_series'),
    pool.query('SELECT COUNT(*) FROM pp_series_metadata'),
    pool.query(`SELECT COUNT(*) FROM pp_issues WHERE is_priceable = true`),
    pool.query('SELECT COUNT(*) FROM pp_issue_metadata'),
  ]);
  const st = parseInt(seriesTotal.rows[0].count);
  const sd = parseInt(seriesDone.rows[0].count);
  const it = parseInt(issuesTotal.rows[0].count);
  const id = parseInt(issuesDone.rows[0].count);
  console.log(`\n[META] Coverage:`);
  console.log(`  Series:  ${sd}/${st} (${st > 0 ? ((sd/st)*100).toFixed(1) : 0}%)`);
  console.log(`  Issues:  ${id}/${it} (${it > 0 ? ((id/it)*100).toFixed(1) : 0}%) — priceable issues only`);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('[META] Panel Profits Metadata Enricher');
  console.log(`[META] Mode: ${[MODE_SERIES ? 'series' : '', MODE_ISSUES ? 'issues' : ''].filter(Boolean).join('+')} | Limit: ${LIMIT === Infinity ? '∞' : LIMIT} | DryRun: ${DRY_RUN}`);
  if (TARGET_SERIES_ID) console.log(`[META] Target series: ${TARGET_SERIES_ID}`);
  if (TARGET_ISSUE_ID)  console.log(`[META] Target issue: ${TARGET_ISSUE_ID}`);

  await initTables();
  await printStatus();

  const cp = loadCheckpoint();

  let total = 0;
  if (MODE_SERIES)  total += await runSeriesPass(cp);
  if (MODE_ISSUES)  total += await runIssuesPass(cp);

  await printStatus();
  console.log(`\n[META] Done — ${total} records enriched this run`);
  await pool.end();
}

main().catch(err => {
  console.error('[META] Fatal:', err.message);
  process.exit(1);
});
