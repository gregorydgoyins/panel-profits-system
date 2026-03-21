/**
 * COPPER AGE MANIFEST V2 (1985-1996)
 * Comprehensive worldwide expansion - ALL publishers, foreign + domestic
 * Follows Golden Age template with lessons from Silver/Bronze
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

interface Publisher {
  name: string;
  country: string;
  region: string;
}

interface SeriesInfo {
  name: string;
  startYear: number;
  endYear: number;
  totalIssues: number;
  publisher: string;
  country: string;
}

const COPPER_AGE_PUBLISHERS: Publisher[] = [
  // USA Major
  { name: 'Marvel Comics', country: 'USA', region: 'North America' },
  { name: 'DC Comics', country: 'USA', region: 'North America' },
  { name: 'Dark Horse Comics', country: 'USA', region: 'North America' },
  { name: 'Image Comics', country: 'USA', region: 'North America' },
  { name: 'Valiant Comics', country: 'USA', region: 'North America' },
  { name: 'Malibu Comics', country: 'USA', region: 'North America' },
  { name: 'Eclipse Comics', country: 'USA', region: 'North America' },
  { name: 'First Comics', country: 'USA', region: 'North America' },
  { name: 'Comico', country: 'USA', region: 'North America' },
  { name: 'Pacific Comics', country: 'USA', region: 'North America' },
  { name: 'Now Comics', country: 'USA', region: 'North America' },
  { name: 'Continuity Comics', country: 'USA', region: 'North America' },
  { name: 'Eternity Comics', country: 'USA', region: 'North America' },
  { name: 'Innovation Comics', country: 'USA', region: 'North America' },
  { name: 'Acclaim Comics', country: 'USA', region: 'North America' },
  { name: 'Topps Comics', country: 'USA', region: 'North America' },
  { name: 'Harris Comics', country: 'USA', region: 'North America' },
  { name: 'Defiant Comics', country: 'USA', region: 'North America' },
  { name: 'Broadway Comics', country: 'USA', region: 'North America' },
  { name: 'Crusade Comics', country: 'USA', region: 'North America' },
  { name: 'Avatar Press', country: 'USA', region: 'North America' },
  { name: 'Antarctic Press', country: 'USA', region: 'North America' },
  { name: 'Chaos! Comics', country: 'USA', region: 'North America' },
  { name: 'Lightning Comics', country: 'USA', region: 'North America' },
  { name: 'London Night Studios', country: 'USA', region: 'North America' },
  { name: 'Archie Comics', country: 'USA', region: 'North America' },
  { name: 'Harvey Comics', country: 'USA', region: 'North America' },
  { name: 'Gladstone Publishing', country: 'USA', region: 'North America' },
  { name: 'Disney Comics', country: 'USA', region: 'North America' },
  
  // UK
  { name: 'Marvel UK', country: 'UK', region: 'Europe' },
  { name: 'Fleetway', country: 'UK', region: 'Europe' },
  { name: 'IPC Magazines', country: 'UK', region: 'Europe' },
  { name: '2000 AD', country: 'UK', region: 'Europe' },
  { name: 'Titan Books', country: 'UK', region: 'Europe' },
  { name: 'Quality Comics UK', country: 'UK', region: 'Europe' },
  { name: 'Trident Comics', country: 'UK', region: 'Europe' },
  
  // Italy
  { name: 'Panini Comics', country: 'Italy', region: 'Europe' },
  { name: 'Editoriale Corno', country: 'Italy', region: 'Europe' },
  { name: 'Star Comics', country: 'Italy', region: 'Europe' },
  { name: 'Play Press', country: 'Italy', region: 'Europe' },
  { name: 'Marvel Italia', country: 'Italy', region: 'Europe' },
  
  // France
  { name: 'Editions Lug', country: 'France', region: 'Europe' },
  { name: 'Semic', country: 'France', region: 'Europe' },
  { name: 'Aredit', country: 'France', region: 'Europe' },
  
  // Germany
  { name: 'Bastei Verlag', country: 'Germany', region: 'Europe' },
  { name: 'Condor Verlag', country: 'Germany', region: 'Europe' },
  { name: 'Ehapa Verlag', country: 'Germany', region: 'Europe' },
  
  // Spain
  { name: 'Forum', country: 'Spain', region: 'Europe' },
  { name: 'Planeta DeAgostini', country: 'Spain', region: 'Europe' },
  { name: 'Vertice', country: 'Spain', region: 'Europe' },
  
  // Latin America
  { name: 'Editorial Novaro', country: 'Mexico', region: 'Latin America' },
  { name: 'Editorial Vid', country: 'Mexico', region: 'Latin America' },
  { name: 'EBAL', country: 'Brazil', region: 'Latin America' },
  { name: 'Editora Abril', country: 'Brazil', region: 'Latin America' },
  { name: 'Editorial Columba', country: 'Argentina', region: 'Latin America' },
  
  // Canada
  { name: 'Comely Comix', country: 'Canada', region: 'North America' },
  { name: 'Matrix Graphic Series', country: 'Canada', region: 'North America' },
  
  // Australia
  { name: 'K.G. Murray', country: 'Australia', region: 'Oceania' },
  { name: 'Federal Publishing', country: 'Australia', region: 'Oceania' },
  
  // Japan (English editions)
  { name: 'Viz Communications', country: 'Japan', region: 'Asia' },
  { name: 'Dark Horse Manga', country: 'Japan', region: 'Asia' },
  
  // India
  { name: 'Raj Comics', country: 'India', region: 'Asia' },
  { name: 'Diamond Comics India', country: 'India', region: 'Asia' },
  { name: 'Manoj Comics', country: 'India', region: 'Asia' },
];

let isRunning = false;
let stats = { publishers: 0, series: 0, issues: 0 };

async function researchSeriesWithAI(publisher: Publisher): Promise<SeriesInfo[]> {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
  if (!apiKey) {
    console.log(`   ⚠️ No OpenRouter API key - skipping AI discovery for ${publisher.name}`);
    return [];
  }

  const prompt = `List ALL superhero comic series published by "${publisher.name}" (${publisher.country}) during the Copper Age (1985-1996).

Include:
- Main superhero titles
- Team books
- Limited series and miniseries
- Annuals and specials
- Crossover events
- Character spinoffs

Return JSON array (50+ series if major publisher, 10+ if smaller):
[{"name": "Series Name", "startYear": 1985, "endYear": 1996, "totalIssues": 100}]

CRITICAL: Only include REAL series. No made-up titles.`;

  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      max_tokens: 4000
    });

    const content = response.choices?.[0]?.message?.content || '';
    const jsonMatch = content.match(/\[[\s\S]*\]/);

    if (jsonMatch) {
      const series = JSON.parse(jsonMatch[0]);
      return series.map((s: any) => ({
        ...s,
        publisher: publisher.name,
        country: publisher.country
      }));
    }
  } catch (error) {
    console.error(`AI research error for ${publisher.name}:`, error);
  }

  return [];
}

export async function runCopperAgeManifestV2(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Copper Age Manifest V2 already running');
    return stats;
  }

  isRunning = true;
  stats = { publishers: 0, series: 0, issues: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🟤 COPPER AGE MANIFEST V2 - COMPREHENSIVE EXPANSION (1985-1996)');
  console.log(`   Publishers: ${COPPER_AGE_PUBLISHERS.length}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    for (const publisher of COPPER_AGE_PUBLISHERS) {
      if (!isRunning) break;

      console.log(`\n📚 Researching ${publisher.name} (${publisher.country})...`);
      
      const series = await researchSeriesWithAI(publisher);
      console.log(`   Found ${series.length} series`);

      for (const s of series) {
        try {
          await sql`
            INSERT INTO manifest_series (
              publisher, title, first_issue, last_issue, total_issues, 
              era, country, status
            ) VALUES (
              ${publisher.name}, ${s.name}, 1, ${s.totalIssues}, 
              ${s.totalIssues}, 'Copper Age', ${publisher.country}, 'pending'
            )
            ON CONFLICT (publisher, title, era) DO UPDATE SET
              total_issues = GREATEST(manifest_series.total_issues, EXCLUDED.total_issues),
              updated_at = NOW()
          `;
          stats.series++;
          stats.issues += s.totalIssues;
        } catch (err) {
          // Skip duplicates
        }
      }

      stats.publishers++;
      console.log(`   ✅ ${publisher.name}: ${series.length} series added`);
      
      await new Promise(r => setTimeout(r, 500));
    }

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log(`✅ COPPER AGE MANIFEST V2 COMPLETE`);
    console.log(`   Publishers: ${stats.publishers}`);
    console.log(`   Series: ${stats.series}`);
    console.log(`   Issues: ${stats.issues.toLocaleString()}`);
    console.log('═══════════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Copper Age Manifest V2 error:', error);
  }

  isRunning = false;
  return stats;
}

export function stopCopperAgeManifestV2(): void {
  isRunning = false;
}

export function getCopperAgeManifestStats() {
  return { isRunning, ...stats };
}
