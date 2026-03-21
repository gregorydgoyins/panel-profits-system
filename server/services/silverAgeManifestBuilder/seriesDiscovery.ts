/**
 * SILVER AGE Series Discovery - COMPREHENSIVE SUPERHERO CATALOG
 * Discovers ALL series, subseries, spinoffs, annuals, and variants (1956-1970)
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY,
});

interface SeriesResult {
  name: string;
  startYear: number;
  endYear: number;
  issueCount: number;
  heroes: string[];
  seriesType?: string;
  parentSeries?: string;
}

// Priority order for discovery - major US superhero publishers first
const PUBLISHER_PRIORITY = [
  'Marvel Comics',
  'DC Comics', 
  'Charlton Comics',
  'Tower Comics',
  'Gold Key Comics',
  'Dell Comics',
  'Harvey Comics',
  'ACG (American Comics Group)',
  'Archie Comics',
  'MLJ Comics',
  'Atlas Comics',
  'King Comics',
];

export async function discoverSeriesForPublisher(publisherName: string): Promise<{ discovered: number }> {
  console.log(`📖 Discovering ALL Silver Age series for: ${publisherName}`);
  
  if (!openai.apiKey) {
    console.log('   ⚠️ No OpenRouter API key');
    return { discovered: 0 };
  }
  
  let discovered = 0;
  
  try {
    const response = await openai.chat.completions.create({
      model: 'anthropic/claude-sonnet-4',
      messages: [{
        role: 'user',
        content: `List EVERY comic book series, subseries, spinoff, and related title published by "${publisherName}" during the Silver Age (1956-1970) that features SUPERHERO content.

COMPREHENSIVE LIST REQUIRED - Include ALL of:

1. MAIN SERIES - Primary ongoing titles
   - Examples: Amazing Spider-Man, Fantastic Four, Justice League

2. ANTHOLOGY SERIES with superhero stories
   - Examples: Tales of Suspense, Strange Tales, Showcase, Brave and the Bold
   - Note which heroes appeared in each

3. ANNUALS - Yearly specials
   - Examples: Amazing Spider-Man Annual, Fantastic Four Annual, Justice League Annual

4. SPINOFFS & SOLO TITLES - Characters who got their own series
   - Examples: Thor (from Journey into Mystery), Iron Man (from Tales of Suspense)

5. TEAM-UP BOOKS
   - Examples: Marvel Team-Up, Brave and the Bold

6. LIMITED SERIES & SPECIALS
   - One-shots, king-size specials, treasury editions

7. TRY-OUT SERIES - Where new heroes debuted
   - Examples: Showcase (DC), Marvel Premiere, First Issue Special

For EACH series provide:
- Exact series name as published
- Start year (1956-1970 only)
- End year (can extend past 1970)
- Total issue count during Silver Age period (1956-1970)
- Series type: "main", "anthology", "annual", "spinoff", "team-up", "limited", "tryout"
- Main heroes featured
- Parent series if applicable (e.g., Thor's parent is Journey into Mystery)

Return as JSON array:
[{
  "name": "Amazing Spider-Man",
  "startYear": 1963,
  "endYear": 1970,
  "issueCount": 91,
  "seriesType": "main",
  "heroes": ["Spider-Man"],
  "parentSeries": null
},
{
  "name": "Amazing Spider-Man Annual",
  "startYear": 1964,
  "endYear": 1970,
  "issueCount": 7,
  "seriesType": "annual",
  "heroes": ["Spider-Man"],
  "parentSeries": "Amazing Spider-Man"
}]

Be EXHAUSTIVE - include every title, even obscure ones with 1-2 issues. Silver Age completeness is critical.`
      }],
      max_tokens: 12000,
      temperature: 0.2,
    });
    
    const content = response.choices[0]?.message?.content || '';
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    
    if (jsonMatch) {
      const series: SeriesResult[] = JSON.parse(jsonMatch[0]);
      
      for (const s of series) {
        if (!s.name || !s.startYear) continue;
        
        // STRICT Silver Age date validation
        if (s.startYear < 1956 || s.startYear > 1970) {
          console.log(`   ⚠️ Skipping ${s.name} - start year ${s.startYear} outside Silver Age`);
          continue;
        }
        
        try {
          const id = `SA-SER-${publisherName.replace(/[^a-zA-Z0-9]/g, '')}-${s.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 40)}`;
          const endYear = Math.min(s.endYear || 1970, 1970);
          
          await sql`
            INSERT INTO manifest_series (
              id, title, publisher, era, first_issue, last_issue, 
              total_issues, years, genre, status
            ) VALUES (
              ${id},
              ${s.name},
              ${publisherName},
              'Silver Age',
              ${1},
              ${s.issueCount || 1},
              ${s.issueCount || 1},
              ${s.startYear + '-' + endYear},
              'superhero',
              'discovered'
            )
            ON CONFLICT (id) DO UPDATE SET
              total_issues = GREATEST(manifest_series.total_issues, ${s.issueCount || 1}),
              genre = 'superhero'
          `;
          discovered++;
        } catch (err) {
          console.error(`   ⚠️ Error inserting ${s.name}:`, err);
        }
      }
    }
    
    console.log(`   ✅ Discovered ${discovered} series/subseries for ${publisherName}`);
    
  } catch (err) {
    console.error(`   ❌ Error discovering series for ${publisherName}:`, err);
  }
  
  return { discovered };
}

// Enhanced discovery with multiple passes for completeness
export async function discoverComprehensiveSeriesForPublisher(publisherName: string): Promise<{ discovered: number }> {
  console.log(`📖 COMPREHENSIVE discovery for: ${publisherName}`);
  
  let totalDiscovered = 0;
  
  // Pass 1: Main series and spinoffs
  const mainResult = await discoverSeriesForPublisher(publisherName);
  totalDiscovered += mainResult.discovered;
  
  await new Promise(r => setTimeout(r, 2000));
  
  // Pass 2: Annuals and specials (separate prompt for thoroughness)
  if (openai.apiKey && ['Marvel Comics', 'DC Comics', 'Charlton Comics'].includes(publisherName)) {
    try {
      const response = await openai.chat.completions.create({
        model: 'anthropic/claude-sonnet-4',
        messages: [{
          role: 'user',
          content: `List ALL ANNUAL publications and SPECIAL issues from "${publisherName}" during 1956-1970 that feature superheroes.

Include:
- Annual editions of main titles (e.g., Fantastic Four Annual #1-8)
- King-Size Specials
- Giant-Size issues (if they started before 1971)
- Summer specials, Winter specials
- Any numbered special or oversized issue

Return JSON array:
[{"name": "Fantastic Four Annual", "startYear": 1963, "endYear": 1970, "issueCount": 8, "seriesType": "annual", "heroes": ["Fantastic Four"]}]

Only list titles that started publication between 1956-1970.`
        }],
        max_tokens: 4000,
        temperature: 0.2,
      });
      
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      
      if (jsonMatch) {
        const annuals: SeriesResult[] = JSON.parse(jsonMatch[0]);
        
        for (const s of annuals) {
          if (!s.name || !s.startYear) continue;
          if (s.startYear < 1956 || s.startYear > 1970) continue;
          
          try {
            const id = `SA-SER-${publisherName.replace(/[^a-zA-Z0-9]/g, '')}-${s.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 40)}`;
            const endYear = Math.min(s.endYear || 1970, 1970);
            
            await sql`
              INSERT INTO manifest_series (
                id, title, publisher, era, first_issue, last_issue, 
                total_issues, years, genre, status
              ) VALUES (
                ${id},
                ${s.name},
                ${publisherName},
                'Silver Age',
                ${1},
                ${s.issueCount || 1},
                ${s.issueCount || 1},
                ${s.startYear + '-' + endYear},
                'superhero',
                'discovered'
              )
              ON CONFLICT (id) DO NOTHING
            `;
            totalDiscovered++;
          } catch (err) {
            // Skip duplicates
          }
        }
      }
    } catch (err) {
      console.error(`   ⚠️ Annuals pass error for ${publisherName}:`, err);
    }
  }
  
  console.log(`   ✅ TOTAL: ${totalDiscovered} series/annuals/specials for ${publisherName}`);
  
  return { discovered: totalDiscovered };
}

export async function discoverAllSilverAgeSeries(options?: { limit?: number, priorityFirst?: boolean, comprehensive?: boolean }): Promise<{ total: number, publishers: number }> {
  console.log('📖 SILVER AGE COMPREHENSIVE Series Discovery: Starting...');
  console.log('   🦸 ALL SERIES, SPINOFFS, ANNUALS, VARIANTS');
  
  // Get publishers, prioritizing major US superhero publishers
  let publishers: any[];
  
  if (options?.priorityFirst !== false) {
    // First get priority publishers in order
    const priorityPubs = [];
    for (const name of PUBLISHER_PRIORITY) {
      const found = await sql`
        SELECT name FROM manifest_publishers 
        WHERE era = 'Silver Age' AND name = ${name}
        LIMIT 1
      `;
      if (found.length > 0) {
        priorityPubs.push(found[0]);
      }
    }
    
    // Then get remaining publishers (excluding priority ones already processed)
    const priorityNames = PUBLISHER_PRIORITY;
    const otherPubs = await sql`
      SELECT name FROM manifest_publishers 
      WHERE era = 'Silver Age' 
        AND name != ALL(${priorityNames})
      ORDER BY name
      LIMIT ${(options?.limit || 1000) - priorityPubs.length}
    `;
    
    publishers = [...priorityPubs, ...otherPubs];
    console.log(`   📊 Processing ${priorityPubs.length} priority publishers first, then ${otherPubs.length} others`);
  } else {
    publishers = await sql`
      SELECT name FROM manifest_publishers 
      WHERE era = 'Silver Age' 
      ORDER BY name
      LIMIT ${options?.limit || 1000}
    `;
  }
  
  let total = 0;
  let processedPublishers = 0;
  
  const discoverFn = options?.comprehensive 
    ? discoverComprehensiveSeriesForPublisher 
    : discoverSeriesForPublisher;
  
  for (const pub of publishers) {
    const result = await discoverFn(pub.name);
    total += result.discovered;
    processedPublishers++;
    
    // Rate limiting
    await new Promise(r => setTimeout(r, 2000));
    
    if (processedPublishers % 5 === 0) {
      console.log(`   📊 Progress: ${processedPublishers}/${publishers.length} publishers, ${total} series`);
    }
  }
  
  console.log(`📖 SILVER AGE SERIES COMPLETE: ${total} total from ${processedPublishers} publishers`);
  
  return { total, publishers: processedPublishers };
}

export async function getSilverAgeSeriesCount(): Promise<number> {
  const [result] = await sql`
    SELECT COUNT(*) as count FROM manifest_series WHERE era = 'Silver Age'
  `;
  return parseInt(result.count) || 0;
}

export async function getSilverAgeSeriesByPublisher(publisher: string): Promise<any[]> {
  return await sql`
    SELECT * FROM manifest_series 
    WHERE era = 'Silver Age' AND publisher = ${publisher}
    ORDER BY title
  `;
}

export async function getSuperheroSeriesOnly(): Promise<any[]> {
  return await sql`
    SELECT * FROM manifest_series 
    WHERE era = 'Silver Age' AND genre = 'superhero'
    ORDER BY publisher, title
  `;
}
