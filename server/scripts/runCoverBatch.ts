#!/usr/bin/env tsx
/**
 * Run Cover Bot Batch
 * Fetches comic covers from multiple sources
 */

import pLimit from 'p-limit';

interface CoverResult {
  series: string;
  issue: string;
  coverUrl: string | null;
  source: string | null;
  success: boolean;
}

const stats = {
  processed: 0,
  found: 0,
  failed: 0,
  sources: { locg: 0, gcd: 0, archive: 0 }
};

async function validateCover(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { 
      method: 'HEAD',
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': 'PanelProfits/1.0 CoverBot' }
    });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type') || '';
    const size = parseInt(res.headers.get('content-length') || '0');
    return contentType.startsWith('image/') && size > 5000;
  } catch {
    return false;
  }
}

async function fetchLOCG(series: string, issue: string): Promise<string | null> {
  try {
    const query = `${series} ${issue}`.replace(/[^\w\s]/g, '');
    const url = `https://leagueofcomicgeeks.com/search?keyword=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0' },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/src="(https:\/\/s3\.amazonaws\.com\/comicgeeks\/comics\/covers\/[^"]+)"/);
    if (match && await validateCover(match[1])) {
      stats.sources.locg++;
      return match[1];
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchGCD(series: string, issue: string): Promise<string | null> {
  try {
    const query = `${series} ${issue}`;
    const url = `https://www.comics.org/searchNew/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0' },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/src="(https:\/\/files1\.comics\.org\/img\/gcd\/covers_by_id\/[^"]+)"/);
    if (match && await validateCover(match[1])) {
      stats.sources.gcd++;
      return match[1];
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchArchive(series: string, issue: string): Promise<string | null> {
  try {
    const query = `${series} ${issue} comic`;
    const url = `https://archive.org/search?query=${encodeURIComponent(query)}&output=json&rows=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PanelProfits/1.0' },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return null;
    const data = await res.json() as any;
    if (data.response?.docs?.[0]?.identifier) {
      const id = data.response.docs[0].identifier;
      const coverUrl = `https://archive.org/services/img/${id}`;
      if (await validateCover(coverUrl)) {
        stats.sources.archive++;
        return coverUrl;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function processSeries(series: string, issue: string): Promise<CoverResult> {
  stats.processed++;
  
  let coverUrl = await fetchLOCG(series, issue);
  let source = 'locg';
  
  if (!coverUrl) {
    coverUrl = await fetchGCD(series, issue);
    source = 'gcd';
  }
  
  if (!coverUrl) {
    coverUrl = await fetchArchive(series, issue);
    source = 'archive';
  }
  
  if (coverUrl) {
    stats.found++;
    return { series, issue, coverUrl, source, success: true };
  }
  
  stats.failed++;
  return { series, issue, coverUrl: null, source: null, success: false };
}

const SAMPLE_COMICS = [
  { series: 'Amazing Spider-Man', issues: ['1', '129', '252', '300', '361', '583'] },
  { series: 'Batman', issues: ['1', '232', '404', '497', '608', '655'] },
  { series: 'X-Men', issues: ['1', '94', '137', '141', '266', '282'] },
  { series: 'Action Comics', issues: ['1', '252', '583', '775', '1000'] },
  { series: 'Detective Comics', issues: ['27', '38', '359', '400', '880'] },
  { series: 'Fantastic Four', issues: ['1', '48', '52', '112'] },
  { series: 'Incredible Hulk', issues: ['1', '181', '340', '377'] },
  { series: 'Avengers', issues: ['1', '4', '57', '181', '196'] },
  { series: 'Justice League', issues: ['1', '22', '75'] },
  { series: 'Walking Dead', issues: ['1', '19', '48', '100'] },
  { series: 'Spawn', issues: ['1', '9', '174'] },
  { series: 'Saga', issues: ['1', '12', '37'] },
  { series: 'Watchmen', issues: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] },
  { series: 'Sandman', issues: ['1', '8', '19', '50', '75'] },
  { series: 'New Mutants', issues: ['87', '98'] },
  { series: 'Iron Man', issues: ['1', '55', '128', '282'] },
  { series: 'Thor', issues: ['1', '126', '337', '411'] },
  { series: 'Captain America', issues: ['1', '100', '117'] },
  { series: 'Green Lantern', issues: ['76', '87'] },
  { series: 'Flash', issues: ['105', '123', '139'] },
  { series: 'Wonder Woman', issues: ['1', '98', '178'] },
  { series: 'Teen Titans', issues: ['1', '44'] },
  { series: 'Daredevil', issues: ['1', '131', '168', '181'] },
  { series: 'Wolverine', issues: ['1', '10', '75'] },
  { series: 'Swamp Thing', issues: ['37', '21'] },
  { series: 'Preacher', issues: ['1', '66'] },
  { series: 'Y The Last Man', issues: ['1', '60'] },
  { series: 'Invincible', issues: ['1', '144'] },
  { series: 'Hellboy', issues: ['1'] },
  { series: 'Sin City', issues: ['1'] },
];

function generateBatch(size: number): Array<{ series: string; issue: string }> {
  const batch: Array<{ series: string; issue: string }> = [];
  
  for (const comic of SAMPLE_COMICS) {
    for (const issue of comic.issues) {
      batch.push({ series: comic.series, issue });
    }
  }
  
  for (const comic of SAMPLE_COMICS) {
    for (let i = 1; i <= 50 && batch.length < size; i++) {
      batch.push({ series: comic.series, issue: String(i) });
    }
  }
  
  while (batch.length < size) {
    const comic = SAMPLE_COMICS[Math.floor(Math.random() * SAMPLE_COMICS.length)];
    const issue = String(Math.floor(Math.random() * 500) + 1);
    batch.push({ series: comic.series, issue });
  }
  
  return batch.slice(0, size);
}

async function main() {
  const BATCH_SIZE = parseInt(process.argv[2] || '1250');
  const CONCURRENCY = 10;
  
  console.log('═'.repeat(60));
  console.log('🦉 N.I.T.E. O.W.L. COVER BOT');
  console.log('═'.repeat(60));
  console.log(`Batch size: ${BATCH_SIZE} | Concurrency: ${CONCURRENCY}`);
  console.log('');
  
  const batch = generateBatch(BATCH_SIZE);
  const limit = pLimit(CONCURRENCY);
  const startTime = Date.now();
  
  console.log('🔍 Processing covers...\n');
  
  const promises = batch.map((item, idx) => 
    limit(async () => {
      const result = await processSeries(item.series, item.issue);
      if (idx % 50 === 0 || result.success) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const rate = (stats.processed / parseFloat(elapsed)).toFixed(1);
        console.log(`[${stats.processed}/${BATCH_SIZE}] ${elapsed}s | ${rate}/s | Found: ${stats.found} | ${result.success ? '✅' : '⬜'} ${item.series} #${item.issue}`);
      }
      return result;
    })
  );
  
  const results = await Promise.all(promises);
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  
  console.log('\n' + '═'.repeat(60));
  console.log('📊 BATCH COMPLETE');
  console.log('═'.repeat(60));
  console.log(`Total Processed: ${stats.processed}`);
  console.log(`Covers Found:    ${stats.found} (${((stats.found / stats.processed) * 100).toFixed(1)}%)`);
  console.log(`Failed:          ${stats.failed}`);
  console.log(`Time:            ${elapsed}s`);
  console.log(`Rate:            ${(stats.processed / parseFloat(elapsed)).toFixed(1)} comics/sec`);
  console.log('');
  console.log('Sources:');
  console.log(`  LOCG:    ${stats.sources.locg}`);
  console.log(`  GCD:     ${stats.sources.gcd}`);
  console.log(`  Archive: ${stats.sources.archive}`);
  console.log('═'.repeat(60));
}

main().catch(console.error);
