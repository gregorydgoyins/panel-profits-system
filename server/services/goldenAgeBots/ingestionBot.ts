/**
 * GOLDEN AGE INGESTION BOT
 * Loads REAL comics from verified Kaggle CSV datasets
 * NO AI generation - only real, verified data
 * 
 * Sources:
 * - DC Comics CSV: 53,399 comics with creator credits
 * - Marvel Comics CSV: 40,505 comics with creator credits
 */

// NEON DISABLED
import * as fs from 'fs';
import * as path from 'path';

const sql = dbPool;

interface DCComic {
  categoryTitle: string;
  issueName: string;
  issueLink: string;
  pencilers: string;
  coverArtists: string;
  inkers: string;
  writers: string;
  editors: string;
  letterers: string;
  colourists: string;
  releaseDate: string;
  comicSeries: string;
}

interface MarvelComic {
  comicName: string;
  activeYears: string;
  issueTitle: string;
  publishDate: string;
  issueDescription: string;
  penciler: string;
  writer: string;
  coverArtist: string;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function extractYear(dateStr: string): number | null {
  if (!dateStr) return null;
  
  // Match patterns like "1951", "May, 1951", "November 01, 1944"
  const yearMatch = dateStr.match(/\b(19[3-5]\d)\b/);
  if (yearMatch) {
    return parseInt(yearMatch[1]);
  }
  return null;
}

function extractIssueNumber(issueName: string): string {
  // Match patterns like "#1", "#14", "Vol 1 1"
  const hashMatch = issueName.match(/#(\d+)/);
  if (hashMatch) return hashMatch[1];
  
  const volMatch = issueName.match(/Vol \d+ (\d+)/);
  if (volMatch) return volMatch[1];
  
  const numMatch = issueName.match(/\((\d+)\)$/);
  if (numMatch) return numMatch[1];
  
  return '1';
}

function isGoldenAge(year: number | null): boolean {
  return year !== null && year >= 1938 && year <= 1956;
}

async function loadDCComics(): Promise<DCComic[]> {
  const csvPath = '/home/runner/workspace/attached_assets/Complete_DC_Comic_Books_1759077008758.csv';
  
  if (!fs.existsSync(csvPath)) {
    console.log('   DC CSV not found');
    return [];
  }
  
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').slice(1); // Skip header
  
  const comics: DCComic[] = [];
  
  for (const line of lines) {
    if (!line.trim()) continue;
    
    const fields = parseCSVLine(line);
    // DC CSV: Release_Date is at index 12 (0-indexed)
    const year = extractYear(fields[12] || '');
    
    if (isGoldenAge(year)) {
      comics.push({
        categoryTitle: fields[0] || '',
        issueName: fields[1] || '',
        issueLink: fields[2] || '',
        pencilers: fields[3] || '',
        coverArtists: fields[4] || '',
        inkers: fields[5] || '',
        writers: fields[6] || '',
        editors: fields[7] || '',
        letterers: fields[9] || '',
        colourists: fields[10] || '',
        releaseDate: fields[12] || '',
        comicSeries: fields[13] || ''
      });
    }
  }
  
  return comics;
}

async function loadMarvelComics(): Promise<MarvelComic[]> {
  const csvPath = '/home/runner/workspace/attached_assets/Marvel_Comics_1759075495436.csv';
  
  if (!fs.existsSync(csvPath)) {
    console.log('   Marvel CSV not found');
    return [];
  }
  
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').slice(1); // Skip header
  
  const comics: MarvelComic[] = [];
  
  for (const line of lines) {
    if (!line.trim()) continue;
    
    const fields = parseCSVLine(line);
    const year = extractYear(fields[3] || '');
    
    // Also check active_years field for historical reprints
    const activeYears = fields[1] || '';
    const activeYearMatch = activeYears.match(/\(?(19[3-5]\d)/);
    const seriesStartYear = activeYearMatch ? parseInt(activeYearMatch[1]) : null;
    
    if (isGoldenAge(year) || isGoldenAge(seriesStartYear)) {
      comics.push({
        comicName: fields[0] || '',
        activeYears: fields[1] || '',
        issueTitle: fields[2] || '',
        publishDate: fields[3] || '',
        issueDescription: fields[4] || '',
        penciler: fields[5] || '',
        writer: fields[6] || '',
        coverArtist: fields[7] || ''
      });
    }
  }
  
  return comics;
}

export async function runIngestionBot(options?: {
  publishers?: string[];
  limit?: number;
}): Promise<{ ingested: number, skipped: number }> {
  const limit = options?.limit || 10000;
  const publishers = options?.publishers || ['DC', 'Marvel', 'Timely'];
  
  console.log(`📥 INGESTION BOT: Loading REAL Golden Age comics from CSV`);
  console.log(`   Publishers: ${publishers.join(', ')}`);
  console.log(`   Limit: ${limit}`);
  
  let ingested = 0;
  let skipped = 0;
  
  // Load DC Comics
  if (publishers.some(p => ['DC', 'All'].includes(p))) {
    console.log('\n   Loading DC Comics...');
    const dcComics = await loadDCComics();
    console.log(`   Found ${dcComics.length} Golden Age DC comics in CSV`);
    
    for (const comic of dcComics.slice(0, limit)) {
      try {
        const year = extractYear(comic.releaseDate);
        const issueNumber = extractIssueNumber(comic.issueName);
        
        await sql`
          INSERT INTO golden_age_comics (
            publisher, series, title, issue_number, cover_year,
            writer, penciler, inker, cover_artist, letterer, colorist, editor,
            status, ingestion_source, source_urls
          ) VALUES (
            'DC Comics',
            ${comic.categoryTitle},
            ${comic.issueName},
            ${issueNumber},
            ${year},
            ${comic.writers || null},
            ${comic.pencilers || null},
            ${comic.inkers || null},
            ${comic.coverArtists || null},
            ${comic.letterers || null},
            ${comic.colourists || null},
            ${comic.editors || null},
            'ingested',
            'DC Fandom Wiki (Kaggle)',
            ${JSON.stringify([comic.issueLink])}
          )
          ON CONFLICT DO NOTHING
        `;
        ingested++;
      } catch (error) {
        skipped++;
      }
    }
  }
  
  // Load Marvel/Timely Comics
  if (publishers.some(p => ['Marvel', 'Timely', 'All'].includes(p))) {
    console.log('\n   Loading Marvel/Timely Comics...');
    const marvelComics = await loadMarvelComics();
    console.log(`   Found ${marvelComics.length} Golden Age Marvel comics in CSV`);
    
    for (const comic of marvelComics.slice(0, limit - ingested)) {
      try {
        const year = extractYear(comic.publishDate);
        const issueNumber = extractIssueNumber(comic.issueTitle);
        
        // Determine if Timely (pre-1961) or Marvel
        const publisher = year && year < 1961 ? 'Timely Comics' : 'Marvel Comics';
        
        await sql`
          INSERT INTO golden_age_comics (
            publisher, series, title, issue_number, cover_year,
            writer, penciler, cover_artist,
            status, ingestion_source
          ) VALUES (
            ${publisher},
            ${comic.comicName},
            ${comic.issueTitle},
            ${issueNumber},
            ${year},
            ${comic.writer || null},
            ${comic.penciler || null},
            ${comic.coverArtist || null},
            'ingested',
            'Marvel API (Kaggle)'
          )
          ON CONFLICT DO NOTHING
        `;
        ingested++;
      } catch (error) {
        skipped++;
      }
    }
  }
  
  console.log(`\n📥 INGESTION BOT: Complete`);
  console.log(`   Ingested: ${ingested}`);
  console.log(`   Skipped: ${skipped}`);
  
  return { ingested, skipped };
}

export async function getIngestionStatus(): Promise<{
  totalIngested: number;
  byPublisher: Record<string, number>;
  pendingVerification: number;
}> {
  const stats = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'ingested') as pending
    FROM golden_age_comics
  `;
  
  const byPublisher = await sql`
    SELECT publisher, COUNT(*) as count
    FROM golden_age_comics
    GROUP BY publisher
  `;
  
  const publisherCounts: Record<string, number> = {};
  for (const row of byPublisher) {
    publisherCounts[row.publisher] = parseInt(row.count);
  }
  
  return {
    totalIngested: parseInt(stats[0].total) || 0,
    byPublisher: publisherCounts,
    pendingVerification: parseInt(stats[0].pending) || 0
  };
}

export const ingestionBot = {
  run: runIngestionBot,
  getStatus: getIngestionStatus
};
