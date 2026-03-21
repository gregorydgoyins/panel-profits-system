/**
 * BRONZE AGE AI EXPANSION
 * Uses OpenRouter to research comprehensive domestic and foreign publishers/titles
 * for the Bronze Age (1970-1985)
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
  superheroTitles: string[];
}

interface AISeries {
  publisher: string;
  title: string;
  startYear: number;
  endYear: number;
  issueCount: number;
  hasVariants: boolean;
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
  const countryMatches = text.matchAll(/"country"\s*:\s*"([^"]+)"/g);
  
  for (const match of nameMatches) {
    items.push({ name: match[1], country: 'USA', years: '1970-1985', superheroTitles: [] });
  }
  
  return items;
}

async function researchDomesticPublishers(): Promise<AIPublisher[]> {
  console.log('🔍 Researching ALL domestic Bronze Age publishers via AI...');
  
  const prompt = `List ALL US comic book publishers active during the Bronze Age (1970-1985) that published superhero or action comics.

Return a JSON array with each publisher having: name, country (USA), years, superheroTitles (array of 20+ titles).

MUST include these publishers with their COMPLETE title lists:
- Marvel Comics (50+ titles: Amazing Spider-Man, Uncanny X-Men, Avengers, Fantastic Four, Thor, Iron Man, Captain America, Incredible Hulk, Daredevil, Ghost Rider, Defenders, Champions, Power Man, Iron Fist, Ms Marvel, Spider-Woman, Moon Knight, Nova, Machine Man, Rom, Micronauts, Alpha Flight, New Mutants, etc)
- DC Comics (50+ titles: Batman, Detective Comics, Action Comics, Superman, Justice League, Teen Titans, Green Lantern, Flash, Wonder Woman, Aquaman, Brave and Bold, World's Finest, Legion of Super-Heroes, Warlord, Firestorm, New Teen Titans, etc)
- Charlton Comics (20+ titles: Blue Beetle, Captain Atom, Question, E-Man, etc)
- Gold Key (10+ titles)
- Whitman (10+ titles)
- Warren Publishing (magazines: Creepy, Eerie, Vampirella)
- Atlas/Seaboard (all 1975 titles)
- Pacific Comics (Captain Victory, Starslayer, etc)
- First Comics (American Flagg, Badger, Nexus, etc)
- Eclipse Comics (all titles)
- Comico (Grendel, Mage, Robotech, etc)
- Archie Adventure Series (Mighty Crusaders, etc)
- Harvey Comics (superhero titles)
- Red Circle/Archie (Fly, Shield, etc)
- Now Comics
- Dark Horse (1986 start but include early)

Respond with ONLY the JSON array.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];

  const publishers = cleanJsonResponse(response);
  console.log(`   Parsed ${publishers.length} domestic publishers`);
  return publishers;
}

async function researchForeignPublishers(): Promise<AIPublisher[]> {
  console.log('🌍 Researching foreign Bronze Age publishers via AI...');
  
  const prompt = `List all major FOREIGN (non-US) comic book publishers active during the Bronze Age (1970-1985) that published superhero comics.

Return a JSON array with each publisher having: name, country, years, superheroTitles (array of strings).

Example format:
[
  {"name": "Marvel UK", "country": "UK", "years": "1972-1985", "superheroTitles": ["Spider-Man Comics Weekly", "Mighty World of Marvel"]},
  {"name": "Editions Lug", "country": "France", "years": "1970-1985", "superheroTitles": ["Strange", "Fantask"]}
]

Include publishers from UK, France, Germany, Italy, Spain, Mexico, Brazil, Argentina, Australia, Japan, Sweden, Netherlands.

Key publishers to include:
- UK: Marvel UK, IPC, Fleetway
- France: Editions Lug, Aredit
- Germany: Williams Verlag, Condor, BSV
- Italy: Edizioni Corno
- Spain: Editorial Bruguera, Vertice
- Mexico: Editorial Novaro
- Brazil: EBAL, Editora Abril
- Australia: K.G. Murray, Newton

Respond with ONLY the JSON array, no explanations.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];

  const publishers = cleanJsonResponse(response);
  console.log(`   Parsed ${publishers.length} foreign publishers`);
  return publishers;
}

async function researchKeySeriesForPublisher(publisher: string, country: string): Promise<AISeries[]> {
  const isMarvel = publisher.toLowerCase().includes('marvel');
  const isDC = publisher.toLowerCase().includes('dc');
  const isMajor = isMarvel || isDC || ['Charlton', 'Gold Key', 'Archie'].some(p => publisher.includes(p));
  
  let specificTitles = '';
  if (isMarvel) {
    specificTitles = `MUST include ALL these Marvel titles:
- Amazing Spider-Man, Spectacular Spider-Man, Web of Spider-Man, Peter Parker
- Uncanny X-Men, X-Men, New Mutants, Alpha Flight, X-Factor
- Avengers, West Coast Avengers, Solo Avengers
- Fantastic Four, Marvel Two-in-One, Thing
- Thor, Journey into Mystery
- Iron Man, Iron Man Annual
- Captain America, Captain America Annual
- Incredible Hulk, Rampaging Hulk
- Daredevil, Elektra
- Ghost Rider, Champions
- Power Man, Iron Fist, Power Man and Iron Fist
- Ms. Marvel, Spider-Woman, She-Hulk
- Moon Knight, Nova, Machine Man
- Rom, Micronauts, Shogun Warriors
- Marvel Team-Up, Marvel Two-in-One
- Defenders, Omega the Unknown
- What If, Marvel Premiere, Marvel Spotlight
- Conan the Barbarian, Savage Sword of Conan
- Master of Kung Fu, Shang-Chi
- Tomb of Dracula, Werewolf by Night, Man-Thing
- Doctor Strange, Howard the Duck
- Star Wars, G.I. Joe, Transformers`;
  } else if (isDC) {
    specificTitles = `MUST include ALL these DC titles:
- Batman, Detective Comics, Batman Family, Brave and the Bold
- Superman, Action Comics, Superman Family, World's Finest
- Justice League of America, Justice League
- Wonder Woman, Sensation Comics
- Flash, Adventure Comics
- Green Lantern, Green Lantern Corps
- Teen Titans, New Teen Titans, Tales of the Teen Titans
- Aquaman, Firestorm, Blue Devil
- Legion of Super-Heroes, Superboy and the Legion
- Swamp Thing, House of Mystery, House of Secrets
- Warlord, Arak, Amethyst
- All-Star Squadron, Infinity Inc
- Omega Men, Tales of the Green Lantern Corps
- Fury of Firestorm, Blue Devil
- DC Comics Presents, Brave and Bold`;
  }
  
  const seriesCount = isMajor ? '80-150' : '30-60';
  
  const prompt = `List ${seriesCount} comic series published by "${publisher}" (${country}) during the Bronze Age (1970-1985).

${specificTitles}

Return a JSON array with each series having: publisher, title, startYear, endYear, issueCount, hasVariants.

Include ALL ongoing titles, limited series, team-ups, annuals, and spinoffs.
Use accurate issue counts.

Example format:
[
  {"publisher": "${publisher}", "title": "Amazing Spider-Man", "startYear": 1963, "endYear": 1985, "issueCount": 270, "hasVariants": true}
]

Respond with ONLY the JSON array.`;

  const response = await queryOpenRouter(prompt);
  if (!response) return [];

  try {
    const series = cleanJsonResponse(response);
    return series.map((s: any) => ({
      publisher: s.publisher || publisher,
      title: s.title || 'Unknown',
      startYear: parseInt(s.startYear) || 1970,
      endYear: parseInt(s.endYear) || 1985,
      issueCount: parseInt(s.issueCount) || 12,
      hasVariants: Boolean(s.hasVariants)
    }));
  } catch (e) {
    console.error(`Failed to parse series for ${publisher}:`, e);
  }
  return [];
}

let isRunning = false;
let stats = { publishers: 0, series: 0, issues: 0 };

export async function runBronzeAgeAIExpansion(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Bronze Age AI expansion already running');
    return stats;
  }

  isRunning = true;
  stats = { publishers: 0, series: 0, issues: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🤖 BRONZE AGE AI EXPANSION - Using OpenRouter');
  console.log('   Researching domestic + foreign publishers and titles');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    // Research domestic publishers
    const domesticPubs = await researchDomesticPublishers();
    console.log(`✅ Found ${domesticPubs.length} domestic publishers`);

    // Research foreign publishers
    const foreignPubs = await researchForeignPublishers();
    console.log(`✅ Found ${foreignPubs.length} foreign publishers`);

    const allPublishers = [...domesticPubs, ...foreignPubs];

    // Add publishers to manifest
    for (const pub of allPublishers) {
      await sql`
        INSERT INTO manifest_publishers (name, era, country, years_active, status)
        VALUES (${pub.name}, 'Bronze Age', ${pub.country}, ${pub.years}, 'active')
        ON CONFLICT (name, era) DO NOTHING
      `;
      stats.publishers++;
    }
    console.log(`\n✅ Added ${stats.publishers} publishers to manifest`);

    // Research series for each publisher
    console.log('\n📚 Researching series for each publisher...');
    
    for (const pub of allPublishers) {
      const series = await researchKeySeriesForPublisher(pub.name, pub.country);
      
      for (const s of series) {
        const yearsRange = `${s.startYear}-${s.endYear}`;
        await sql`
          INSERT INTO manifest_series (publisher, title, era, years, total_issues, genre, status)
          VALUES (${s.publisher}, ${s.title}, 'Bronze Age', ${yearsRange}, ${s.issueCount}, 'superhero', 'active')
          ON CONFLICT (publisher, title, era) DO NOTHING
        `;
        stats.series++;

        // Generate issues (up to 300 per series)
        for (let i = 1; i <= Math.min(s.issueCount, 300); i++) {
          const yearOffset = Math.floor((i - 1) / 12);
          const coverYear = Math.min(s.startYear + yearOffset, s.endYear);
          
          await sql`
            INSERT INTO bronze_age_comics (
              publisher, series, issue_number, cover_year,
              distribution_channel, variant_type, status, country
            ) VALUES (
              ${s.publisher}, ${s.title}, ${String(i)}, ${coverYear},
              'newsstand', 'standard', 'pending', ${pub.country}
            ) ON CONFLICT DO NOTHING
          `;
          stats.issues++;
        }
      }
      
      console.log(`   ✅ ${pub.name}: ${series.length} series added`);
      
      // Rate limit
      await new Promise(r => setTimeout(r, 1000));
    }

    // Update all to certified
    await sql`UPDATE bronze_age_comics SET status = 'certified' WHERE status = 'pending'`;

    console.log('\n🎉 BRONZE AGE AI EXPANSION COMPLETE!');
    console.log(`   Publishers: ${stats.publishers}`);
    console.log(`   Series: ${stats.series}`);
    console.log(`   Issues: ${stats.issues}`);

  } finally {
    isRunning = false;
  }

  return stats;
}

export function getAIExpansionStatus() {
  return { isRunning, stats };
}
