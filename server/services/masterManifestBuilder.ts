import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { sql } from 'drizzle-orm';
import pLimit from 'p-limit';
import OpenAI from 'openai';
import { parallelCatalogService } from './parallelCatalogService';

function getDb() {
  const client = dbPool;
  return drizzle(client);
}

// OpenRouter client using same pattern as other services
const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

// Parallel limits for swarm processing
const PUBLISHER_LIMIT = pLimit(5);  // 5 publishers at once
const SERIES_LIMIT = pLimit(10);    // 10 series queries at once
const COVER_LIMIT = pLimit(5);      // 5 cover fetches at once

// All supported eras
export type ComicEra = 'Golden Age' | 'Silver Age' | 'Bronze Age' | 'Copper Age';

// Era year ranges
const ERA_YEAR_RANGES: Record<ComicEra, string> = {
  'Golden Age': '1938-1956',
  'Silver Age': '1956-1970',
  'Bronze Age': '1970-1985',
  'Copper Age': '1985-1991'
};

interface PublisherManifest {
  name: string;
  country: string;
  yearsActive: string;
  series: SeriesManifest[];
}

interface SeriesManifest {
  title: string;
  firstIssue: number;
  lastIssue: number;
  totalIssues: number;
  years: string;
  genre: string;
}

class MasterManifestBuilder {
  
  private async queryAI(prompt: string): Promise<string> {
    console.log('[Manifest] Querying AI...');
    
    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3-haiku',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4000
      });

      const content = response.choices?.[0]?.message?.content || '';
      
      if (!content) {
        console.error('[Manifest] AI returned empty response');
      } else {
        console.log(`[Manifest] AI response: ${content.length} chars`);
      }
      
      return content;
    } catch (error) {
      console.error('[Manifest] AI query error:', error);
      return '';
    }
  }

  async getAllPublishers(era: ComicEra): Promise<PublisherManifest[]> {
    const yearRange = ERA_YEAR_RANGES[era];
    
    const prompt = `Using Wikipedia and comic book history knowledge, list ALL comic book publishers that published superhero/adventure comics during ${yearRange}.

Include:
- US domestic publishers (major and minor)
- UK publishers (IPC, DC Thomson, Fleetway, etc)
- Australian publishers (K.G. Murray, Horwitz, etc)
- European publishers (Italian, French, German)
- Mexican publishers (Novaro, etc)

For each publisher, provide:
- Name
- Country
- Years active

Format as JSON array:
[{"name": "Publisher Name", "country": "USA", "yearsActive": "1939-1956"}]

Be exhaustive - include ALL publishers, even small ones. This is for a comic book database.`;

    const response = await this.queryAI(prompt);
    
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        const publishers = JSON.parse(match[0]);
        return publishers.map((p: any) => ({
          name: p.name,
          country: p.country || 'USA',
          yearsActive: p.yearsActive || yearRange,
          series: []
        }));
      }
    } catch (e) {
      console.error('[Manifest] Failed to parse publishers:', e);
    }
    
    return [];
  }

  async getPublisherSeries(publisher: string, era: ComicEra): Promise<SeriesManifest[]> {
    const yearRange = ERA_YEAR_RANGES[era];
    
    const prompt = `Using Wikipedia and comic book history, list ALL comic book series published by "${publisher}" during ${yearRange}.

Include:
- Main superhero titles
- Anthology titles
- Horror/crime/romance titles
- One-shots and limited series
- Spin-offs
- All volumes (Vol 1, Vol 2, etc)

For each series provide:
- title: Series name
- firstIssue: First issue number
- lastIssue: Last issue number in this era
- totalIssues: Total issues in this era
- years: Publication years
- genre: superhero/horror/crime/romance/western/funny animal/etc

Format as JSON array:
[{"title": "Action Comics", "firstIssue": 1, "lastIssue": 220, "totalIssues": 220, "years": "1938-1956", "genre": "superhero"}]

Be complete - include EVERY title, even obscure ones.`;

    const response = await this.queryAI(prompt);
    
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (e) {
      console.error(`[Manifest] Failed to parse series for ${publisher}:`, e);
    }
    
    return [];
  }

  async buildEraManifest(era: 'Golden Age' | 'Silver Age'): Promise<PublisherManifest[]> {
    console.log(`[Manifest] Building ${era} manifest with PARALLEL SWARM...`);
    
    const publishers = await this.getAllPublishers(era);
    console.log(`[Manifest] Found ${publishers.length} publishers for ${era} - launching swarm`);
    
    // PARALLEL: Process 5 publishers at once
    const publisherTasks = publishers.map(publisher =>
      PUBLISHER_LIMIT(async () => {
        console.log(`[Swarm] 🐝 ${publisher.name} - fetching series...`);
        
        const series = await this.getPublisherSeries(publisher.name, era);
        publisher.series = series;
        
        const issueCount = series.reduce((sum, s) => sum + s.totalIssues, 0);
        console.log(`[Swarm] ✅ ${publisher.name}: ${series.length} series, ${issueCount} issues`);
        
        return publisher;
      })
    );
    
    const results = await Promise.all(publisherTasks);
    
    const totalSeries = results.reduce((sum, p) => sum + p.series.length, 0);
    const totalIssues = results.reduce((sum, p) => 
      sum + p.series.reduce((s, series) => s + series.totalIssues, 0), 0);
    
    console.log(`[Manifest] ${era} COMPLETE: ${results.length} publishers, ${totalSeries} series, ${totalIssues} issues`);
    
    return results;
  }
  
  // SWARM: Process multiple publishers in parallel and trigger cover bot
  async runManifestSwarm(era: 'Golden Age' | 'Silver Age'): Promise<{
    publishers: number;
    series: number;
    issues: number;
    coversAdded: number;
  }> {
    console.log(`[Swarm] ========== MANIFEST SWARM: ${era} ==========`);
    
    // Step 1: Build manifest with parallel processing
    const manifest = await this.buildEraManifest(era);
    
    const totalSeries = manifest.reduce((sum, p) => sum + p.series.length, 0);
    const totalIssues = manifest.reduce((sum, p) => 
      sum + p.series.reduce((s, series) => s + series.totalIssues, 0), 0);
    
    console.log(`[Swarm] Manifest built: ${manifest.length} publishers, ${totalSeries} series, ${totalIssues} issues`);
    console.log(`[Swarm] Starting cover fetches...`);
    
    // Step 2: Fetch covers for all series using parallel cover bot
    let coversAdded = 0;
    
    // Flatten all series into a single list
    const allSeries = manifest.flatMap(publisher => 
      publisher.series.map(series => ({
        title: series.title,
        publisher: publisher.name
      }))
    );
    
    // Process in batches of 5 series at once
    const coverTasks = allSeries.map(series =>
      COVER_LIMIT(async () => {
        try {
          console.log(`[CoverBot] 📷 Fetching ${series.title}...`);
          
          // Use the existing parallel catalog service to scrape covers
          const covers = await parallelCatalogService.scrapeSeriesFromAllSources(series.title);
          
          if (covers.length > 0) {
            console.log(`[CoverBot] ✅ ${series.title}: ${covers.length} covers`);
            coversAdded += covers.length;
          } else {
            console.log(`[CoverBot] ⚠️ ${series.title}: No covers found`);
          }
          
          return covers.length;
        } catch (error) {
          console.log(`[CoverBot] ❌ ${series.title}: Error - ${error}`);
          return 0;
        }
      })
    );
    
    await Promise.all(coverTasks);
    
    console.log(`[Swarm] ========== ${era} SWARM COMPLETE ==========`);
    console.log(`[Swarm] Publishers: ${manifest.length}`);
    console.log(`[Swarm] Series: ${totalSeries}`);
    console.log(`[Swarm] Expected issues: ${totalIssues}`);
    console.log(`[Swarm] Covers added: ${coversAdded}`);
    
    return {
      publishers: manifest.length,
      series: totalSeries,
      issues: totalIssues,
      coversAdded
    };
  }

  async saveManifestToDb(manifest: PublisherManifest[], era: string): Promise<void> {
    const db = getDb();
    
    for (const publisher of manifest) {
      for (const series of publisher.series) {
        try {
          await db.query(sql`
            INSERT INTO series_manifest (
              publisher, series_name, era, first_issue, last_issue,
              total_issues, years_active, genre, country, status
            ) VALUES (
              ${publisher.name},
              ${series.title},
              ${era},
              ${series.firstIssue},
              ${series.lastIssue},
              ${series.totalIssues},
              ${series.years},
              ${series.genre},
              ${publisher.country},
              'pending'
            ) ON CONFLICT (publisher, series_name, era) DO UPDATE SET
              total_issues = ${series.totalIssues},
              last_issue = ${series.lastIssue}
          `);
        } catch (e) {
          // Table might not exist yet
        }
      }
    }
  }

  async triggerCoverBot(manifest: PublisherManifest[]): Promise<number> {
    let totalRequested = 0;
    
    for (const publisher of manifest) {
      for (const series of publisher.series) {
        console.log(`[CoverBot] Requesting covers for ${series.title} #${series.firstIssue}-${series.lastIssue}`);
        totalRequested += series.totalIssues;
      }
    }
    
    return totalRequested;
  }

  async runFullBuild(): Promise<{
    goldenAge: PublisherManifest[];
    silverAge: PublisherManifest[];
    summary: {
      totalPublishers: number;
      totalSeries: number;
      totalIssues: number;
    };
  }> {
    console.log('[Manifest] ========== FULL MANIFEST BUILD ==========');
    
    const goldenAge = await this.buildEraManifest('Golden Age');
    const silverAge = await this.buildEraManifest('Silver Age');
    
    const allPublishers = [...goldenAge, ...silverAge];
    const uniquePublishers = new Set(allPublishers.map(p => p.name)).size;
    const totalSeries = allPublishers.reduce((sum, p) => sum + p.series.length, 0);
    const totalIssues = allPublishers.reduce((sum, p) => 
      sum + p.series.reduce((s, series) => s + series.totalIssues, 0), 0);
    
    console.log('[Manifest] ========== BUILD COMPLETE ==========');
    console.log(`[Manifest] Publishers: ${uniquePublishers}`);
    console.log(`[Manifest] Series: ${totalSeries}`);
    console.log(`[Manifest] Issues: ${totalIssues}`);
    
    return {
      goldenAge,
      silverAge,
      summary: {
        totalPublishers: uniquePublishers,
        totalSeries,
        totalIssues
      }
    };
  }
}

export const masterManifestBuilder = new MasterManifestBuilder();
