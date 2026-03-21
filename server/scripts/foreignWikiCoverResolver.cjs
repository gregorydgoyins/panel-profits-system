'use strict';

/**
 * Foreign Wiki Cover Resolver
 *
 * Finds cover images for foreign superhero comics using the Wikipedia REST API.
 * Queries the page summary endpoint which returns the infobox thumbnail (cover art).
 *
 * Sources tried per series (in order):
 *   1. wikipedia_title override (if set on the record)
 *   2. series_title as-is
 *   3. Common English variants from TITLE_MAP
 *
 * Writes resolved URLs to pf_cover_evidence.
 * Also adds upload.wikimedia.org images - ensure that domain is in the cover proxy.
 *
 * NEVER writes to: comic_market_instrument_grade_prices, pf_price_history, hammer_tick_state
 *
 * Usage:
 *   node server/scripts/foreignWikiCoverResolver.cjs
 *   node server/scripts/foreignWikiCoverResolver.cjs --dry-run
 */

const pg   = require('pg');
const https = require('https');
const { randomUUID } = require('crypto');

const DRY_RUN = process.argv.includes('--dry-run');

if (!process.env.SUPABASE_POOLER_URL) {
  console.error('SUPABASE_POOLER_URL not set. Aborting.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
});

// ── Wikipedia article title overrides ─────────────────────────────────────────
// Keys are slugified series_title values; values are the Wikipedia article title to try.
const TITLE_MAP = {
  'tetsuwan_atom':                  'Astro Boy',
  'bishoujo_senshi_sailor_moon':    'Sailor Moon (manga)',
  'codename__sailor_v':             'Codename: Sailor V',
  'my_hero_academia__vigilantes':   'My Hero Academia: Vigilantes',
  'ultraman':                       'Ultraman (manga)',
  'tiger___bunny':                  'Tiger & Bunny',
  'diabolik':                       'Diabolik',
  'dylan_dog':                      'Dylan Dog',
  'zagor':                          'Zagor',
  'nathan_never':                   'Nathan Never',
  'marvelman':                      'Marvelman',
  '2000_ad':                        '2000 AD (comics)',
  'eagle':                          'Eagle (comics)',
  'warrior':                        'Warrior (comics)',
  'zenith':                         'Zenith (comics)',
  'el_capitan_trueno':              'El Capitán Trueno',
  'el_jabato':                      'El Jabato',
  'kaliman':                        'Kalimán',
  'nagraj':                         'Nagraj',
  'super_commando_dhruva':          'Super Commando Dhruva',
  'doga':                           'Doga (comics)',
  'parmanu':                        'Parmanu (comics)',
  'darna':                          'Darna',
  'captain_barbell':                'Captain Barbell',
  'lastikman':                      'Lastikman',
  'captain_canuck':                 'Captain Canuck',
  'varga':                          'Varga (comics)',
  'nelvana_of_the_northern_lights': 'Nelvana of the Northern Lights',
  'johnny_canuck':                  'Johnny Canuck',
  'el_eternauta':                   'El Eternauta',
  'martin_mystere':                 'Martin Mystère',
  'ken_parker':                     'Ken Parker (comics)',
  'capitan_miki':                   'Capitan Miki',
  'mister_no':                      'Mister No',
  'tex':                            'Tex Willer',
  'kriminal':                       'Kriminal (comics)',
  'satanik':                        'Satanik',
  'ang_panday':                     'Ang Panday',
  'axa':                            'Axa (comics)',
  'garth':                          'Garth (comics)',
  'kabur':                          'Kabur',
  'saint_seiya':                    'Saint Seiya',
  'getter_robo':                    'Getter Robo',
  'tiger_mask':                     'Tiger Mask',
  'devilman':                       'Devilman',
  'mazinger_z':                     'Mazinger Z',
  'cyborg_009':                     'Cyborg 009',
  'one_punch_man':                  'One-Punch Man',
  'my_hero_academia':               'My Hero Academia',
};

function toSlug(str) {
  if (!str) return '';
  return String(str).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

// ── Wikipedia REST API call ───────────────────────────────────────────────────

function fetchWikiSummary(title) {
  return new Promise((resolve, reject) => {
    const encoded = encodeURIComponent(title.replace(/ /g, '_'));
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
    const options = {
      headers: {
        'User-Agent': 'PanelProfits/1.0 (comic book financial terminal; research@panelprofits.com)',
        'Accept': 'application/json',
      },
    };

    https.get(url, options, (res) => {
      let body = '';
      res.on('data', d => { body += d; });
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            resolve(null);
          }
        } else if (res.statusCode === 404) {
          resolve(null);
        } else {
          resolve(null);
        }
      });
    }).on('error', reject);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Try multiple Wikipedia title candidates ───────────────────────────────────

async function resolveWikiCover(seriesTitle, wikipediaTitle) {
  const candidates = [];

  // 1. Explicit override from record
  if (wikipediaTitle) candidates.push(wikipediaTitle);

  // 2. Slug-based lookup in TITLE_MAP
  const slug = toSlug(seriesTitle);
  if (TITLE_MAP[slug]) candidates.push(TITLE_MAP[slug]);

  // 3. Raw series title (useful for many European series)
  if (!candidates.includes(seriesTitle)) candidates.push(seriesTitle);

  for (const title of candidates) {
    const summary = await fetchWikiSummary(title);
    await sleep(150);

    if (summary && summary.thumbnail && summary.thumbnail.source) {
      const url = summary.thumbnail.source;
      // Only accept Wikimedia Commons images
      if (url.includes('upload.wikimedia.org')) {
        return { url, resolvedTitle: title };
      }
    }
  }

  return null;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('='.repeat(60));
  console.log('FOREIGN WIKI COVER RESOLVER');
  if (DRY_RUN) console.log('** DRY RUN — no writes **');
  console.log('='.repeat(60));

  // Load all foreign variants with their series info, excluding already-resolved ones
  const { rows: variants } = await pool.query(`
    SELECT
      v.id         AS variant_id,
      i.id         AS issue_id,
      w.name       AS series_title,
      w.country,
      w.language,
      i.year       AS publication_year,
      i.foreign_canonical_key
    FROM comic_instrument_market_artifacts v
    JOIN pp_issues i  ON i.id = v.issue_id
    JOIN pp_series  w  ON w.id = i.work_id
    WHERE w.origin_era = 'foreign'
      AND i.foreign_canonical_key IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM pf_cover_evidence ce
        WHERE ce.variant_id = v.id
          AND ce.status = 'resolved'
      )
    ORDER BY w.country, w.name
  `);

  console.log(`\nForeign variants needing covers: ${variants.length}`);

  if (variants.length === 0) {
    console.log('All foreign variants already have cover evidence. Done.');
    await pool.end();
    return;
  }

  const stats = { resolved: 0, not_found: 0, errors: 0 };

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    const pct = Math.round((i / variants.length) * 100);
    process.stdout.write(`\r[${pct}%] ${i + 1}/${variants.length} | resolved: ${stats.resolved} | not_found: ${stats.not_found}`);

    try {
      const result = await resolveWikiCover(v.series_title, null);

      if (result) {
        if (!DRY_RUN) {
          await pool.query(`
            INSERT INTO pf_cover_evidence (id, variant_id, image_url, image_source, status, created_at)
            VALUES ($1, $2, $3, 'wikipedia', 'resolved', NOW())
            ON CONFLICT (variant_id) DO UPDATE SET
              image_url    = EXCLUDED.image_url,
              image_source = EXCLUDED.image_source,
              status       = EXCLUDED.status
          `, [randomUUID(), v.variant_id, result.url]);
        }
        stats.resolved++;
        console.log(`\n  ✓ [${v.country}] ${v.series_title} → ${result.url.slice(0, 80)}…`);
      } else {
        stats.not_found++;
        console.log(`\n  ✗ [${v.country}] ${v.series_title} — not found on Wikipedia`);
      }
    } catch (err) {
      stats.errors++;
      console.log(`\n  ! [${v.country}] ${v.series_title} — error: ${err.message}`);
    }
  }

  console.log('\n\n' + '='.repeat(60));
  console.log('SUMMARY');
  console.log(`  Resolved:   ${stats.resolved}`);
  console.log(`  Not found:  ${stats.not_found}`);
  console.log(`  Errors:     ${stats.errors}`);
  console.log('='.repeat(60));

  await pool.end();
}

main().catch(err => { console.error('FATAL:', err.message); process.exit(1); });
