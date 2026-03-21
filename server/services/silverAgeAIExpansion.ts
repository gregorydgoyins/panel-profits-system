/**
 * SILVER AGE AI EXPANSION
 * Uses OpenRouter to research comprehensive domestic and foreign publishers/titles
 * for the Silver Age (1956-1970) - THE BIRTH OF MODERN SUPERHEROES
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

interface AIPublisher {
  name: string;
  country: string;
  years: string;
}

interface AISeries {
  publisher: string;
  title: string;
  startYear: number;
  endYear: number;
  issueCount: number;
}

async function queryOpenRouter(prompt: string): Promise<string | null> {
  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 4000
    });
    return response.choices[0]?.message?.content || null;
  } catch (error) {
    console.error('OpenRouter query error:', error);
    return null;
  }
}

function cleanJsonResponse(text: string): any[] {
  try {
    const jsonMatch = text.match(/\[[\s\S]*?\]/);
    if (jsonMatch) {
      let jsonStr = jsonMatch[0]
        .replace(/,\s*]/g, ']')
        .replace(/,\s*}/g, '}')
        .replace(/[\x00-\x1F\x7F]/g, '');
      return JSON.parse(jsonStr);
    }
  } catch (e) {
    console.log('First parse failed, trying fallback extraction...');
  }
  
  const items: any[] = [];
  const nameMatches = text.matchAll(/"name"\s*:\s*"([^"]+)"/g);
  for (const match of nameMatches) {
    items.push({ name: match[1], country: 'USA', years: '1956-1970' });
  }
  return items;
}

async function researchDomesticPublishers(): Promise<AIPublisher[]> {
  console.log('🔍 Researching ALL Silver Age domestic publishers via AI...');
  
  const prompt = `List ALL US comic book publishers active during the Silver Age (1956-1970) that published superhero comics.

Return a JSON array with each publisher having: name, country (USA), years.

MUST include these publishers:
- Marvel Comics (1961-1970: birth of Spider-Man, Fantastic Four, X-Men, Hulk, Thor, Iron Man, Avengers, Daredevil)
- DC Comics (1956-1970: Flash rebirth, Green Lantern, Justice League, Teen Titans, Atom, Hawkman)
- Charlton Comics (Blue Beetle, Captain Atom, Question)
- ACG (American Comics Group - Herbie, Unknown Worlds)
- Archie Comics (Mighty Comics: Fly, Shield, Mighty Crusaders)
- Dell Comics
- Gold Key Comics
- Harvey Comics
- Tower Comics (T.H.U.N.D.E.R. Agents)
- Lightning Comics
- MF Enterprises (Captain Marvel knockoff)

Respond with ONLY the JSON array.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];
  const publishers = cleanJsonResponse(response);
  console.log(`   Parsed ${publishers.length} domestic publishers`);
  return publishers;
}

async function researchForeignPublishers(): Promise<AIPublisher[]> {
  console.log('🌍 Researching foreign Silver Age publishers via AI...');
  
  const prompt = `List ALL foreign (non-US) comic book publishers active during the Silver Age (1956-1970) that published superhero comics.

Return a JSON array with each publisher having: name, country, years.

Include publishers from UK, France, Germany, Italy, Spain, Mexico, Brazil, Argentina, Australia.

Key publishers:
- UK: Odhams Press (Power Comics), Fleetway, IPC, DC Thomson
- France: Editions Lug (Strange, Marvel reprints)
- Germany: Williams Verlag, BSV
- Italy: Editoriale Corno
- Spain: Editorial Bruguera, Vertice
- Mexico: Editorial Novaro (licensed DC/Marvel)
- Brazil: EBAL, Editora Abril
- Australia: K.G. Murray, Horwitz

Respond with ONLY the JSON array.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];
  const publishers = cleanJsonResponse(response);
  console.log(`   Parsed ${publishers.length} foreign publishers`);
  return publishers;
}

async function researchKeySeriesForPublisher(publisher: string, country: string): Promise<AISeries[]> {
  const isMarvel = publisher.toLowerCase().includes('marvel');
  const isDC = publisher.toLowerCase().includes('dc');
  
  let specificTitles = '';
  if (isMarvel) {
    specificTitles = `MUST include ALL these Marvel Silver Age titles with ACCURATE issue counts:
- Amazing Spider-Man (1963-1970): ~90 issues
- Fantastic Four (1961-1970): ~100 issues
- Incredible Hulk Vol 1 (1962-1963): 6 issues, then Vol 2 (1968-1970): ~30 issues
- Journey into Mystery / Thor (1962-1970): ~100 issues
- Tales of Suspense / Iron Man & Captain America (1963-1968): ~60 issues
- Tales to Astonish / Hulk & Sub-Mariner (1962-1968): ~70 issues
- X-Men (1963-1970): ~66 issues
- Avengers (1963-1970): ~80 issues
- Daredevil (1964-1970): ~70 issues
- Strange Tales / Dr. Strange & Nick Fury (1963-1968): ~60 issues
- Captain America (1968-1970): ~30 issues
- Iron Man (1968-1970): ~30 issues
- Sub-Mariner (1968-1970): ~30 issues
- Silver Surfer (1968-1970): 18 issues
- Amazing Fantasy #15 (Spider-Man debut)
- Sgt. Fury and His Howling Commandos
- Nick Fury, Agent of SHIELD
- Captain Marvel (1968-1970)`;
  } else if (isDC) {
    specificTitles = `MUST include ALL these DC Silver Age titles with ACCURATE issue counts:
- Showcase (1956-1970): ~90 issues (launched Flash, Green Lantern, etc)
- The Flash (1959-1970): ~200 issues
- Green Lantern (1960-1970): ~80 issues  
- Justice League of America (1960-1970): ~80 issues
- The Brave and the Bold (1955-1970): ~90 issues
- Batman (1956-1970): ~180 issues
- Detective Comics (1956-1970): ~180 issues
- Action Comics (1956-1970): ~180 issues
- Superman (1956-1970): ~180 issues
- World's Finest (1956-1970): ~180 issues
- Adventure Comics (1956-1970): ~180 issues (Legion of Super-Heroes)
- Superboy (1956-1970): ~140 issues
- Wonder Woman (1956-1970): ~180 issues
- Aquaman (1962-1970): ~56 issues
- Atom (1962-1968): ~38 issues
- Hawkman (1964-1968): ~27 issues
- Teen Titans (1966-1970): ~31 issues
- Metal Men (1963-1970): ~41 issues
- Doom Patrol (1964-1968): ~22 issues`;
  }
  
  const seriesCount = isMarvel || isDC ? '60-100' : '20-40';
  
  const prompt = `List ${seriesCount} superhero comic series published by "${publisher}" (${country}) during the Silver Age (1956-1970).

${specificTitles}

Return a JSON array with: publisher, title, startYear, endYear, issueCount.
Use ACCURATE issue counts for the Silver Age period.

Example:
[{"publisher": "${publisher}", "title": "Amazing Spider-Man", "startYear": 1963, "endYear": 1970, "issueCount": 90}]

Respond with ONLY the JSON array.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];

  try {
    const series = cleanJsonResponse(response);
    return series.map((s: any) => ({
      publisher: s.publisher || publisher,
      title: s.title || 'Unknown',
      startYear: parseInt(s.startYear) || 1956,
      endYear: parseInt(s.endYear) || 1970,
      issueCount: parseInt(s.issueCount) || 50
    }));
  } catch (e) {
    console.error(`Failed to parse series for ${publisher}:`, e);
  }
  return [];
}

let isRunning = false;
let stats = { publishers: 0, series: 0, issues: 0 };

export async function runSilverAgeAIExpansion(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Silver Age AI expansion already running');
    return stats;
  }

  isRunning = true;
  stats = { publishers: 0, series: 0, issues: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🤖 SILVER AGE AI EXPANSION - Using OpenRouter');
  console.log('   THE BIRTH OF MODERN SUPERHEROES (1956-1970)');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    const domesticPubs = await researchDomesticPublishers();
    console.log(`✅ Found ${domesticPubs.length} domestic publishers`);

    const foreignPubs = await researchForeignPublishers();
    console.log(`✅ Found ${foreignPubs.length} foreign publishers`);

    const allPublishers = [...domesticPubs, ...foreignPubs];

    for (const pub of allPublishers) {
      await sql`
        INSERT INTO manifest_publishers (name, era, country, years_active, status)
        VALUES (${pub.name}, 'Silver Age', ${pub.country}, ${pub.years}, 'active')
        ON CONFLICT (name, era) DO NOTHING
      `;
      stats.publishers++;
    }
    console.log(`\n✅ Added ${stats.publishers} publishers to manifest`);

    console.log('\n📚 Researching series for each publisher...');
    
    for (const pub of allPublishers) {
      const series = await researchKeySeriesForPublisher(pub.name, pub.country);
      
      for (const s of series) {
        const yearsRange = `${s.startYear}-${s.endYear}`;
        await sql`
          INSERT INTO manifest_series (publisher, title, era, years, total_issues, genre, status)
          VALUES (${s.publisher}, ${s.title}, 'Silver Age', ${yearsRange}, ${s.issueCount}, 'superhero', 'active')
          ON CONFLICT (publisher, title, era) DO NOTHING
        `;
        stats.series++;
        stats.issues += s.issueCount;
      }
      
      console.log(`   ✅ ${pub.name}: ${series.length} series added`);
      await new Promise(r => setTimeout(r, 1000));
    }

    console.log('\n🎉 SILVER AGE AI EXPANSION COMPLETE!');
    console.log(`   Publishers: ${stats.publishers}`);
    console.log(`   Series: ${stats.series}`);
    console.log(`   Total Issues: ${stats.issues}`);

  } finally {
    isRunning = false;
  }

  return stats;
}

export function getSilverAgeAIExpansionStatus() {
  return { isRunning, stats };
}
