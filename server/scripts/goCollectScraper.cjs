'use strict';

/**
 * goCollectScraper.cjs
 *
 * Authenticates with GoCollect using email/password, then:
 *   1. Scrapes blog/category/comics for news stories → ppib_stories
 *   2. Probes api.gocollect.com with authenticated session for price data
 *
 * Run:  node server/scripts/goCollectScraper.cjs
 * Opts: --dry-run     Print without writing
 *       --pages=N     How many blog pages to scrape (default: 3)
 *       --api-test    After login, test the API subdomain and print response
 */

const pg      = require('pg');
const https   = require('https');
const http    = require('http');
const zlib    = require('zlib');
const url_mod = require('url');
const crypto  = require('crypto');

const DRY_RUN  = process.argv.includes('--dry-run');
const API_TEST = process.argv.includes('--api-test');
const PAGES    = (() => {
  const a = process.argv.find(a => a.startsWith('--pages='));
  return a ? parseInt(a.split('=')[1], 10) : 3;
})();

const GC_EMAIL    = process.env.GOCOLLECT_EMAIL;
const GC_PASSWORD = process.env.GOCOLLECT_PASSWORD;
const GC_TOKEN    = process.env.GOCOLLECT_API_TOKEN;

if (!GC_EMAIL || !GC_PASSWORD) {
  console.error('FATAL: GOCOLLECT_EMAIL and GOCOLLECT_PASSWORD must be set');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });

// ── HTTP helpers ──────────────────────────────────────────────────────────────

function request(options, body = null) {
  return new Promise((resolve, reject) => {
    const mod = options.protocol === 'http:' ? http : https;
    const req = mod.request(options, res => {
      const enc = res.headers['content-encoding'];
      let stream = res;
      if (enc === 'gzip')    stream = res.pipe(zlib.createGunzip());
      if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
      if (enc === 'br')      stream = res.pipe(zlib.createBrotliDecompress());
      const chunks = [];
      stream.on('data', c => chunks.push(c));
      stream.on('end', () => resolve({
        status:  res.statusCode,
        headers: res.headers,
        body:    Buffer.concat(chunks).toString('utf8'),
      }));
      stream.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(25000, () => { req.destroy(new Error('timeout')); });
    if (body) req.write(body);
    req.end();
  });
}

// Cookie jar — very minimal
class CookieJar {
  constructor() { this._jar = {}; }
  ingest(setCookieHeaders) {
    if (!setCookieHeaders) return;
    const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
    for (const h of list) {
      const [pair] = h.split(';');
      const eq = pair.indexOf('=');
      if (eq < 0) continue;
      const k = pair.slice(0, eq).trim();
      const v = pair.slice(eq + 1).trim();
      this._jar[k] = v;
    }
  }
  header() {
    return Object.entries(this._jar).map(([k, v]) => `${k}=${v}`).join('; ');
  }
}

const jar = new CookieJar();

const BASE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  'Accept-Encoding': 'gzip, deflate, br',
};

function headersWithCookies(extra = {}) {
  return { ...BASE_HEADERS, Cookie: jar.header(), ...extra };
}

async function get(urlStr) {
  const u = new url_mod.URL(urlStr);
  const res = await request({
    protocol: u.protocol,
    hostname: u.hostname,
    path:     u.pathname + u.search,
    method:   'GET',
    headers:  headersWithCookies({ Accept: 'text/html,application/xhtml+xml' }),
  });
  jar.ingest(res.headers['set-cookie']);
  return res;
}

async function post(urlStr, formData) {
  const u    = new url_mod.URL(urlStr);
  const body = new URLSearchParams(formData).toString();
  const res  = await request({
    protocol: u.protocol,
    hostname: u.hostname,
    path:     u.pathname + u.search,
    method:   'POST',
    headers:  headersWithCookies({
      Accept:         'text/html,application/xhtml+xml',
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(body),
    }),
  }, body);
  jar.ingest(res.headers['set-cookie']);
  return res;
}

async function apiGet(urlStr) {
  const u = new url_mod.URL(urlStr);
  const res = await request({
    protocol: u.protocol,
    hostname: u.hostname,
    path:     u.pathname + u.search,
    method:   'GET',
    headers:  headersWithCookies({
      Accept:          'application/json',
      Authorization:   `Bearer ${GC_TOKEN}`,
      Referer:         'https://gocollect.com/',
    }),
  });
  return res;
}

// ── HTML parsers ──────────────────────────────────────────────────────────────

function extractCsrf(html) {
  const m1 = html.match(/name="_token"[^>]*value="([^"]+)"/);
  if (m1) return m1[1];
  const m2 = html.match(/value="([^"]+)"[^>]*name="_token"/);
  if (m2) return m2[1];
  const m3 = html.match(/name="csrf-token"\s+content="([^"]+)"/);
  if (m3) return m3[1];
  const m4 = html.match(/content="([^"]+)"\s+name="csrf-token"/);
  if (m4) return m4[1];
  return null;
}

function parseArticles(html) {
  const articles = [];

  // GoCollect blog uses article cards — extract href + title + date + image
  const cardRe = /<a[^>]+href="(https:\/\/gocollect\.com\/blog\/[^"/][^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  const seen   = new Set();
  let m;

  while ((m = cardRe.exec(html)) !== null) {
    const href    = m[1];
    const inner   = m[2];

    if (seen.has(href)) continue;
    if (/category|tag|page=/.test(href)) continue;
    seen.add(href);

    // Extract title from h2/h3/h4 inside the anchor
    const titleM = inner.match(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/i);
    const title  = titleM ? titleM[1].replace(/<[^>]+>/g, '').trim() : null;
    if (!title || title.length < 10) continue;

    // Extract date
    const dateM = inner.match(/(\w+ \d+,\s*\d{4})/);
    const date  = dateM ? new Date(dateM[1]) : null;

    // Extract image
    const imgM = inner.match(/src="(https:\/\/[^"]+(?:jpg|jpeg|png|webp)[^"]*)"/i);
    const img  = imgM ? imgM[1] : null;

    // Extract short summary
    const paraM = inner.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const summary = paraM ? paraM[1].replace(/<[^>]+>/g, '').trim().slice(0, 400) : null;

    articles.push({ href, title, date, img, summary });
  }

  return articles;
}

// ── Ensure GoCollect source exists ───────────────────────────────────────────

async function ensureSource() {
  const SOURCE_ID = 'gocollect-blog';
  const { rows } = await pool.query(
    `SELECT id FROM ppib_sources WHERE id = $1`, [SOURCE_ID]
  );
  if (rows.length === 0) {
    await pool.query(`
      INSERT INTO ppib_sources
        (id, name, url, feed_url, feed_type, source_type, category, region,
         language, reliability, polling_tier, polling_interval_minutes,
         is_active, created_at, updated_at)
      VALUES
        ($1,'GoCollect Blog','https://gocollect.com/blog/category/comics',
         NULL,'html_scrape','market_data','comic_news','USA','en',
         'verified','standard',120,true,NOW(),NOW())
    `, [SOURCE_ID]);
    console.log('  Created ppib_sources entry: gocollect-blog');
  }
  return SOURCE_ID;
}

// ── Upsert story ─────────────────────────────────────────────────────────────

async function upsertStory(sourceId, article) {
  const guid = crypto.createHash('sha1').update(article.href).digest('hex');

  await pool.query(`
    INSERT INTO ppib_stories
      (id, source_id, source_name, source_url, headline, normalized_summary,
       published_at, ingested_at, language, event_type, story_type,
       confidence_score, is_processed, created_at)
    VALUES
      ($1,$2,'GoCollect Blog',$3,$4,$5,$6,NOW(),'en',
       'market_insight','price_analysis',75,false,NOW())
    ON CONFLICT (id) DO UPDATE
      SET headline           = EXCLUDED.headline,
          normalized_summary = EXCLUDED.normalized_summary,
          published_at       = COALESCE(EXCLUDED.published_at, ppib_stories.published_at)
  `, [
    guid,
    sourceId,
    article.href,
    article.title,
    article.summary || article.title,
    article.date || null,
  ]);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== GoCollect Scraper ===');
  console.log(`Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE'} | Pages: ${PAGES}`);

  // ── Step 1: Get CSRF token ────────────────────────────────────────────────
  console.log('\nStep 1: Fetching login page...');
  const loginPage = await get('https://gocollect.com/login');
  const csrf = extractCsrf(loginPage.body);
  if (!csrf) { console.error('  FATAL: No CSRF token found'); process.exit(1); }
  console.log(`  CSRF: ${csrf.slice(0, 16)}...`);

  // ── Step 2: Log in ────────────────────────────────────────────────────────
  console.log('\nStep 2: Authenticating...');
  const loginRes = await post('https://gocollect.com/login', {
    _token:   csrf,
    email:    GC_EMAIL,
    password: GC_PASSWORD,
    remember: 'on',
  });

  if (loginRes.status === 302 && loginRes.headers.location?.includes('login')) {
    console.error('  FATAL: Login failed — check credentials');
    process.exit(1);
  }

  const authed = jar.header().includes('gocollect') || loginRes.status === 302;
  console.log(`  Status: ${loginRes.status} | Cookies: ${Object.keys(jar._jar).join(', ')}`);

  // ── Step 3: API test (if requested) ──────────────────────────────────────
  if (API_TEST) {
    console.log('\nStep 3: Testing api.gocollect.com with authenticated session...');
    for (const ep of [
      'https://api.gocollect.com/v1/collectibles?limit=1',
      'https://api.gocollect.com/v1/insights/item/223124?grade=9.8',
    ]) {
      try {
        const r = await apiGet(ep);
        console.log(`  ${r.status} ${ep}`);
        console.log(`  ${r.body.slice(0, 300)}`);
      } catch (e) {
        console.log(`  ERROR ${ep}: ${e.message}`);
      }
    }
  }

  // ── Step 4: Scrape blog pages ─────────────────────────────────────────────
  console.log(`\nStep 4: Scraping ${PAGES} blog page(s)...`);
  const allArticles = [];

  for (let page = 1; page <= PAGES; page++) {
    const pageUrl = page === 1
      ? 'https://gocollect.com/blog/category/comics'
      : `https://gocollect.com/blog/category/comics?page=${page}`;

    console.log(`  Page ${page}: ${pageUrl}`);
    const res     = await get(pageUrl);
    const articles = parseArticles(res.body);
    console.log(`    Found ${articles.length} articles`);
    allArticles.push(...articles);

    if (page < PAGES) await new Promise(r => setTimeout(r, 1500));
  }

  console.log(`\nTotal articles scraped: ${allArticles.length}`);
  allArticles.forEach(a => console.log(`  [${a.date?.toISOString().slice(0,10) || 'no-date'}] ${a.title}`));

  // ── Step 5: Write to DB ───────────────────────────────────────────────────
  if (!DRY_RUN && allArticles.length > 0) {
    console.log('\nStep 5: Writing to ppib_stories...');
    const sourceId = await ensureSource();
    let written = 0;
    for (const article of allArticles) {
      await upsertStory(sourceId, article);
      written++;
    }
    console.log(`  Written: ${written} stories`);

    // Update last_polled_at
    await pool.query(
      `UPDATE ppib_sources SET last_polled_at=NOW(), last_success_at=NOW(), updated_at=NOW() WHERE id=$1`,
      ['gocollect-blog']
    );
  } else if (DRY_RUN) {
    console.log('\n[DRY RUN] No writes performed.');
  }

  await pool.end();
  console.log('\nDone.');
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
