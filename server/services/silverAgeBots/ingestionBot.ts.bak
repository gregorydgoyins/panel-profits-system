/**
 * SILVER AGE INGESTION BOT
 * Loads REAL comics from verified Kaggle CSV datasets
 * Silver Age: 1956-1970
 * 
 * Sources:
 * - DC Comics CSV: Silver Age portion with creator credits
 * - Marvel Comics CSV: Silver Age portion with creator credits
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
  const yearMatch = dateStr.match(/\b(19[5-7]\d)\b/);
  if (yearMatch) {
    return parseInt(yearMatch[1]);
  }
  return null;
}

function extractIssueNumber(issueName: string): string {
  const hashMatch = issueName.match(/#(\d+)/);
  if (hashMatch) return hashMatch[1];
  
  const volMatch = issueName.match(/Vol \d+ (\d+)/);
  if (volMatch) return volMatch[1];
  
  const numMatch = issueName.match(/\((\d+)\)$/);
  if (numMatch) return numMatch[1];
  
  return '1';
}

function isSilverAge(year: number | null): boolean {
  return year !== null && year >= 1956 && year <= 1970;
}

function generateComicId(publisher: string, series: string, issueNum: string, year: number | null): string {
  const cleanPub = publisher.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanSeries = series.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30);
  const cleanYear = year || 'unk';
  return `sa-${cleanPub}-${cleanSeries}-${issueNum}-${cleanYear}`;
}

async function loadDCComics(): Promise<DCComic[]> {
  const csvPath = '/home/runner/workspace/attached_assets/Complete_DC_Comic_Books_1759077008758.csv';
  
  if (!fs.existsSync(csvPath)) {
    console.log('   DC CSV not found');
    return [];
  }
  
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').slice(1);
  
  const comics: DCComic[] = [];
  
  for (const line of lines) {
    if (!line.trim()) continue;
    
    const fields = parseCSVLine(line);
    const year = extractYear(fields[12] || '');
    
    if (isSilverAge(year)) {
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
  const lines = content.split('\n').slice(1);
  
  const comics: MarvelComic[] = [];
  
  for (const line of lines) {
    if (!line.trim()) continue;
    
    const fields = parseCSVLine(line);
    const year = extractYear(fields[3] || '');
    
    const activeYears = fields[1] || '';
    const activeYearMatch = activeYears.match(/\(?(19[5-7]\d)/);
    const seriesStartYear = activeYearMatch ? parseInt(activeYearMatch[1]) : null;
    
    if (isSilverAge(year) || isSilverAge(seriesStartYear)) {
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
  const limit = options?.limit || 100000;
  const publishers = options?.publishers || ['DC', 'Marvel', 'All'];
  
  console.log(`📥 SILVER AGE INGESTION: Loading REAL Silver Age comics from CSV`);
  console.log(`   Publishers: ${publishers.join(', ')}`);
  console.log(`   Limit: ${limit}`);
  
  let ingested = 0;
  let skipped = 0;
  
  if (publishers.some(p => ['DC', 'All'].includes(p))) {
    console.log('\n   Loading DC Comics...');
    const dcComics = await loadDCComics();
    console.log(`   Found ${dcComics.length} Silver Age DC comics in CSV`);
    
    for (const comic of dcComics.slice(0, limit)) {
      try {
        const year = extractYear(comic.releaseDate);
        const issueNumber = extractIssueNumber(comic.issueName);
        const id = generateComicId('DC Comics', comic.categoryTitle, issueNumber, year);
        
        await sql`
          INSERT INTO silver_age_comics (
            id, publisher, series, title, issue_number, cover_year,
            writer, penciler, inker, cover_artist, letterer, colorist, editor,
            status, ingestion_source, source_urls, country
          ) VALUES (
            ${id},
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
            ${JSON.stringify([comic.issueLink])},
            'USA'
          )
          ON CONFLICT (id) DO NOTHING
        `;
        ingested++;
      } catch (error) {
        skipped++;
      }
    }
  }
  
  if (publishers.some(p => ['Marvel', 'All'].includes(p))) {
    console.log('\n   Loading Marvel Comics...');
    const marvelComics = await loadMarvelComics();
    console.log(`   Found ${marvelComics.length} Silver Age Marvel comics in CSV`);
    
    for (const comic of marvelComics.slice(0, limit - ingested)) {
      try {
        const year = extractYear(comic.publishDate);
        const issueNumber = extractIssueNumber(comic.issueTitle);
        const id = generateComicId('Marvel Comics', comic.comicName, issueNumber, year);
        
        await sql`
          INSERT INTO silver_age_comics (
            id, publisher, series, title, issue_number, cover_year,
            writer, penciler, cover_artist,
            status, ingestion_source, country
          ) VALUES (
            ${id},
            'Marvel Comics',
            ${comic.comicName},
            ${comic.issueTitle},
            ${issueNumber},
            ${year},
            ${comic.writer || null},
            ${comic.penciler || null},
            ${comic.coverArtist || null},
            'ingested',
            'Marvel API (Kaggle)',
            'USA'
          )
          ON CONFLICT (id) DO NOTHING
        `;
        ingested++;
      } catch (error) {
        skipped++;
      }
    }
  }
  
  console.log(`\n📥 SILVER AGE INGESTION: Complete`);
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
    FROM silver_age_comics
  `;
  
  const byPublisher = await sql`
    SELECT publisher, COUNT(*) as count
    FROM silver_age_comics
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
