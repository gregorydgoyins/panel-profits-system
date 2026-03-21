'use strict';

const { createRequire } = require('module');
const _req = createRequire(__filename);
const { Pool } = _req('pg');
const OpenAI = _req('openai');

const pool = new Pool({ connectionString: process.env.SUPABASE_POOLER_URL, max: 3 });

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey:  process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY  || '',
});

const KNOWN_PUBLISHERS = [
  'Marvel Comics', 'DC Comics', 'Image Comics', 'Dark Horse Comics',
  'IDW Publishing', 'BOOM! Studios', 'Valiant Comics', 'Fantagraphics',
  'Archie Comics', 'Charlton Comics', 'Dell Comics', 'Gold Key Comics',
  'Harvey Comics', 'EC Comics', 'ACG Comics', 'Atlas Comics',
  'Dynamite Entertainment', 'Antarctic Press', 'Vertigo', 'Wildstorm',
  'CrossGen', 'Drawn & Quarterly', 'Viz Media', 'Tokyopop',
  'Avatar Press', 'Aftershock Comics', 'Vault Comics', 'AWA Studios',
  'Skybound Entertainment', 'Top Cow Productions', 'Harris Comics',
  'Kitchen Sink Press', 'Oni Press', 'Magnetic Press', 'Humanoids',
  'Rebellion', 'Radical Comics', 'Zenescope Entertainment', 'Space Goat',
  'Tiger Beat', 'WildStorm', 'Malibu Comics', 'Event Comics',
  'Now Comics', 'Pacific Comics', 'Eclipse Comics', 'First Comics',
  'Renegade Press', 'Aardvark-Vanaheim', 'Stan Lee Media'
];

async function identifyPublishers(seriesBatch) {
  const names = seriesBatch.map((s, i) => `${i + 1}. "${s.name}"`).join('\n');

  const prompt = `You are a comic book expert with encyclopedic knowledge of publishers.

For each comic book series below, identify the publisher. Use ONLY well-known comic publishers. If you genuinely don't know, return "Unknown".

Series to identify:
${names}

Respond with ONLY a valid JSON array of objects, one per series, in the same order:
[
  {"index": 1, "publisher": "Marvel Comics"},
  {"index": 2, "publisher": "DC Comics"},
  ...
]

Publisher names must be exact: Marvel Comics, DC Comics, Image Comics, Dark Horse Comics, IDW Publishing, BOOM! Studios, Valiant Comics, Fantagraphics, Archie Comics, Charlton Comics, Dell Comics, Gold Key Comics, Harvey Comics, EC Comics, ACG Comics, Atlas Comics, Dynamite Entertainment, Vertigo, Wildstorm, CrossGen, Drawn & Quarterly, Aardvark-Vanaheim, Kitchen Sink Press, Oni Press, Eclipse Comics, First Comics, Pacific Comics, Now Comics, Malibu Comics, Harris Comics, Avatar Press, Aftershock Comics, Vault Comics, AWA Studios, Skybound Entertainment, Top Cow Productions, Zenescope Entertainment, or Unknown.`;

  const completion = await openrouter.chat.completions.create({
    model: 'meta-llama/llama-3.3-70b-instruct',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.1,
    max_tokens: 1500,
  });

  const raw = completion.choices[0]?.message?.content || '[]';
  const jsonMatch = raw.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return [];

  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    return [];
  }
}

async function run() {
  console.log('[PUBLISHER] Fetching unknown-publisher ticker series...');

  const res = await pool.query(`
    SELECT DISTINCT w.id, w.name
    FROM hammer_queue_entries hqe
    JOIN comic_instrument_market_artifacts v ON v.id = hqe.asset_id
    JOIN pp_issues i ON i.id = v.issue_id
    JOIN pp_series w ON w.id = i.work_id
    WHERE (w.publisher = 'Unknown' OR w.publisher IS NULL)
    ORDER BY w.name
  `);

  const series = res.rows;
  console.log(`[PUBLISHER] ${series.length} series to identify`);

  const BATCH_SIZE = 20;
  let updated = 0;
  let unknown = 0;

  for (let i = 0; i < series.length; i += BATCH_SIZE) {
    const batch = series.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(series.length / BATCH_SIZE);

    process.stdout.write(`[PUBLISHER] Batch ${batchNum}/${totalBatches} — identifying ${batch.length} series... `);

    let results = [];
    try {
      results = await identifyPublishers(batch);
    } catch (e) {
      console.log(`ERROR: ${e.message}`);
      await new Promise(r => setTimeout(r, 2000));
      continue;
    }

    for (const result of results) {
      const idx = result.index - 1;
      const row = batch[idx];
      if (!row) continue;

      const publisher = result.publisher?.trim();
      if (!publisher || publisher === 'Unknown') {
        unknown++;
        continue;
      }

      await pool.query(
        `UPDATE pp_series SET publisher = $1 WHERE id = $2`,
        [publisher, row.id]
      );
      updated++;
    }

    console.log(`done → ${results.filter(r => r.publisher && r.publisher !== 'Unknown').length} identified`);

    // Rate limit: 700ms between batches (~1.4 req/s)
    if (i + BATCH_SIZE < series.length) {
      await new Promise(r => setTimeout(r, 700));
    }
  }

  console.log(`\n[PUBLISHER] Complete: ${updated} updated, ${unknown} remain unknown`);

  // Summary of what we set
  const summary = await pool.query(`
    SELECT publisher, COUNT(*) as count
    FROM pp_series w
    WHERE EXISTS (
      SELECT 1 FROM hammer_queue_entries hqe
      JOIN comic_instrument_market_artifacts v ON v.id = hqe.asset_id
      JOIN pp_issues i ON i.id = v.issue_id
      WHERE i.work_id = w.id
    )
    GROUP BY publisher
    ORDER BY count DESC
    LIMIT 20
  `);

  console.log('\n[PUBLISHER] Ticker publisher distribution:');
  summary.rows.forEach(r => console.log(`  ${r.publisher}: ${r.count}`));

  pool.end();
}

run().catch(e => { console.error(e.message); pool.end(); process.exit(1); });
