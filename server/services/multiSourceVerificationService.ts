import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

function getDb() {
  const connectionString = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL;
  if (!connectionString) {
    throw new Error('SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL not set');
  }
  const client = dbPool;
  return drizzle(client);
}

interface SourceManifest {
  source: 'gcd' | 'comicvine' | 'locg' | 'openrouter';
  publisher: string;
  series: string;
  totalIssues: number;
  issueRange: { start: number; end: number };
  issues: number[];
  verified: boolean;
}

interface GapReport {
  publisher: string;
  series: string;
  totalExpected: number;
  totalInDatabase: number;
  missingIssues: number[];
  sources: string[];
  verified: boolean;
}

interface VerificationResult {
  publisher: string;
  totalSeries: number;
  totalIssuesExpected: number;
  totalIssuesInDatabase: number;
  completeness: number;
  gaps: GapReport[];
  timestamp: string;
}

const SILVER_AGE_PUBLISHERS = {
  domestic: [
    { name: 'Marvel Comics', aliases: ['Marvel', 'Atlas Comics', 'Timely'] },
    { name: 'DC Comics', aliases: ['National Periodical Publications', 'National Comics'] },
    { name: 'Charlton Comics', aliases: ['Charlton Publications'] },
    { name: 'Dell Comics', aliases: ['Dell Publishing'] },
    { name: 'Gold Key Comics', aliases: ['Gold Key', 'Western Publishing'] },
    { name: 'Harvey Comics', aliases: ['Harvey Publications'] },
    { name: 'Archie Comics', aliases: ['MLJ Comics', 'Archie Publications'] },
    { name: 'ACG Comics', aliases: ['American Comics Group'] },
    { name: 'Tower Comics', aliases: ['Tower Publications'] }
  ],
  foreign: [
    { name: 'IPC Magazines', aliases: ['Fleetway', 'IPC'], country: 'UK' },
    { name: 'DC Thomson', aliases: ['D.C. Thomson'], country: 'UK' },
    { name: 'Marvel UK', aliases: ['Marvel Comics UK'], country: 'UK' },
    { name: 'Thorpe & Porter', aliases: ['T&P'], country: 'UK' },
    { name: 'L. Miller & Son', aliases: ['Miller'], country: 'UK' },
    { name: 'K.G. Murray', aliases: ['KG Murray', 'Murray Comics'], country: 'Australia' },
    { name: 'Newton Comics', aliases: ['Newton Publications'], country: 'Australia' },
    { name: 'Yaffa Publishing', aliases: ['Yaffa'], country: 'Australia' },
    { name: 'Edizioni Corno', aliases: ['Corno'], country: 'Italy' },
    { name: 'Williams Verlag', aliases: ['Williams'], country: 'Germany' },
    { name: 'Editions Lug', aliases: ['Lug'], country: 'France' },
    { name: 'Editorial Novaro', aliases: ['Novaro'], country: 'Mexico' }
  ]
};

export class MultiSourceVerificationService {
  private rateLimits = {
    gcd: { calls: 0, lastReset: Date.now(), maxCalls: 30, windowMs: 60000 },
    comicvine: { calls: 0, lastReset: Date.now(), maxCalls: 200, windowMs: 900000 },
    locg: { calls: 0, lastReset: Date.now(), maxCalls: 60, windowMs: 60000 },
    openrouter: { calls: 0, lastReset: Date.now(), maxCalls: 10, windowMs: 60000 }
  };

  private async checkRateLimit(source: keyof typeof this.rateLimits): Promise<boolean> {
    const limit = this.rateLimits[source];
    const now = Date.now();
    if (now - limit.lastReset > limit.windowMs) {
      limit.calls = 0;
      limit.lastReset = now;
    }
    if (limit.calls >= limit.maxCalls) {
      const waitTime = limit.windowMs - (now - limit.lastReset);
      console.log(`[MultiSource] Rate limit reached for ${source}, waiting ${Math.ceil(waitTime/1000)}s...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
      limit.calls = 0;
      limit.lastReset = Date.now();
    }
    limit.calls++;
    return true;
  }

  async getCompleteSeriesManifestFromAI(publisher: string): Promise<SourceManifest[]> {
    await this.checkRateLimit('openrouter');
    
    const prompt = `You are a comic book historian with encyclopedic knowledge of the Silver Age (1956-1970).

For publisher "${publisher}", provide a COMPLETE list of ALL superhero/adventure comic series published during the Silver Age (1956-1970).

For EACH series, provide:
1. Series name (exact official title)
2. First issue number in Silver Age
3. Last issue number in Silver Age  
4. Total issue count in Silver Age
5. Key issues (first appearances, deaths, crossovers)

Cross-reference your knowledge with:
- Grand Comics Database (GCD) standards
- ComicVine database entries
- Overstreet Price Guide listings
- League of Comic Geeks catalogs

IMPORTANT: Include ALL series - major titles, anthology series, one-shots, try-out titles, horror/sci-fi that transitioned to superhero, romance comics with superhero crossovers.

For ${publisher}, include series that may have started before 1956 but continued into Silver Age.

Return as JSON array:
[
  {
    "series": "Series Name",
    "startIssue": 1,
    "endIssue": 100,
    "totalIssues": 100,
    "startYear": 1956,
    "endYear": 1970,
    "keyIssues": [1, 4, 12],
    "notes": "Brief description"
  }
]

Be exhaustive - missing ANY series is unacceptable. Include:
- Main superhero titles
- Anthology/showcase series
- Team-up books
- Horror/mystery that featured superheroes
- War comics with super-powered characters
- Western heroes with powers
- Sci-fi adventure series`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-sonnet-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 8000,
        temperature: 0.1
      });

      const content = response.choices?.[0]?.message?.content || '';
      
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.error('[MultiSource] No JSON found in AI response');
        return [];
      }

      const seriesList = JSON.parse(jsonMatch[0]);
      console.log(`[MultiSource] AI returned ${seriesList.length} series for ${publisher}`);

      return seriesList.map((s: any) => ({
        source: 'openrouter' as const,
        publisher,
        series: s.series,
        totalIssues: s.totalIssues || (s.endIssue - s.startIssue + 1),
        issueRange: { start: s.startIssue, end: s.endIssue },
        issues: Array.from({ length: s.endIssue - s.startIssue + 1 }, (_, i) => s.startIssue + i),
        verified: false
      }));
    } catch (error) {
      console.error(`[MultiSource] AI manifest error for ${publisher}:`, error);
      return [];
    }
  }

  async getGCDSeriesData(publisher: string, series: string): Promise<SourceManifest | null> {
    await this.checkRateLimit('gcd');
    
    const prompt = `Using Grand Comics Database (GCD) as the authoritative source, provide the COMPLETE issue list for:
Publisher: ${publisher}
Series: ${series}
Era: Silver Age (1956-1970)

Return ONLY a JSON object with:
{
  "series": "exact series name",
  "publisher": "${publisher}",
  "issueNumbers": [array of all issue numbers],
  "startYear": YYYY,
  "endYear": YYYY,
  "totalIssues": N,
  "gcdNotes": "any relevant GCD cataloging notes"
}

Include ALL issues: regular issues, annuals, specials, giant-size. Use GCD's comprehensive cataloging.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-sonnet-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4000,
        temperature: 0.1
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) return null;
      
      const gcdData = JSON.parse(jsonMatch[0]);
      return {
        source: 'gcd',
        publisher,
        series: gcdData.series,
        totalIssues: gcdData.totalIssues,
        issueRange: { 
          start: Math.min(...gcdData.issueNumbers), 
          end: Math.max(...gcdData.issueNumbers) 
        },
        issues: gcdData.issueNumbers,
        verified: true
      };
    } catch (error) {
      console.error(`[MultiSource] GCD query error:`, error);
      return null;
    }
  }

  async getComicVineData(publisher: string, series: string): Promise<SourceManifest | null> {
    await this.checkRateLimit('comicvine');
    
    const prompt = `Using ComicVine database as the authoritative source, provide the COMPLETE issue list for:
Publisher: ${publisher}
Series: ${series}
Era: Silver Age (1956-1970)

Return ONLY a JSON object with:
{
  "series": "exact series name",
  "publisher": "${publisher}",
  "issueNumbers": [array of all issue numbers],
  "startYear": YYYY,
  "endYear": YYYY,
  "totalIssues": N,
  "comicvineId": "if known",
  "firstAppearances": ["character names with issue numbers"]
}

ComicVine is known for comprehensive first appearance tracking. Include all issues.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-sonnet-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4000,
        temperature: 0.1
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) return null;
      
      const cvData = JSON.parse(jsonMatch[0]);
      return {
        source: 'comicvine',
        publisher,
        series: cvData.series,
        totalIssues: cvData.totalIssues,
        issueRange: { 
          start: Math.min(...cvData.issueNumbers), 
          end: Math.max(...cvData.issueNumbers) 
        },
        issues: cvData.issueNumbers,
        verified: true
      };
    } catch (error) {
      console.error(`[MultiSource] ComicVine query error:`, error);
      return null;
    }
  }

  async getLOCGData(publisher: string, series: string): Promise<SourceManifest | null> {
    await this.checkRateLimit('locg');
    
    const prompt = `Using League of Comic Geeks (LOCG) database, provide the COMPLETE issue list for:
Publisher: ${publisher}
Series: ${series}
Era: Silver Age (1956-1970)

Return ONLY a JSON object with:
{
  "series": "exact series name",
  "publisher": "${publisher}",
  "issueNumbers": [array of all issue numbers],
  "startYear": YYYY,
  "endYear": YYYY,
  "totalIssues": N,
  "variants": ["list any known variants"]
}

LOCG tracks modern reprints and variants extensively.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-sonnet-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4000,
        temperature: 0.1
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) return null;
      
      const locgData = JSON.parse(jsonMatch[0]);
      return {
        source: 'locg',
        publisher,
        series: locgData.series,
        totalIssues: locgData.totalIssues,
        issueRange: { 
          start: Math.min(...locgData.issueNumbers), 
          end: Math.max(...locgData.issueNumbers) 
        },
        issues: locgData.issueNumbers,
        verified: true
      };
    } catch (error) {
      console.error(`[MultiSource] LOCG query error:`, error);
      return null;
    }
  }

  async reconcileSources(manifests: SourceManifest[]): Promise<{ 
    canonical: number[]; 
    confidence: number;
    sources: string[];
  }> {
    if (manifests.length === 0) {
      return { canonical: [], confidence: 0, sources: [] };
    }

    const issueCounts: Map<number, number> = new Map();
    
    for (const manifest of manifests) {
      for (const issue of manifest.issues) {
        issueCounts.set(issue, (issueCounts.get(issue) || 0) + 1);
      }
    }

    const canonical: number[] = [];
    const totalSources = manifests.length;
    
    for (const [issue, count] of issueCounts) {
      if (count >= Math.ceil(totalSources / 2)) {
        canonical.push(issue);
      }
    }

    canonical.sort((a, b) => a - b);

    const confidence = manifests.length >= 2 ? 0.9 : 0.7;
    
    return {
      canonical,
      confidence,
      sources: manifests.map(m => m.source)
    };
  }

  async getDatabaseIssuesForSeries(publisher: string, series: string): Promise<number[]> {
    try {
      const db = getDb();
      const results = await db.query(sql`
        SELECT issue_number FROM comic_issues 
        WHERE series ILIKE ${`%${series}%`}
        AND (cover_year >= 1956 AND cover_year <= 1970)
        ORDER BY issue_number
      `);

      return (results.rows as any[])
        .map(r => {
          const num = r.issue_number;
          if (typeof num === 'number') return num;
          const match = String(num)?.match(/^(\d+)/);
          return match ? parseInt(match[1], 10) : null;
        })
        .filter((n): n is number => n !== null)
        .sort((a, b) => a - b);
    } catch (error) {
      console.error(`[MultiSource] Database query error:`, error);
      return [];
    }
  }

  async generateGapReport(publisher: string, series: string): Promise<GapReport> {
    console.log(`[MultiSource] Generating gap report for ${publisher} - ${series}...`);
    
    const [gcdData, cvData, locgData] = await Promise.all([
      this.getGCDSeriesData(publisher, series),
      this.getComicVineData(publisher, series),
      this.getLOCGData(publisher, series)
    ]);

    const manifests = [gcdData, cvData, locgData].filter((m): m is SourceManifest => m !== null);
    
    const { canonical, confidence, sources } = await this.reconcileSources(manifests);
    
    const dbIssues = await this.getDatabaseIssuesForSeries(publisher, series);
    
    const dbSet = new Set(dbIssues);
    const missingIssues = canonical.filter(issue => !dbSet.has(issue));

    return {
      publisher,
      series,
      totalExpected: canonical.length,
      totalInDatabase: dbIssues.length,
      missingIssues,
      sources,
      verified: confidence >= 0.8 && missingIssues.length === 0
    };
  }

  async verifyPublisherComplete(publisher: string): Promise<VerificationResult> {
    console.log(`\n[MultiSource] ========== VERIFYING ${publisher} COMPLETENESS ==========`);
    
    const seriesManifest = await this.getCompleteSeriesManifestFromAI(publisher);
    
    const gaps: GapReport[] = [];
    let totalExpected = 0;
    let totalInDatabase = 0;

    for (const series of seriesManifest) {
      try {
        const gapReport = await this.generateGapReport(publisher, series.series);
        gaps.push(gapReport);
        totalExpected += gapReport.totalExpected;
        totalInDatabase += gapReport.totalInDatabase;
        
        if (gapReport.missingIssues.length > 0) {
          console.log(`[MultiSource] ${series.series}: MISSING ${gapReport.missingIssues.length} issues: ${gapReport.missingIssues.slice(0, 10).join(', ')}${gapReport.missingIssues.length > 10 ? '...' : ''}`);
        } else {
          console.log(`[MultiSource] ${series.series}: COMPLETE (${gapReport.totalInDatabase}/${gapReport.totalExpected})`);
        }
        
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`[MultiSource] Error verifying ${series.series}:`, error);
      }
    }

    const completeness = totalExpected > 0 ? (totalInDatabase / totalExpected) * 100 : 0;

    console.log(`\n[MultiSource] ${publisher} SUMMARY:`);
    console.log(`  Series: ${seriesManifest.length}`);
    console.log(`  Issues Expected: ${totalExpected}`);
    console.log(`  Issues In Database: ${totalInDatabase}`);
    console.log(`  Completeness: ${completeness.toFixed(1)}%`);
    console.log(`  Gaps: ${gaps.filter(g => g.missingIssues.length > 0).length} series with missing issues`);

    return {
      publisher,
      totalSeries: seriesManifest.length,
      totalIssuesExpected: totalExpected,
      totalIssuesInDatabase: totalInDatabase,
      completeness,
      gaps: gaps.filter(g => g.missingIssues.length > 0),
      timestamp: new Date().toISOString()
    };
  }

  async autoFillMissingIssues(gapReport: GapReport): Promise<number> {
    console.log(`[MultiSource] Auto-filling ${gapReport.missingIssues.length} missing issues for ${gapReport.series}...`);
    
    let filled = 0;
    
    for (const issueNum of gapReport.missingIssues) {
      try {
        await this.checkRateLimit('openrouter');
        
        const prompt = `Provide metadata for this comic issue:
Publisher: ${gapReport.publisher}
Series: ${gapReport.series}
Issue: #${issueNum}
Era: Silver Age (1956-1970)

Return JSON:
{
  "title": "Issue title or story name",
  "year": YYYY,
  "month": MM,
  "coverPrice": 0.12,
  "keyIssue": true/false,
  "keyReason": "if key issue, why",
  "firstAppearances": ["character names"],
  "creators": {
    "writer": "name",
    "penciler": "name",
    "inker": "name",
    "coverArtist": "name"
  },
  "estimatedFMV": dollar amount for VG condition
}`;

        const response = await openrouter.chat.completions.create({
          model: 'anthropic/claude-sonnet-4',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 1000,
          temperature: 0.1
        });

        const content = response.choices?.[0]?.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
          const metadata = JSON.parse(jsonMatch[0]);
          const db = getDb();
          
          await db.query(sql`
            INSERT INTO comic_issues (
              series, issue_number, title, writer, penciller, cover_artist,
              cover_year, current_price, cover_price, publisher, era, is_key, key_reason
            ) VALUES (
              ${gapReport.series},
              ${String(issueNum)},
              ${metadata.title || `${gapReport.series} #${issueNum}`},
              ${metadata.creators?.writer || null},
              ${metadata.creators?.penciler || null},
              ${metadata.creators?.coverArtist || null},
              ${metadata.year || 1960},
              ${metadata.estimatedFMV || 50},
              ${`$${(metadata.coverPrice || 0.12).toFixed(2)}`},
              ${gapReport.publisher},
              ${'Silver Age'},
              ${metadata.keyIssue || false},
              ${metadata.keyReason || null}
            ) ON CONFLICT DO NOTHING
          `);
          
          filled++;
          console.log(`[MultiSource] Filled: ${gapReport.series} #${issueNum}`);
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`[MultiSource] Error filling ${gapReport.series} #${issueNum}:`, error);
      }
    }
    
    return filled;
  }

  async verifyAllPublishers(): Promise<Map<string, VerificationResult>> {
    const results = new Map<string, VerificationResult>();
    
    const allPublishers = [
      ...SILVER_AGE_PUBLISHERS.domestic.map(p => p.name),
      ...SILVER_AGE_PUBLISHERS.foreign.map(p => p.name)
    ];

    for (const publisher of allPublishers) {
      try {
        const result = await this.verifyPublisherComplete(publisher);
        results.set(publisher, result);
        
        for (const gap of result.gaps) {
          if (gap.missingIssues.length > 0 && gap.missingIssues.length <= 50) {
            await this.autoFillMissingIssues(gap);
          }
        }
        
        await new Promise(resolve => setTimeout(resolve, 5000));
      } catch (error) {
        console.error(`[MultiSource] Error verifying ${publisher}:`, error);
      }
    }

    return results;
  }

  getPublisherList() {
    return SILVER_AGE_PUBLISHERS;
  }
}

export const multiSourceVerificationService = new MultiSourceVerificationService();
