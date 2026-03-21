/**
 * PriceCharting Series Discovery Script
 *
 * Discovers comic series on PriceCharting by searching a set of seed terms,
 * extracting unique console-name values (each = one series), and writing
 * new entries to canon/ingestion/SERIES_ALLOWLIST.json.
 *
 * Usage:
 *   npx tsx server/scripts/discoverSeries.ts --letter=A
 *   npx tsx server/scripts/discoverSeries.ts --letter=B --dry-run
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const BASE = 'https://www.pricecharting.com/api';
const ALLOWLIST_PATH = resolve('canon/ingestion/SERIES_ALLOWLIST.json');

const DELAY_MS = 600;

function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms));
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function publisherFromName(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('dc comics') || n.includes('detective comics') || n.includes('vertigo') || n.includes('wildstorm')) return 'DC';
  if (n.includes('marvel')) return 'Marvel';
  if (n.includes('image')) return 'Image';
  if (n.includes('dark horse')) return 'Dark Horse';
  if (n.includes('idw')) return 'IDW';
  if (n.includes('boom')) return 'BOOM!';
  if (n.includes('dynamite')) return 'Dynamite';
  if (n.includes('valiant')) return 'Valiant';
  if (n.includes('charlton')) return 'Charlton';
  if (n.includes('dell')) return 'Dell';
  if (n.includes('gold key')) return 'Gold Key';
  if (n.includes('archie')) return 'Archie';
  return 'Unknown';
}

// Strip "Comic Books " prefix from console-name to get the series name
function seriesNameFromConsoleName(consoleName: string): string {
  return consoleName.replace(/^Comic Books\s+/i, '').trim();
}

async function searchProducts(query: string): Promise<any[]> {
  const url = `${BASE}/products?q=${encodeURIComponent(query)}&t=${TOKEN}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const d = await res.json();
    return d.products || [];
  } catch {
    return [];
  }
}

// Generate search terms for a given starting letter
function seedTermsForLetter(letter: string): string[] {
  const L = letter.toUpperCase();
  const seeds: Record<string, string[]> = {
    A: [
      'action comics', 'adventure comics', 'adventures of', 'amazing spider',
      'amazing fantasy', 'amazing adventures', 'amazing tales', 'amazing mystery',
      'avengers', 'alpha flight', 'alias', 'angel', 'ant-man', 'aquaman',
      'all-star', 'all star', 'atom', 'arak', 'armor wars', 'arion',
      'alien', 'aliens', 'a-team', 'alf', 'alix', 'all select',
      'amazing man', 'amazing high', 'american splendor', 'american century',
      'annihilation', 'ant-man and wasp', 'apocalypse', 'april',
    ],
    B: [
      'batman', 'batgirl', 'black panther', 'black widow', 'birds of prey',
      'blue beetle', 'brave and bold', 'buck rogers',
    ],
    // Add more letters as needed
  };
  return seeds[L] || [`${L.toLowerCase()}`];
}

async function discoverSeries(letter: string): Promise<Map<string, string>> {
  const terms = seedTermsForLetter(letter);
  const seriesMap = new Map<string, string>(); // consoleName → seriesName

  console.log(`[DISCOVER] Searching ${terms.length} seed terms for letter "${letter}"...`);

  for (const term of terms) {
    process.stdout.write(`  → "${term}" `);
    const products = await searchProducts(term);
    let found = 0;

    for (const p of products) {
      const cn: string = p['console-name'] || '';
      if (!cn.toLowerCase().includes('comic')) continue;
      if (seriesMap.has(cn)) continue;

      const seriesName = seriesNameFromConsoleName(cn);
      if (!seriesName.toUpperCase().startsWith(letter.toUpperCase())) continue;

      seriesMap.set(cn, seriesName);
      found++;
    }

    console.log(`(${found} new series, total=${seriesMap.size})`);
    await sleep(DELAY_MS);
  }

  return seriesMap;
}

function loadAllowlist(): { version: string; lastUpdated: string; series: any[] } {
  const raw = readFileSync(ALLOWLIST_PATH, 'utf8');
  return JSON.parse(raw);
}

function saveAllowlist(data: { version: string; lastUpdated: string; series: any[] }): void {
  data.lastUpdated = new Date().toISOString();
  writeFileSync(ALLOWLIST_PATH, JSON.stringify(data, null, 2));
}

async function main() {
  if (!TOKEN) {
    console.error('[DISCOVER] PRICECHARTING_API_TOKEN not set');
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const letterArg = args.find(a => a.startsWith('--letter='))?.split('=')[1] || 'A';
  const dryRun = args.includes('--dry-run');
  const letter = letterArg.toUpperCase();

  console.log(`\n${'='.repeat(60)}`);
  console.log(`  PRICECHARTING SERIES DISCOVERY — letter "${letter}"`);
  console.log(`  Mode: ${dryRun ? 'DRY Run (no writes)' : 'LIVE'}`);
  console.log('='.repeat(60) + '\n');

  const discovered = await discoverSeries(letter);
  console.log(`\n[DISCOVER] Found ${discovered.size} series starting with "${letter}"`);

  const allowlist = loadAllowlist();
  const existingSlugs = new Set(allowlist.series.map((s: any) => s.slug));
  const existingNames = new Set(allowlist.series.map((s: any) => s.name.toLowerCase()));

  const toAdd: any[] = [];
  let nextPriority = Math.max(...allowlist.series.map((s: any) => s.priority || 1)) + 1;

  for (const [consoleName, seriesName] of discovered) {
    const slug = slugify(seriesName);
    if (existingSlugs.has(slug) || existingNames.has(seriesName.toLowerCase())) {
      console.log(`  [SKIP] Already in allowlist: ${seriesName}`);
      continue;
    }

    const publisher = publisherFromName(consoleName);
    const entry = { slug, name: seriesName, publisher, priority: nextPriority++ };
    toAdd.push(entry);
    console.log(`  [ADD] ${seriesName} (${publisher})`);
  }

  console.log(`\n[DISCOVER] ${toAdd.length} new series to add, ${discovered.size - toAdd.length} already present`);

  if (toAdd.length === 0) {
    console.log('[DISCOVER] Nothing to add. Done.');
    return;
  }

  if (dryRun) {
    console.log('\n[DRY RUN] Would add:');
    toAdd.forEach(e => console.log(`  ${e.name} → ${e.slug}`));
    return;
  }

  allowlist.series.push(...toAdd);
  saveAllowlist(allowlist);
  console.log(`\n[DISCOVER] ✓ Wrote ${allowlist.series.length} total series to SERIES_ALLOWLIST.json`);
  console.log('[DISCOVER] Run the ingestion engine to process new series.');
}

main().catch(err => { console.error(err); process.exit(1); });
