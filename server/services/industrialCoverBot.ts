import pLimit from 'p-limit';
// NEON DISABLED
import { dbPool } from "../lib/dbPool";
import { sql } from 'drizzle-orm';
import { comicCovers, manifestSeries } from '../../shared/schema.js';




interface CoverJob {
  publisher: string;
  series: string;
  issueNumber: number;
  seriesId: string;
  era: string;
}

interface CoverResult {
  job: CoverJob;
  coverUrl: string;
  source: string;
  valid: boolean;
}

interface BotStats {
  startTime: number;
  totalJobs: number;
  coversFound: number;
  coversStored: number;
  errors: number;
  bySource: Record<string, number>;
  currentBatch: number;
  estimatedPerHour: number;
}

const stats: BotStats = {
  startTime: Date.now(),
  totalJobs: 0,
  coversFound: 0,
  coversStored: 0,
  errors: 0,
  bySource: {},
  currentBatch: 0,
  estimatedPerHour: 0,
};

const VALIDATED_COLLECTIONS = [
  'comics',
  'comicbooks',
  'goldenagecomics',
  'digitalcomicmuseum',
  'comicbookplus',
];

async function searchArchiveByKeywords(
  query: string,
  page: number = 1,
  rows: number = 100
): Promise<{ identifier: string; title: string; imageUrl: string }[]> {
  try {
    const encoded = encodeURIComponent(query);
    const url = `https://archive.org/advancedsearch.php?q=${encoded}+mediatype:texts&fl[]=identifier,title&sort[]=downloads+desc&rows=${rows}&page=${page}&output=json`;
    
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'PanelProfits/2.0 IndustrialCoverBot' }
    });
    
    if (!res.ok) return [];
    
    const data = await res.json();
    const docs = data?.response?.docs || [];
    
    return docs.map((doc: any) => ({
      identifier: doc.identifier,
      title: doc.title || doc.identifier,
      imageUrl: `https://archive.org/services/img/${doc.identifier}`
    }));
  } catch {
    return [];
  }
}

async function directArchiveSearch(series: string, issue: number): Promise<string | null> {
  try {
    const seriesClean = series.replace(/[^a-zA-Z0-9\s]/g, '').toLowerCase();
    const query = `${seriesClean} ${issue} comic`;
    const results = await searchArchiveByKeywords(query, 1, 5);
    
    if (results.length > 0) {
      const url = results[0].imageUrl;
      const valid = await validateCover(url);
      if (valid) return url;
    }
    
    return null;
  } catch {
    return null;
  }
}

async function digitalComicMuseumSearch(series: string, issue: number): Promise<string | null> {
  try {
    const seriesClean = series.toLowerCase().replace(/[^a-z0-9\s]/g, '');
    const results = await searchArchiveByKeywords(
      `"${seriesClean}" collection:digitalcomicmuseum`,
      1,
      10
    );
    
    for (const r of results) {
      const titleLower = r.title.toLowerCase();
      if (titleLower.includes(issue.toString()) || 
          titleLower.includes(`#${issue}`) ||
          titleLower.includes(`no${issue}`)) {
        const valid = await validateCover(r.imageUrl);
        if (valid) return r.imageUrl;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

async function comicBookPlusSearch(series: string, issue: number): Promise<string | null> {
  try {
    const seriesClean = series.toLowerCase().replace(/[^a-z0-9\s]/g, '');
    const results = await searchArchiveByKeywords(
      `"${seriesClean}" collection:comicbookplus`,
      1,
      10
    );
    
    for (const r of results) {
      const titleLower = r.title.toLowerCase();
      if (titleLower.includes(issue.toString()) || 
          titleLower.includes(`#${issue}`) ||
          titleLower.includes(`no${issue}`)) {
        const valid = await validateCover(r.imageUrl);
        if (valid) return r.imageUrl;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

async function goldenAgeSearch(series: string, issue: number): Promise<string | null> {
  try {
    const seriesClean = series.toLowerCase().replace(/[^a-z0-9\s]/g, '');
    const results = await searchArchiveByKeywords(
      `"${seriesClean}" collection:goldenagecomics`,
      1,
      10
    );
    
    for (const r of results) {
      const titleLower = r.title.toLowerCase();
      if (titleLower.includes(issue.toString()) || 
          titleLower.includes(`#${issue}`) ||
          titleLower.includes(`no${issue}`)) {
        const valid = await validateCover(r.imageUrl);
        if (valid) return r.imageUrl;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

async function validateCover(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': 'PanelProfits/2.0' }
    });
    
    if (!res.ok) return false;
    
    const contentType = res.headers.get('content-type') || '';
    const size = parseInt(res.headers.get('content-length') || '0');
    
    return contentType.startsWith('image/') && size > 3000;
  } catch {
    return false;
  }
}

async function getSeriesBatch(batchSize: number, offset: number = 0): Promise<CoverJob[]> {

  
  try {

      SELECT 
        ms.id,
        ms.publisher,
        ms.title,
        ms.era,
        ms.first_issue,
        ms.last_issue,
        ms.total_issues,
        COALESCE(ms.cover_count, 0) as cover_count
      FROM manifest_series ms
      WHERE ms.total_issues > COALESCE(ms.cover_count, 0)
      ORDER BY 
        CASE WHEN ms.era = 'Golden Age' THEN 1
             WHEN ms.era = 'Silver Age' THEN 2
             WHEN ms.era = 'Bronze Age' THEN 3
             ELSE 4 END,
        ms.total_issues DESC
      LIMIT ${batchSize}
      OFFSET ${offset}
    `);
    
    const jobs: CoverJob[] = [];
    
    for (const row of series.rows as any[]) {
      const startIssue = (row.cover_count || 0) + 1;
      const endIssue = Math.min(startIssue + 3, row.last_issue || row.total_issues || 10);
      
      for (let issueNum = startIssue; issueNum <= endIssue; issueNum++) {
        jobs.push({
          publisher: row.publisher,
          series: row.title,
          issueNumber: issueNum,
          seriesId: row.id,
          era: row.era || 'Unknown'
        });
      }
    }
    
    return jobs;
  } catch (error) {
    console.error('🏭 [IndustrialBot] Error fetching series batch:', error);
    return [];
  }
}

async function bulkStoreCover(results: CoverResult[]): Promise<number> {

  
  let stored = 0;
  
  for (const r of results) {
    if (!r.valid || !r.coverUrl) continue;
    
    try {

        INSERT INTO comic_covers (publisher, series, issue_number, cover_url, source, verified, created_at)
        VALUES (${r.job.publisher}, ${r.job.series}, ${r.job.issueNumber}, ${r.coverUrl}, ${r.source}, true, NOW())
        ON CONFLICT (publisher, series, issue_number) DO UPDATE SET
          cover_url = EXCLUDED.cover_url,
          source = EXCLUDED.source,
          verified = true
      `);
      stored++;
      stats.bySource[r.source] = (stats.bySource[r.source] || 0) + 1;
    } catch {
      stats.errors++;
    }
  }
  
  return stored;
}

async function updateSeriesCoverCounts(seriesUpdates: Map<string, number>): Promise<void> {

  
  for (const [seriesId, count] of seriesUpdates) {
    try {

        UPDATE manifest_series 
        SET cover_count = COALESCE(cover_count, 0) + ${count}
        WHERE id = ${seriesId}
      `);
    } catch {
    }
  }
}

async function findCoverForIssue(job: CoverJob): Promise<CoverResult | null> {
  const sources = [
    { name: 'archive-direct', fn: () => directArchiveSearch(job.series, job.issueNumber) },
  ];
  
  if (job.era === 'Golden Age') {
    sources.unshift(
      { name: 'dcm', fn: () => digitalComicMuseumSearch(job.series, job.issueNumber) },
      { name: 'cbp', fn: () => comicBookPlusSearch(job.series, job.issueNumber) },
      { name: 'golden', fn: () => goldenAgeSearch(job.series, job.issueNumber) }
    );
  }
  
  for (const source of sources) {
    try {
      const url = await source.fn();
      if (url) {
        return { job, coverUrl: url, source: source.name, valid: true };
      }
    } catch {
    }
  }
  
  return null;
}

export async function runIndustrialCoverBot(): Promise<void> {
  console.log('🏭 [IndustrialBot] Starting INDUSTRIAL-STRENGTH cover ingestion...');
  console.log('🏭 [IndustrialBot] Target: 10,000+ covers per hour');
  console.log('🏭 [IndustrialBot] Strategy: Direct keyword search (no prefetch)');
  
  stats.startTime = Date.now();
  
  const BATCH_SIZE = 50;
  const CONCURRENCY = 15;
  const limit = pLimit(CONCURRENCY);
  
  let offset = 0;
  
  while (true) {
    stats.currentBatch++;
    const jobs = await getSeriesBatch(BATCH_SIZE, offset);
    
    if (jobs.length === 0) {
      console.log('🏭 [IndustrialBot] No more series to process. Waiting 5 minutes...');
      await new Promise(r => setTimeout(r, 300000));
      offset = 0;
      continue;
    }
    
    const uniqueSeries = new Set(jobs.map(j => j.series)).size;
    console.log(`🏭 [IndustrialBot] Batch ${stats.currentBatch}: Processing ${jobs.length} issues from ${uniqueSeries} series`);
    
    const results: CoverResult[] = [];
    const seriesUpdates = new Map<string, number>();
    
    const tasks = jobs.map(job => 
      limit(async () => {
        stats.totalJobs++;
        
        const result = await findCoverForIssue(job);
        
        if (result) {
          stats.coversFound++;
          results.push(result);
          seriesUpdates.set(job.seriesId, (seriesUpdates.get(job.seriesId) || 0) + 1);
        }
      })
    );
    
    await Promise.all(tasks);
    
    const stored = await bulkStoreCover(results);
    stats.coversStored += stored;
    
    await updateSeriesCoverCounts(seriesUpdates);
    
    const elapsed = (Date.now() - stats.startTime) / 1000 / 3600;
    stats.estimatedPerHour = Math.round(stats.coversStored / Math.max(elapsed, 0.01));
    
    console.log(`🏭 [IndustrialBot] Batch ${stats.currentBatch}: ${stored} covers stored (${stats.coversStored} total, ~${stats.estimatedPerHour}/hour)`);
    if (Object.keys(stats.bySource).length > 0) {
      console.log(`🏭 [IndustrialBot] Sources: ${JSON.stringify(stats.bySource)}`);
    }
    
    offset += BATCH_SIZE;
    
    await new Promise(r => setTimeout(r, 2000));
  }
}

export function getIndustrialBotStats(): BotStats {
  const elapsed = (Date.now() - stats.startTime) / 1000 / 3600;
  stats.estimatedPerHour = Math.round(stats.coversStored / Math.max(elapsed, 0.01));
  return { ...stats };
}

export async function startIndustrialCoverBot(): Promise<void> {
  console.log('🏭 [IndustrialBot] Initializing in 15 seconds...');
  await new Promise(r => setTimeout(r, 15000));
  
  runIndustrialCoverBot().catch(err => {
    console.error('🏭 [IndustrialBot] Fatal error:', err);
  });
}
