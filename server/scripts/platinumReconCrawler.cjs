'use strict';

const pg = require('pg');
const fs = require('fs');
const path = require('path');
const { getPlatinumSeries, buildQueryVariants } = require('./platinumSeriesKeys.cjs');

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_POOLER_URL });
const CRAWLBASE_API_TOKEN = process.env.CRAWLBASE_API_TOKEN;

const DOMAIN_TAXONOMY = {
  auction_house: [
    'heritage', 'ha.com', 'comicconnect', 'comiclink', 'hakes',
    'milehighcomics', 'goldenagecomics', 'metropoliscomics',
    'pedigreecomics', 'westfieldcomics', 'comics.com', 'mycomicshop',
  ],
  marketplace: [
    'ebay', 'hipcomic', 'whatnot', 'mercari', 'etsy', 'amazon',
    'craigslist', 'facebook',
  ],
  aggregator: [
    'gocollect', 'pricecharting', 'cbr', 'comicbookrealm',
    'comicspriceguide', 'overstreet', 'gpanalysis',
  ],
  population_report: [
    'cgccomics', 'cbcscomics', 'pgxcomics', 'beckett',
  ],
};

function classifyDomain(hostname) {
  const h = (hostname || '').toLowerCase();
  for (const [cat, patterns] of Object.entries(DOMAIN_TAXONOMY)) {
    if (patterns.some((p) => h.includes(p))) return cat;
  }
  return 'unknown';
}

function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function detectGrader(text) {
  const t = (text || '').toUpperCase();
  const graders = [];
  if (t.includes('CGC') || t.includes('CERTIFIED GUARANTY')) graders.push('CGC');
  if (t.includes('CBCS') || t.includes('COMICS GUARANTY')) graders.push('CBCS');
  if (t.includes('PGX')) graders.push('PGX');
  return graders.length > 0 ? graders.join(',') : null;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function crawlbaseFetch(url) {
  if (!CRAWLBASE_API_TOKEN) throw new Error('CRAWLBASE_API_TOKEN not set');
  const apiUrl = `https://api.crawlbase.com/?token=${CRAWLBASE_API_TOKEN}&url=${encodeURIComponent(url)}`;
  const resp = await fetch(apiUrl, { headers: { 'Accept': 'text/html' } });
  if (!resp.ok) {
    throw new Error(`Crawlbase returned ${resp.status} for ${url}`);
  }
  return resp.text();
}

function parseGoogleResults(html) {
  const results = [];
  const blockRegex = /<div[^>]*\bclass="[^"]*\bg\b[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/gi;
  const hrefRegex = /href="(https?:\/\/[^"]+)"/i;
  const titleRegex = /<h3[^>]*>([\s\S]*?)<\/h3>/i;
  const snippetRegex = /<div[^>]*class="[^"]*VwiC3b[^"]*"[^>]*>([\s\S]*?)<\/div>/i;

  let match;
  while ((match = blockRegex.exec(html)) !== null) {
    const block = match[1];
    const urlMatch = hrefRegex.exec(block);
    const titleMatch = titleRegex.exec(block);
    const snippetMatch = snippetRegex.exec(block);
    if (!urlMatch) continue;
    const url = urlMatch[1];
    if (url.includes('google.com') || url.includes('accounts.')) continue;
    results.push({
      url,
      title: titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '',
      snippet: snippetMatch ? snippetMatch[1].replace(/<[^>]+>/g, '').trim() : '',
    });
  }

  if (results.length === 0) {
    const simpleHref = /<a\s+href="(https?:\/\/(?!www\.google)[^"]+)"/gi;
    let m;
    while ((m = simpleHref.exec(html)) !== null) {
      const url = m[1];
      if (!results.find((r) => r.url === url)) {
        results.push({ url, title: '', snippet: '' });
      }
    }
  }
  return results;
}

function parseBingResults(html) {
  const results = [];
  const blockRegex = /<li[^>]*class="[^"]*b_algo[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
  const hrefRegex = /href="(https?:\/\/[^"]+)"/i;
  const titleRegex = /<h2[^>]*>([\s\S]*?)<\/h2>/i;
  const snippetRegex = /<div[^>]*class="[^"]*b_caption[^"]*"[^>]*>([\s\S]*?)<\/div>/i;

  let match;
  while ((match = blockRegex.exec(html)) !== null) {
    const block = match[1];
    const urlMatch = hrefRegex.exec(block);
    const titleMatch = titleRegex.exec(block);
    const snippetMatch = snippetRegex.exec(block);
    if (!urlMatch) continue;
    const url = urlMatch[1];
    if (url.includes('bing.com') || url.includes('microsoft.com')) continue;
    results.push({
      url,
      title: titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '',
      snippet: snippetMatch ? snippetMatch[1].replace(/<[^>]+>/g, '').trim() : '',
    });
  }
  return results;
}

async function fetchSearchPage(engine, query, page) {
  let url;
  if (engine === 'google') {
    const start = page === 2 ? '&start=10' : '';
    url = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=10${start}`;
  } else {
    const first = page === 2 ? '&first=11' : '';
    url = `https://www.bing.com/search?q=${encodeURIComponent(query)}${first}`;
  }
  try {
    const html = await crawlbaseFetch(url);
    return engine === 'google' ? parseGoogleResults(html) : parseBingResults(html);
  } catch (err) {
    console.warn(`  [WARN] ${engine} page ${page} failed for "${query}": ${err.message}`);
    return [];
  }
}

async function upsertResult(client, seriesKey, queryUsed, result) {
  const domain = extractDomain(result.url);
  const category = classifyDomain(domain);
  const grader = detectGrader(result.title + ' ' + result.snippet);

  await client.query(
    `INSERT INTO platinum_source_discovery
       (series_key, discovered_domain, example_url, grading_company_detected,
        domain_category, result_title, result_snippet, query_used)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT DO NOTHING`,
    [
      seriesKey,
      domain,
      result.url.slice(0, 1000),
      grader,
      category,
      (result.title || '').slice(0, 500),
      (result.snippet || '').slice(0, 1000),
      queryUsed,
    ]
  );
}

async function generateEcosystemMap() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(`
      SELECT
        discovered_domain,
        domain_category,
        COUNT(DISTINCT series_key) AS series_hit_count,
        COUNT(DISTINCT query_used) AS distinct_queries_matched,
        BOOL_OR(grading_company_detected IS NOT NULL) AS has_grade_signals,
        ARRAY_AGG(DISTINCT grading_company_detected) FILTER (WHERE grading_company_detected IS NOT NULL) AS grading_companies_seen,
        COUNT(*) AS total_hits
      FROM platinum_source_discovery
      GROUP BY discovered_domain, domain_category
      ORDER BY series_hit_count DESC, total_hits DESC
    `);

    const totalResults = await client.query('SELECT COUNT(*) FROM platinum_source_discovery');

    const domainDensity = rows.map((r) => ({
      domain: r.discovered_domain,
      category: r.domain_category || 'unknown',
      series_hit_count: parseInt(r.series_hit_count),
      distinct_queries_matched: parseInt(r.distinct_queries_matched),
      has_grade_signals: r.has_grade_signals,
      has_price_signals: r.has_grade_signals,
      grading_companies_seen: r.grading_companies_seen || [],
    }));

    const byCategory = {};
    for (const cat of ['auction_house', 'marketplace', 'aggregator', 'population_report', 'unknown']) {
      byCategory[cat] = domainDensity
        .filter((d) => d.category === cat)
        .slice(0, 10)
        .map((d) => d.domain);
    }

    const topWithSignals = domainDensity
      .filter((d) => d.has_grade_signals)
      .slice(0, 8);

    const recommendation = topWithSignals.map(
      (d) =>
        `Build adapter for: ${d.domain} (${d.category}, ${d.series_hit_count} series hits, grade+price signals for: ${(d.grading_companies_seen || []).join('/')})`
    );

    if (recommendation.length === 0) {
      recommendation.push('No grade+price signals detected yet — run harvester scripts to populate staging data');
    }

    const map = {
      generated_at: new Date().toISOString(),
      total_results_indexed: parseInt(totalResults.rows[0].count),
      domain_density: domainDensity,
      by_category: byCategory,
      adapter_build_recommendation: recommendation,
    };

    const reportPath = path.join(process.cwd(), 'reports', 'platinum_source_ecosystem_map.json');
    fs.writeFileSync(reportPath, JSON.stringify(map, null, 2));
    console.log(`\n✅ Ecosystem map written to: ${reportPath}`);
    return map;
  } finally {
    client.release();
  }
}

async function main() {
  const RATE_LIMIT_MS = 1500;
  let totalIndexed = 0;
  let requestCount = 0;

  console.log('=== PLATINUM SOURCE RECON CRAWLER ===');
  console.log('Mapping where graded Platinum artifacts trade across the web.\n');

  if (!CRAWLBASE_API_TOKEN) {
    console.error('ERROR: CRAWLBASE_API_TOKEN not set');
    process.exit(1);
  }

  const series = await getPlatinumSeries();
  console.log(`Found ${series.length} distinct platinum series to investigate.\n`);

  const client = await pool.connect();

  try {
    for (const s of series) {
      const queries = buildQueryVariants(s.displayName);
      console.log(`\n[${s.seriesKey}] — ${s.displayName}`);

      for (const query of queries) {
        for (const engine of ['google', 'bing']) {
          for (const page of [1, 2]) {
            requestCount++;
            process.stdout.write(`  ${engine} p${page}: "${query.slice(0, 50)}"... `);

            const results = await fetchSearchPage(engine, query, page);
            let inserted = 0;
            for (const result of results) {
              try {
                await upsertResult(client, s.seriesKey, query, result);
                inserted++;
                totalIndexed++;
              } catch (err) {
                // silent — duplicate or constraint
              }
            }

            console.log(`${results.length} results, ${inserted} stored`);
            await sleep(RATE_LIMIT_MS);
          }
        }
      }
    }
  } finally {
    client.release();
  }

  console.log(`\n📊 Total results indexed: ${totalIndexed}`);
  console.log('Generating ecosystem map...');

  const map = await generateEcosystemMap();

  console.log('\n=== DOMAIN DENSITY RANKING ===');
  for (const d of map.domain_density.slice(0, 15)) {
    console.log(
      `  ${d.domain.padEnd(30)} [${d.category.padEnd(16)}]  ${String(d.series_hit_count).padStart(3)} series hits  grade=${d.has_grade_signals ? 'YES' : 'no '}`
    );
  }

  console.log('\n=== ADAPTER RECOMMENDATIONS ===');
  for (const rec of map.adapter_build_recommendation) {
    console.log(`  → ${rec}`);
  }

  console.log('\nRecon complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
