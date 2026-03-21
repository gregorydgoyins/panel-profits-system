/**
 * BRONZE AGE MANIFEST V2 - COMPREHENSIVE EXPANSION
 * Follows the Silver Age pattern to reach 300K+ comics
 * 
 * Uses:
 * - Mandatory publisher lists by region
 * - Multi-phase AI expansion with regional stratification  
 * - Higher issue ceilings (no 300 cap)
 * - Proper country assignment
 * - Wikipedia/GCD-style comprehensive coverage
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

// MANDATORY BRONZE AGE PUBLISHERS - Must be included
const MANDATORY_PUBLISHERS = {
  USA_MAJOR: [
    { name: 'Marvel Comics', expectedSeries: 200, expectedIssues: 15000 },
    { name: 'DC Comics', expectedSeries: 180, expectedIssues: 14000 },
    { name: 'Archie Comics', expectedSeries: 80, expectedIssues: 6000 },
    { name: 'Charlton Comics', expectedSeries: 100, expectedIssues: 5000 },
    { name: 'Gold Key Comics', expectedSeries: 60, expectedIssues: 3000 },
    { name: 'Harvey Comics', expectedSeries: 50, expectedIssues: 2500 },
  ],
  USA_INDEPENDENT: [
    { name: 'Dark Horse Comics', expectedSeries: 80, expectedIssues: 3000 },
    { name: 'Valiant Comics', expectedSeries: 40, expectedIssues: 1500 },
    { name: 'Eclipse Comics', expectedSeries: 60, expectedIssues: 2000 },
    { name: 'First Comics', expectedSeries: 50, expectedIssues: 1800 },
    { name: 'Pacific Comics', expectedSeries: 30, expectedIssues: 800 },
    { name: 'Comico', expectedSeries: 40, expectedIssues: 1200 },
    { name: 'Atlas/Seaboard Comics', expectedSeries: 25, expectedIssues: 100 },
    { name: 'Warren Publishing', expectedSeries: 20, expectedIssues: 600 },
    { name: 'Whitman Comics', expectedSeries: 40, expectedIssues: 1500 },
    { name: 'Now Comics', expectedSeries: 30, expectedIssues: 900 },
    { name: 'Innovation Comics', expectedSeries: 25, expectedIssues: 700 },
    { name: 'Continuity Comics', expectedSeries: 15, expectedIssues: 300 },
    { name: 'Malibu Comics', expectedSeries: 35, expectedIssues: 1000 },
    { name: 'Eternity Comics', expectedSeries: 20, expectedIssues: 500 },
  ],
  UK: [
    { name: 'IPC Magazines', expectedSeries: 60, expectedIssues: 18000 },
    { name: 'Fleetway', expectedSeries: 50, expectedIssues: 15000 },
    { name: 'DC Thomson', expectedSeries: 40, expectedIssues: 12000 },
    { name: 'Marvel UK', expectedSeries: 80, expectedIssues: 8000 },
    { name: 'Quality Communications', expectedSeries: 20, expectedIssues: 1500 },
    { name: '2000 AD/Rebellion', expectedSeries: 30, expectedIssues: 2000 },
    { name: 'Titan Comics', expectedSeries: 15, expectedIssues: 500 },
  ],
  ITALY: [
    { name: 'Panini Comics', expectedSeries: 100, expectedIssues: 8000 },
    { name: 'Editoriale Corno', expectedSeries: 60, expectedIssues: 5000 },
    { name: 'Sergio Bonelli Editore', expectedSeries: 40, expectedIssues: 4000 },
    { name: 'Star Comics', expectedSeries: 30, expectedIssues: 2000 },
    { name: 'Play Press', expectedSeries: 25, expectedIssues: 1500 },
  ],
  FRANCE: [
    { name: 'Editions Lug', expectedSeries: 50, expectedIssues: 4000 },
    { name: 'Dargaud', expectedSeries: 40, expectedIssues: 2000 },
    { name: 'Dupuis', expectedSeries: 35, expectedIssues: 1800 },
    { name: 'Glenat', expectedSeries: 30, expectedIssues: 1500 },
    { name: 'Semic', expectedSeries: 40, expectedIssues: 3000 },
  ],
  GERMANY: [
    { name: 'Ehapa Verlag', expectedSeries: 50, expectedIssues: 4000 },
    { name: 'Williams Verlag', expectedSeries: 40, expectedIssues: 3000 },
    { name: 'Condor Verlag', expectedSeries: 30, expectedIssues: 2000 },
    { name: 'BSV Williams', expectedSeries: 25, expectedIssues: 1500 },
  ],
  SPAIN: [
    { name: 'Editorial Bruguera', expectedSeries: 60, expectedIssues: 5000 },
    { name: 'Vertice', expectedSeries: 50, expectedIssues: 4000 },
    { name: 'Forum', expectedSeries: 40, expectedIssues: 3000 },
    { name: 'Zinco', expectedSeries: 35, expectedIssues: 2500 },
  ],
  MEXICO: [
    { name: 'Editorial Novaro', expectedSeries: 80, expectedIssues: 8000 },
    { name: 'Editorial Vid', expectedSeries: 40, expectedIssues: 3000 },
    { name: 'Novedades Editores', expectedSeries: 30, expectedIssues: 2000 },
  ],
  BRAZIL: [
    { name: 'Editora Abril', expectedSeries: 60, expectedIssues: 5000 },
    { name: 'EBAL', expectedSeries: 50, expectedIssues: 4000 },
    { name: 'Editora Globo', expectedSeries: 30, expectedIssues: 2000 },
    { name: 'RGE', expectedSeries: 25, expectedIssues: 1500 },
  ],
  ARGENTINA: [
    { name: 'Editorial Columba', expectedSeries: 40, expectedIssues: 3000 },
    { name: 'Record', expectedSeries: 30, expectedIssues: 2000 },
  ],
  CANADA: [
    { name: 'Comely Comix', expectedSeries: 15, expectedIssues: 400 },
    { name: 'Matrix Graphic Series', expectedSeries: 10, expectedIssues: 200 },
    { name: 'Aircel Comics', expectedSeries: 25, expectedIssues: 600 },
  ],
  AUSTRALIA: [
    { name: 'Murray Comics', expectedSeries: 30, expectedIssues: 2000 },
    { name: 'Newton Comics', expectedSeries: 25, expectedIssues: 1500 },
    { name: 'Federal Publishing', expectedSeries: 20, expectedIssues: 1000 },
    { name: 'Yaffa Publishing', expectedSeries: 30, expectedIssues: 2000 },
  ],
  INDIA: [
    { name: 'Amar Chitra Katha', expectedSeries: 100, expectedIssues: 6000 },
    { name: 'Diamond Comics', expectedSeries: 60, expectedIssues: 4000 },
    { name: 'Raj Comics', expectedSeries: 50, expectedIssues: 3000 },
    { name: 'Indrajal Comics', expectedSeries: 40, expectedIssues: 2500 },
  ],
  JAPAN: [
    { name: 'Shonen Jump (superhero)', expectedSeries: 30, expectedIssues: 2000 },
    { name: 'Kodansha (superhero)', expectedSeries: 25, expectedIssues: 1500 },
  ],
};

const REGION_COUNTRIES: Record<string, string> = {
  USA_MAJOR: 'USA',
  USA_INDEPENDENT: 'USA',
  UK: 'UK',
  ITALY: 'Italy',
  FRANCE: 'France',
  GERMANY: 'Germany',
  SPAIN: 'Spain',
  MEXICO: 'Mexico',
  BRAZIL: 'Brazil',
  ARGENTINA: 'Argentina',
  CANADA: 'Canada',
  AUSTRALIA: 'Australia',
  INDIA: 'India',
  JAPAN: 'Japan',
};

interface AISeries {
  publisher: string;
  title: string;
  startYear: number;
  endYear: number;
  issueCount: number;
  genre: string;
}

async function queryOpenRouter(prompt: string): Promise<string | null> {
  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 8000
    });
    return response.choices[0]?.message?.content || null;
  } catch (error) {
    console.error('OpenRouter query error:', error);
    return null;
  }
}

function cleanJsonResponse(text: string): any[] {
  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      let jsonStr = jsonMatch[0]
        .replace(/,\s*]/g, ']')
        .replace(/,\s*}/g, '}')
        .replace(/[\x00-\x1F\x7F]/g, '');
      return JSON.parse(jsonStr);
    }
  } catch (e) {
    console.log('JSON parse failed, trying line extraction...');
  }
  
  const items: any[] = [];
  const titleMatches = text.matchAll(/"title"\s*:\s*"([^"]+)"/g);
  for (const match of titleMatches) {
    items.push({ title: match[1], startYear: 1970, endYear: 1985, issueCount: 50 });
  }
  return items;
}

async function discoverSeriesForPublisher(
  publisher: string, 
  country: string, 
  expectedSeries: number
): Promise<AISeries[]> {
  const prompt = `List ${expectedSeries} superhero comic book series published by "${publisher}" (${country}) during the Bronze Age (1970-1985).

Include:
- Main superhero titles
- Team books
- Spinoffs and limited series
- Annuals counted as separate entries
- Reprints of American comics if foreign publisher

Return a JSON array with accurate issue counts:
[{"publisher": "${publisher}", "title": "Series Name", "startYear": 1970, "endYear": 1985, "issueCount": 100, "genre": "superhero"}]

Be comprehensive - list ALL known series, not just major ones. Use accurate issue counts from comics databases.

Respond with ONLY the JSON array.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];

  const series = cleanJsonResponse(response);
  return series.map((s: any) => ({
    publisher: s.publisher || publisher,
    title: s.title || 'Unknown',
    startYear: parseInt(s.startYear) || 1970,
    endYear: Math.min(parseInt(s.endYear) || 1985, 1985),
    issueCount: parseInt(s.issueCount) || 50,
    genre: s.genre || 'superhero'
  }));
}

let isRunning = false;
let stats = { publishers: 0, series: 0, issues: 0 };

export async function runBronzeAgeManifestV2(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Bronze Age Manifest V2 already running');
    return stats;
  }

  isRunning = true;
  stats = { publishers: 0, series: 0, issues: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🤖 BRONZE AGE MANIFEST V2 - COMPREHENSIVE EXPANSION');
  console.log('   Target: 300K+ comics across 200+ publishers worldwide');
  console.log('   Following Silver Age pattern for complete coverage');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    for (const [region, publishers] of Object.entries(MANDATORY_PUBLISHERS)) {
      const country = REGION_COUNTRIES[region];
      console.log(`\n📍 Processing ${region} (${country}) - ${publishers.length} publishers...`);

      for (const pub of publishers) {
        // Add publisher to manifest
        await sql`
          INSERT INTO manifest_publishers (name, era, country, years_active, status)
          VALUES (${pub.name}, 'Bronze Age', ${country}, '1970-1985', 'active')
          ON CONFLICT (name, era) DO NOTHING
        `;
        stats.publishers++;

        // Discover series for this publisher
        const series = await discoverSeriesForPublisher(pub.name, country, pub.expectedSeries);
        
        for (const s of series) {
          const yearsRange = `${s.startYear}-${s.endYear}`;
          await sql`
            INSERT INTO manifest_series (publisher, title, era, years, total_issues, genre, status, country)
            VALUES (${s.publisher}, ${s.title}, 'Bronze Age', ${yearsRange}, ${s.issueCount}, ${s.genre}, 'active', ${country})
            ON CONFLICT (publisher, title, era) DO UPDATE SET 
              total_issues = GREATEST(manifest_series.total_issues, EXCLUDED.total_issues),
              country = EXCLUDED.country
          `;
          stats.series++;
          stats.issues += s.issueCount;
        }

        console.log(`   ✅ ${pub.name}: ${series.length} series, ${series.reduce((a, s) => a + s.issueCount, 0)} issues`);
        
        // Rate limit
        await new Promise(r => setTimeout(r, 1500));
      }
    }

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('🎉 BRONZE AGE MANIFEST V2 COMPLETE!');
    console.log(`   Publishers: ${stats.publishers}`);
    console.log(`   Series: ${stats.series}`);
    console.log(`   Total Issues: ${stats.issues.toLocaleString()}`);
    console.log('═══════════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Bronze Age Manifest V2 error:', error);
  } finally {
    isRunning = false;
  }

  return stats;
}

export function getBronzeAgeManifestV2Status() {
  return { isRunning, stats };
}
