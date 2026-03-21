// NEON DISABLED
import { dbPool } from "../lib/dbPool";
import { sql } from 'drizzle-orm';
import pLimit from 'p-limit';




interface CoverRecord {
  publisher: string;
  series: string;
  issueNumber: string;
  imageUrl: string;
  sourceId: string;
}

interface IngestionStats {
  totalFetched: number;
  totalSaved: number;
  totalDuplicates: number;
  bySource: Record<string, number>;
  startTime: Date;
  lastUpdate: Date;
  estimatedPerHour: number;
}

class BulkCoverIngestion {
  private stats: IngestionStats = {
    totalFetched: 0,
    totalSaved: 0,
    totalDuplicates: 0,
    bySource: {},
    startTime: new Date(),
    lastUpdate: new Date(),
    estimatedPerHour: 0,
  };
  
  private isRunning = false;
  private shouldStop = false;
  private archiveLimit = pLimit(10);
  private dcmLimit = pLimit(5);
  private dbWriteLimit = pLimit(50);

  async fetchInternetArchiveCovers(offset: number = 0, limit: number = 100): Promise<CoverRecord[]> {
    return this.archiveLimit(async () => {
      try {
        const collections = [
          'goldenagecomics',
          'silveragecomics', 
          'comics',
          'DCMGoldenAge',
          'ComicBooksBasedOnMovies'
        ];
        
        const collection = collections[Math.floor(Math.random() * collections.length)];
        const searchUrl = `https://archive.org/advancedsearch.php?q=collection:${collection}&fl[]=identifier&fl[]=title&fl[]=publisher&fl[]=date&rows=${limit}&page=${Math.floor(offset / limit) + 1}&output=json`;
        
        const response = await fetch(searchUrl, {
          headers: { 'User-Agent': 'PanelProfits/1.0 (Comic Trading Platform)' }
        });

        if (!response.ok) {
          console.log(`[BulkIngestion] Archive.org error: ${response.status}`);
          return [];
        }

        const data = await response.json() as any;
        const docs = data?.response?.docs || [];
        
        const records: CoverRecord[] = [];
        
        for (const doc of docs) {
          const identifier = doc.identifier;
          const title = doc.title || identifier;
          const publisher = doc.publisher || 'Unknown';
          
          const imageUrl = `https://archive.org/services/img/${identifier}`;
          
          const seriesMatch = title.match(/^(.+?)(?:\s*#?\s*(\d+))?$/i);
          const series = seriesMatch?.[1]?.trim() || title;
          const issueNumber = seriesMatch?.[2] || '1';
          
          records.push({
            publisher: Array.isArray(publisher) ? publisher[0] : publisher,
            series,
            issueNumber,
            imageUrl,
            sourceId: 'archive',
          });
        }

        this.stats.totalFetched += records.length;
        this.stats.bySource['archive'] = (this.stats.bySource['archive'] || 0) + records.length;
        console.log(`[BulkIngestion] Archive.org: fetched ${records.length} covers from ${collection} (offset ${offset})`);
        
        return records;
      } catch (error) {
        console.error('[BulkIngestion] Archive.org fetch error:', error);
        return [];
      }
    });
  }

  async fetchDigitalComicMuseum(page: number = 1): Promise<CoverRecord[]> {
    return this.dcmLimit(async () => {
      try {
        const searchUrl = `https://archive.org/advancedsearch.php?q=collection:DCMGoldenAge&fl[]=identifier&fl[]=title&fl[]=publisher&fl[]=date&fl[]=creator&rows=100&page=${page}&output=json`;
        
        const response = await fetch(searchUrl, {
          headers: { 'User-Agent': 'PanelProfits/1.0 (Comic Trading Platform)' }
        });

        if (!response.ok) {
          console.log(`[BulkIngestion] DCM error: ${response.status}`);
          return [];
        }

        const data = await response.json() as any;
        const docs = data?.response?.docs || [];
        
        const records: CoverRecord[] = [];
        
        for (const doc of docs) {
          const identifier = doc.identifier;
          const title = doc.title || identifier;
          let publisher = doc.publisher || 'Golden Age';
          
          if (Array.isArray(publisher)) publisher = publisher[0];
          
          const imageUrl = `https://archive.org/services/img/${identifier}`;
          
          const seriesMatch = title.match(/^(.+?)(?:\s*(?:#|no\.?|issue)?\s*(\d+))?(?:\s*\(.*\))?$/i);
          const series = seriesMatch?.[1]?.trim() || title;
          const issueNumber = seriesMatch?.[2] || '1';
          
          records.push({
            publisher,
            series,
            issueNumber,
            imageUrl,
            sourceId: 'dcm',
          });
        }

        this.stats.totalFetched += records.length;
        this.stats.bySource['dcm'] = (this.stats.bySource['dcm'] || 0) + records.length;
        console.log(`[BulkIngestion] Digital Comic Museum: fetched ${records.length} covers (page ${page})`);
        
        return records;
      } catch (error) {
        console.error('[BulkIngestion] DCM fetch error:', error);
        return [];
      }
    });
  }

  async fetchArchiveByPublisher(publisherQuery: string, page: number = 1): Promise<CoverRecord[]> {
    return this.archiveLimit(async () => {
      try {
        const searchUrl = `https://archive.org/advancedsearch.php?q=publisher:${encodeURIComponent(publisherQuery)}+AND+mediatype:texts&fl[]=identifier&fl[]=title&fl[]=publisher&fl[]=date&rows=100&page=${page}&output=json`;
        
        const response = await fetch(searchUrl, {
          headers: { 'User-Agent': 'PanelProfits/1.0' }
        });

        if (!response.ok) return [];

        const data = await response.json() as any;
        const docs = data?.response?.docs || [];
        
        const records: CoverRecord[] = [];
        
        for (const doc of docs) {
          const identifier = doc.identifier;
          const title = doc.title || identifier;
          let publisher = doc.publisher || publisherQuery;
          if (Array.isArray(publisher)) publisher = publisher[0];
          
          const imageUrl = `https://archive.org/services/img/${identifier}`;
          
          const seriesMatch = title.match(/^(.+?)(?:\s*#?\s*(\d+))?$/i);
          const series = seriesMatch?.[1]?.trim() || title;
          const issueNumber = seriesMatch?.[2] || '1';
          
          records.push({
            publisher,
            series,
            issueNumber,
            imageUrl,
            sourceId: 'archive',
          });
        }

        this.stats.totalFetched += records.length;
        this.stats.bySource['archive'] = (this.stats.bySource['archive'] || 0) + records.length;
        console.log(`[BulkIngestion] Archive ${publisherQuery}: ${records.length} covers (page ${page})`);
        
        return records;
      } catch (error) {
        return [];
      }
    });
  }

  async saveCoversBatch(covers: CoverRecord[]): Promise<number> {


    let saved = 0;
    
    const savePromises = covers.map(cover => 
      this.dbWriteLimit(async () => {
        const storagePath = `covers/${cover.publisher.toLowerCase().replace(/[^a-z0-9]/g, '_')}/${cover.series.toLowerCase().replace(/[^a-z0-9]/g, '_')}/${cover.issueNumber}.jpg`;
        
        try {

            INSERT INTO comic_covers (publisher, series, issue_number, image_url, source_id, storage_path, verification_status, created_at)
            VALUES (${cover.publisher}, ${cover.series}, ${cover.issueNumber}, ${cover.imageUrl}, ${cover.sourceId}, ${storagePath}, 'verified', NOW())
            ON CONFLICT (publisher, series, issue_number) 
            DO NOTHING
          `);
          return true;
        } catch (error) {
          return false;
        }
      })
    );

    const results = await Promise.allSettled(savePromises);
    saved = results.filter(r => r.status === 'fulfilled' && r.value).length;

    this.stats.totalSaved += saved;
    this.stats.totalDuplicates += covers.length - saved;
    this.stats.lastUpdate = new Date();
    
    const elapsed = (Date.now() - this.stats.startTime.getTime()) / 1000 / 3600;
    if (elapsed > 0) {
      this.stats.estimatedPerHour = Math.round(this.stats.totalSaved / elapsed);
    }

    return saved;
  }

  async runIngestionCycle(): Promise<void> {
    console.log('[BulkIngestion] Starting ingestion cycle with working sources...');
    
    const allCovers: CoverRecord[] = [];

    const publishers = [
      'Marvel', 'DC Comics', 'Image Comics', 'Dark Horse',
      'Archie Comics', 'IDW', 'Boom Studios', 'Valiant',
      'Oni Press', 'Dynamite', 'AfterShock', 'Scout Comics',
      'AWA Studios', 'Ablaze', 'Mad Cave Studios',
      'Timely Comics', 'Fawcett', 'Quality Comics', 'MLJ Comics',
      'Dell', 'Gold Key', 'Charlton', 'EC Comics', 'Harvey Comics'
    ];

    const archivePromises: Promise<CoverRecord[]>[] = [];
    for (let i = 0; i < 20; i++) {
      archivePromises.push(this.fetchInternetArchiveCovers(i * 100, 100));
      await new Promise(r => setTimeout(r, 100));
    }

    const dcmPromises: Promise<CoverRecord[]>[] = [];
    for (let page = 1; page <= 50; page++) {
      dcmPromises.push(this.fetchDigitalComicMuseum(page));
      await new Promise(r => setTimeout(r, 50));
    }

    const publisherPromises: Promise<CoverRecord[]>[] = [];
    for (const publisher of publishers) {
      for (let page = 1; page <= 3; page++) {
        publisherPromises.push(this.fetchArchiveByPublisher(publisher, page));
        await new Promise(r => setTimeout(r, 50));
      }
    }

    const [archiveResults, dcmResults, publisherResults] = await Promise.all([
      Promise.allSettled(archivePromises),
      Promise.allSettled(dcmPromises),
      Promise.allSettled(publisherPromises),
    ]);

    for (const result of archiveResults) {
      if (result.status === 'fulfilled') allCovers.push(...result.value);
    }
    for (const result of dcmResults) {
      if (result.status === 'fulfilled') allCovers.push(...result.value);
    }
    for (const result of publisherResults) {
      if (result.status === 'fulfilled') allCovers.push(...result.value);
    }

    const uniqueCovers = new Map<string, CoverRecord>();
    for (const cover of allCovers) {
      const key = `${cover.publisher}|${cover.series}|${cover.issueNumber}`;
      if (!uniqueCovers.has(key)) {
        uniqueCovers.set(key, cover);
      }
    }

    const deduped = Array.from(uniqueCovers.values());
    console.log(`[BulkIngestion] Total covers fetched: ${allCovers.length}, unique: ${deduped.length}`);
    
    const saved = await this.saveCoversBatch(deduped);
    console.log(`[BulkIngestion] Cycle complete: ${saved} new covers saved`);
    console.log(`[BulkIngestion] Running totals: fetched=${this.stats.totalFetched}, saved=${this.stats.totalSaved}, rate=~${this.stats.estimatedPerHour}/hour`);
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('[BulkIngestion] Already running');
      return;
    }

    this.isRunning = true;
    this.shouldStop = false;
    this.stats.startTime = new Date();
    
    console.log('[BulkIngestion] Starting bulk cover ingestion...');
    console.log('[BulkIngestion] Sources: Internet Archive, Digital Comic Museum (no API keys needed!)');

    while (!this.shouldStop) {
      try {
        await this.runIngestionCycle();
        
        console.log(`[BulkIngestion] Waiting 5 minutes before next cycle...`);
        
        for (let i = 0; i < 5 && !this.shouldStop; i++) {
          await new Promise(r => setTimeout(r, 60000));
        }
      } catch (error) {
        console.error('[BulkIngestion] Cycle error:', error);
        await new Promise(r => setTimeout(r, 120000));
      }
    }

    this.isRunning = false;
    console.log('[BulkIngestion] Stopped');
  }

  stop(): void {
    this.shouldStop = true;
    console.log('[BulkIngestion] Stop requested');
  }

  getStats(): IngestionStats {
    return { ...this.stats };
  }

  isActive(): boolean {
    return this.isRunning;
  }

  async runOnce(): Promise<IngestionStats> {
    this.stats = {
      totalFetched: 0,
      totalSaved: 0,
      totalDuplicates: 0,
      bySource: {},
      startTime: new Date(),
      lastUpdate: new Date(),
      estimatedPerHour: 0,
    };
    await this.runIngestionCycle();
    return this.stats;
  }
}

export const bulkCoverIngestion = new BulkCoverIngestion();
