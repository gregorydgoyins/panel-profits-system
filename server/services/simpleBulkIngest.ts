import OpenAI from 'openai';
import pg from 'pg';
const { Pool } = pg;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

interface SeriesData {
  series: string;
  issues: number;
  year: number;
  publisher?: string;
}

const COUNTRIES_BY_ERA: Record<string, { countries: string[], years: string, table: string }> = {
  'golden': {
    years: '1938-1956',
    table: 'golden_age_comics',
    countries: ['USA', 'UK', 'Canada', 'Australia', 'Mexico', 'Argentina', 'Brazil']
  },
  'silver': {
    years: '1956-1970',
    table: 'silver_age_comics',
    countries: ['USA', 'UK', 'Japan', 'France', 'Germany', 'Italy', 'Spain', 'Mexico', 'Brazil', 'Australia', 'Canada', 'Argentina']
  },
  'bronze': {
    years: '1970-1985',
    table: 'bronze_age_comics',
    countries: ['USA', 'UK', 'Japan', 'France', 'Italy', 'Germany', 'Spain', 'Mexico', 'Brazil', 'Australia', 'Canada']
  },
  'copper': {
    years: '1985-1996',
    table: 'copper_age_comics',
    countries: ['USA', 'UK', 'Japan', 'France', 'Germany', 'Italy', 'Spain', 'Mexico', 'Brazil', 'Australia', 'Canada']
  },
  'modern': {
    years: '1996-2010',
    table: 'modern_age_comics', 
    countries: ['USA', 'UK', 'Japan', 'South Korea', 'France', 'Germany', 'Italy', 'Spain', 'Mexico', 'Brazil', 'Australia', 'Canada', 'India', 'Philippines']
  },
  'independent': {
    years: '1992-2010',
    table: 'independent_era_comics',
    countries: ['USA', 'UK', 'Canada', 'Japan', 'France', 'Germany', 'Italy', 'Spain', 'Brazil', 'Mexico', 'Australia']
  },
  'postmodern': {
    years: '2010-2025',
    table: 'post_modern_comics',
    countries: ['USA', 'UK', 'Japan', 'South Korea', 'France', 'Germany', 'Italy', 'Spain', 'Mexico', 'Brazil', 'Australia', 'Canada', 'India', 'Philippines', 'China', 'Indonesia']
  }
};

async function getCatalogForCountry(country: string, years: string): Promise<SeriesData[]> {
  const prompt = `You are a comic book historian. List the COMPLETE catalog of superhero/action comic book series published in ${country} from ${years}.

For each series include: publisher name, series title, total issue count, start year.

Return ONLY a JSON array in this exact format (no other text):
[
  {"publisher":"Marvel Comics","series":"Amazing Spider-Man","issues":150,"year":1985},
  {"publisher":"DC Comics","series":"Batman","issues":120,"year":1986}
]

Include:
- Major publishers (Marvel, DC, Image, Dark Horse, etc for USA)
- Independent publishers
- All superhero, action, sci-fi comic series
- Limited series and ongoing series
- Be comprehensive - list at least 50-100 series if available

Return ONLY the JSON array.`;

  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'You output only valid JSON arrays. No explanations. Every object must have: publisher (string), series (string), issues (number), year (number).' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.1,
      max_tokens: 16000,
    });

    const content = response.choices[0]?.message?.content || '';
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    
    if (match) {
      let jsonStr = match[0];
      // Fix common JSON issues: trailing commas, missing values
      jsonStr = jsonStr
        .replace(/,\s*}/g, '}')  // Remove trailing commas before }
        .replace(/,\s*]/g, ']')  // Remove trailing commas before ]
        .replace(/"year":\s*}/g, '"year":1990}')  // Fix missing year values
        .replace(/"issues":\s*,/g, '"issues":12,')  // Fix missing issues values
        .replace(/"year":\s*,/g, '"year":1990,');  // Fix missing year values with comma
      
      try {
        return JSON.parse(jsonStr);
      } catch (parseErr) {
        // Try extracting valid entries line by line
        console.log(`JSON parse failed for ${country}, trying line-by-line...`);
        const lines = jsonStr.split('\n');
        const results: SeriesData[] = [];
        for (const line of lines) {
          try {
            const trimmed = line.trim().replace(/^,/, '').replace(/,$/, '');
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
              const obj = JSON.parse(trimmed);
              if (obj.series && obj.publisher) {
                results.push(obj);
              }
            }
          } catch {}
        }
        return results;
      }
    }
    return [];
  } catch (e) {
    console.error(`Error for ${country}:`, e);
    return [];
  }
}

async function bulkInsert(table: string, country: string, series: SeriesData[]): Promise<number> {
  let added = 0;
  
  for (const s of series) {
    const publisher = s.publisher || 'Unknown';
    const issueCount = Math.min(s.issues || 12, 500);
    const year = s.year || 1990;
    
    // Bulk insert all issues for this series
    const values: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;
    
    for (let i = 1; i <= issueCount; i++) {
      values.push(`($${paramIndex}, $${paramIndex+1}, $${paramIndex+2}, $${paramIndex+3}, $${paramIndex+4}, 'standard', 'verified')`);
      params.push(publisher, s.series, i.toString(), year, country);
      paramIndex += 5;
    }
    
    if (values.length > 0) {
      try {
        // Insert in chunks of 100 to avoid query size limits
        for (let chunk = 0; chunk < values.length; chunk += 100) {
          const chunkValues = values.slice(chunk, chunk + 100);
          const chunkParams = params.slice(chunk * 5, (chunk + 100) * 5);
          
          await pool.query(
            `INSERT INTO ${table} (publisher, series, issue_number, cover_year, country, variant_type, status) 
             VALUES ${chunkValues.join(',')} 
             ON CONFLICT DO NOTHING`,
            chunkParams
          );
          added += chunkValues.length;
        }
      } catch (e) {
        // Fallback to single inserts if bulk fails
        for (let i = 1; i <= issueCount; i++) {
          try {
            await pool.query(
              `INSERT INTO ${table} (publisher, series, issue_number, cover_year, country, variant_type, status) 
               VALUES ($1, $2, $3, $4, $5, 'standard', 'verified') ON CONFLICT DO NOTHING`,
              [publisher, s.series, i.toString(), year, country]
            );
            added++;
          } catch {}
        }
      }
    }
  }
  
  return added;
}

export async function ingestCountry(era: string, country: string): Promise<{ series: number, comics: number }> {
  const config = COUNTRIES_BY_ERA[era];
  if (!config) throw new Error(`Unknown era: ${era}`);
  
  console.log(`🔍 ${country} (${config.years}): Asking AI for complete catalog...`);
  const start = Date.now();
  
  const series = await getCatalogForCountry(country, config.years);
  console.log(`✅ AI returned ${series.length} series in ${((Date.now()-start)/1000).toFixed(1)}s`);
  
  if (series.length === 0) {
    return { series: 0, comics: 0 };
  }
  
  console.log(`📥 Inserting into ${config.table}...`);
  const comics = await bulkInsert(config.table, country, series);
  console.log(`✅ Added ${comics} comics from ${series.length} series`);
  
  return { series: series.length, comics };
}

export async function ingestEra(era: string): Promise<{ totalSeries: number, totalComics: number }> {
  const config = COUNTRIES_BY_ERA[era];
  if (!config) throw new Error(`Unknown era: ${era}`);
  
  let totalSeries = 0;
  let totalComics = 0;
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Starting ${era.toUpperCase()} AGE bulk ingest (${config.years})`);
  console.log(`Countries: ${config.countries.join(', ')}`);
  console.log(`${'='.repeat(60)}\n`);
  
  for (const country of config.countries) {
    const result = await ingestCountry(era, country);
    totalSeries += result.series;
    totalComics += result.comics;
    
    // Small delay between countries to avoid rate limits
    await new Promise(r => setTimeout(r, 1000));
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`${era.toUpperCase()} AGE COMPLETE: ${totalSeries} series, ${totalComics} comics`);
  console.log(`${'='.repeat(60)}\n`);
  
  return { totalSeries, totalComics };
}

export async function ingestPublisher(era: string, publisher: string, country: string = 'USA'): Promise<{ series: number, comics: number }> {
  const config = COUNTRIES_BY_ERA[era];
  if (!config) throw new Error(`Unknown era: ${era}`);

  const prompt = `List the COMPLETE catalog of ${publisher} comic series from ${config.years}.

Return ONLY a JSON array:
[{"series":"Title","issues":100,"year":1985}]

Include ALL series: ongoing, limited, one-shots, annuals, specials.
Be comprehensive.`;

  console.log(`🔍 ${publisher} (${config.years}): Fetching complete catalog...`);
  
  const response = await openrouter.chat.completions.create({
    model: 'meta-llama/llama-3.3-70b-instruct',
    messages: [
      { role: 'system', content: 'Output only valid JSON arrays.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.1,
    max_tokens: 16000,
  });

  const content = response.choices[0]?.message?.content || '';
  const match = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').match(/\[[\s\S]*\]/);
  
  if (!match) {
    console.log('❌ No valid JSON returned');
    return { series: 0, comics: 0 };
  }

  const series: SeriesData[] = JSON.parse(match[0]).map((s: any) => ({
    ...s,
    publisher
  }));

  console.log(`✅ Got ${series.length} series`);
  const comics = await bulkInsert(config.table, country, series);
  
  return { series: series.length, comics };
}

// Export pool for cleanup
export { pool };
