import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import pLimit from 'p-limit';
import OpenAI from 'openai';
import { parallelCatalogService } from './parallelCatalogService';

function getDb() {
  const client = dbPool;
  return drizzle(client);
}

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

const PUBLISHER_LIMIT = pLimit(5);
const SERIES_LIMIT = pLimit(10);
const COVER_LIMIT = pLimit(5);

const ERA = 'Copper Age';
const YEAR_RANGE = '1985-1991';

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

class CopperAgeSwarmService {
  
  private async queryAI(prompt: string): Promise<string> {
    console.log(`[${ERA}] Querying AI...`);
    
    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3-haiku',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4000
      });

      const content = response.choices?.[0]?.message?.content || '';
      
      if (!content) {
        console.error(`[${ERA}] AI returned empty response`);
      } else {
        console.log(`[${ERA}] AI response: ${content.length} chars`);
      }
      
      return content;
    } catch (error) {
      console.error(`[${ERA}] AI query error:`, error);
      return '';
    }
  }

  async getAllPublishers(): Promise<PublisherManifest[]> {
    const prompt = `Using Wikipedia and comic book history knowledge, list ALL comic book publishers that published superhero/adventure comics during ${YEAR_RANGE} (Copper Age / Dark Age).

Include:
- US major publishers (Marvel, DC)
- Independent boom publishers (Dark Horse, Image founders at Marvel, Valiant, Malibu, Comico, First, Eclipse, NOW Comics, etc)
- UK publishers (Marvel UK, 2000 AD, Fleetway, etc)
- Australian publishers
- European publishers
- Black and white boom publishers

For each publisher, provide:
- Name
- Country
- Years active

Format as JSON array:
[{"name": "Publisher Name", "country": "USA", "yearsActive": "1985-1991"}]

Be exhaustive - this era saw an explosion of independent publishers. Include ALL of them.`;

    const response = await this.queryAI(prompt);
    
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        const publishers = JSON.parse(match[0]);
        return publishers.map((p: any) => ({
          name: p.name,
          country: p.country || 'USA',
          yearsActive: p.yearsActive || YEAR_RANGE,
          series: []
        }));
      }
    } catch (e) {
      console.error(`[${ERA}] Failed to parse publishers:`, e);
    }
    
    return [];
  }

  async getPublisherSeries(publisher: string): Promise<SeriesManifest[]> {
    const prompt = `Using Wikipedia and comic book history, list ALL comic book series published by "${publisher}" during ${YEAR_RANGE} (Copper Age).

Include:
- Main superhero titles
- Limited series (very common in this era)
- Graphic novels
- Black and white titles
- Mature readers titles
- Crossover events
- One-shots
- All ongoing series

For each series provide:
- title: Series name
- firstIssue: First issue number
- lastIssue: Last issue number in this era
- totalIssues: Total issues in this era
- years: Publication years
- genre: superhero/horror/sci-fi/mature/indie/etc

Format as JSON array:
[{"title": "Watchmen", "firstIssue": 1, "lastIssue": 12, "totalIssues": 12, "years": "1986-1987", "genre": "superhero/mature"}]

Be complete - the Copper Age had many limited series and one-shots. Include them all.`;

    const response = await this.queryAI(prompt);
    
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (e) {
      console.error(`[${ERA}] Failed to parse series for ${publisher}:`, e);
    }
    
    return [];
  }

  async buildManifest(): Promise<PublisherManifest[]> {
    console.log(`[${ERA}] Building manifest with PARALLEL SWARM...`);
    
    const publishers = await this.getAllPublishers();
    console.log(`[${ERA}] Found ${publishers.length} publishers - launching swarm`);
    
    const publisherTasks = publishers.map(publisher =>
      PUBLISHER_LIMIT(async () => {
        console.log(`[${ERA}] 🐝 ${publisher.name} - fetching series...`);
        
        const series = await this.getPublisherSeries(publisher.name);
        publisher.series = series;
        
        const issueCount = series.reduce((sum, s) => sum + s.totalIssues, 0);
        console.log(`[${ERA}] ✅ ${publisher.name}: ${series.length} series, ${issueCount} issues`);
        
        return publisher;
      })
    );
    
    const results = await Promise.all(publisherTasks);
    
    const totalSeries = results.reduce((sum, p) => sum + p.series.length, 0);
    const totalIssues = results.reduce((sum, p) => 
      sum + p.series.reduce((s, series) => s + series.totalIssues, 0), 0);
    
    console.log(`[${ERA}] MANIFEST COMPLETE: ${results.length} publishers, ${totalSeries} series, ${totalIssues} issues`);
    
    return results;
  }
  
  async runSwarm(): Promise<{
    publishers: number;
    series: number;
    issues: number;
    coversAdded: number;
  }> {
    console.log(`[Swarm] ========== ${ERA} SWARM STARTING ==========`);
    
    const manifest = await this.buildManifest();
    
    const totalSeries = manifest.reduce((sum, p) => sum + p.series.length, 0);
    const totalIssues = manifest.reduce((sum, p) => 
      sum + p.series.reduce((s, series) => s + series.totalIssues, 0), 0);
    
    console.log(`[${ERA}] Manifest built: ${manifest.length} publishers, ${totalSeries} series, ${totalIssues} issues`);
    console.log(`[${ERA}] Starting cover fetches...`);
    
    let coversAdded = 0;
    
    const allSeries = manifest.flatMap(publisher => 
      publisher.series.map(series => ({
        title: series.title,
        publisher: publisher.name
      }))
    );
    
    const coverTasks = allSeries.map(series =>
      COVER_LIMIT(async () => {
        try {
          console.log(`[${ERA} CoverBot] 📷 Fetching ${series.title}...`);
          
          const covers = await parallelCatalogService.scrapeSeriesFromAllSources(series.title);
          
          if (covers.length > 0) {
            console.log(`[${ERA} CoverBot] ✅ ${series.title}: ${covers.length} covers`);
            coversAdded += covers.length;
          } else {
            console.log(`[${ERA} CoverBot] ⚠️ ${series.title}: No covers found`);
          }
          
          return covers.length;
        } catch (error) {
          console.error(`[${ERA} CoverBot] ❌ ${series.title}:`, error);
          return 0;
        }
      })
    );
    
    await Promise.all(coverTasks);
    
    console.log(`[Swarm] ========== ${ERA} SWARM COMPLETE ==========`);
    console.log(`[${ERA}] Final: ${manifest.length} publishers, ${totalSeries} series, ${coversAdded} covers`);
    
    return {
      publishers: manifest.length,
      series: totalSeries,
      issues: totalIssues,
      coversAdded
    };
  }
}

export const copperAgeSwarmService = new CopperAgeSwarmService();
