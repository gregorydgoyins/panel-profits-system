/**
 * SILVER AGE Publisher Discovery - SUPERHERO ONLY
 * Uses OpenRouter AI to find ALL Silver Age superhero publishers (1956-1970)
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY,
});

// TIER 1: Major US Superhero Publishers (MUST be discovered first)
const TIER1_US_SUPERHERO_PUBLISHERS = [
  { name: 'Marvel Comics', country: 'USA', years: '1961-1970', type: 'original', superheroFocus: true },
  { name: 'DC Comics', country: 'USA', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Charlton Comics', country: 'USA', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Tower Comics', country: 'USA', years: '1965-1969', type: 'original', superheroFocus: true },
  { name: 'Gold Key Comics', country: 'USA', years: '1962-1970', type: 'original', superheroFocus: true },
  { name: 'Dell Comics', country: 'USA', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Harvey Comics', country: 'USA', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'ACG (American Comics Group)', country: 'USA', years: '1956-1967', type: 'original', superheroFocus: true },
  { name: 'Archie Comics', country: 'USA', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'MLJ Comics', country: 'USA', years: '1956-1965', type: 'original', superheroFocus: true },
];

// TIER 2: Secondary US Superhero Publishers  
const TIER2_US_SUPERHERO_PUBLISHERS = [
  { name: 'Atlas Comics', country: 'USA', years: '1956-1957', type: 'original', superheroFocus: true },
  { name: 'Quality Comics', country: 'USA', years: '1956-1956', type: 'original', superheroFocus: true },
  { name: 'Fawcett Comics', country: 'USA', years: '1956-1956', type: 'original', superheroFocus: true },
  { name: 'King Comics', country: 'USA', years: '1966-1970', type: 'original', superheroFocus: true },
  { name: 'Warren Publishing', country: 'USA', years: '1964-1970', type: 'original', superheroFocus: true },
  { name: 'Lightning Comics', country: 'USA', years: '1965-1969', type: 'original', superheroFocus: true },
  { name: 'Super Comics', country: 'USA', years: '1963-1967', type: 'original', superheroFocus: true },
  { name: 'I.W. Publishing', country: 'USA', years: '1958-1964', type: 'original', superheroFocus: true },
  { name: 'Ajax-Farrell', country: 'USA', years: '1956-1958', type: 'original', superheroFocus: true },
  { name: 'Sterling Comics', country: 'USA', years: '1956-1957', type: 'original', superheroFocus: true },
  { name: 'Magazine Enterprises', country: 'USA', years: '1956-1958', type: 'original', superheroFocus: true },
  { name: 'American Comics Group', country: 'USA', years: '1956-1967', type: 'original', superheroFocus: true },
  { name: 'Mighty Comics', country: 'USA', years: '1966-1967', type: 'original', superheroFocus: true },
  { name: 'Radio Comics', country: 'USA', years: '1956-1960', type: 'original', superheroFocus: true },
];

// TIER 3: International Superhero Publishers (original content, not reprints)
const TIER3_INTERNATIONAL_ORIGINAL = [
  { name: 'IPC Magazines', country: 'UK', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'DC Thomson', country: 'UK', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Fleetway Publications', country: 'UK', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Odhams Press', country: 'UK', years: '1963-1969', type: 'original', superheroFocus: true },
  { name: 'L. Miller & Son', country: 'UK', years: '1956-1963', type: 'original', superheroFocus: true },
  { name: 'City Magazines', country: 'UK', years: '1966-1970', type: 'original', superheroFocus: true },
  { name: 'Editorial Novaro', country: 'Mexico', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'EBAL', country: 'Brazil', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'RGE', country: 'Brazil', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Editorial Columba', country: 'Argentina', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Editions Lug', country: 'France', years: '1957-1970', type: 'original', superheroFocus: true },
  { name: 'Artima', country: 'France', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'K.G. Murray', country: 'Australia', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Horwitz Publications', country: 'Australia', years: '1956-1970', type: 'original', superheroFocus: true },
  { name: 'Page Publications', country: 'Australia', years: '1956-1970', type: 'original', superheroFocus: true },
];

// TIER 4: Foreign Reprint Publishers (reprints of US content - separate tracking)
const TIER4_REPRINT_PUBLISHERS = [
  { name: 'BSV Williams', country: 'Germany', years: '1966-1970', type: 'reprint', reprintsFrom: 'DC Comics', superheroFocus: true },
  { name: 'Williams Verlag', country: 'Germany', years: '1960-1970', type: 'reprint', reprintsFrom: 'Marvel Comics', superheroFocus: true },
  { name: 'Edizioni Corno', country: 'Italy', years: '1965-1970', type: 'reprint', reprintsFrom: 'Marvel Comics', superheroFocus: true },
  { name: 'Abril', country: 'Brazil', years: '1968-1970', type: 'reprint', reprintsFrom: 'Marvel Comics', superheroFocus: true },
  { name: 'La Prensa', country: 'Mexico', years: '1956-1970', type: 'reprint', reprintsFrom: 'DC Comics', superheroFocus: true },
  { name: 'Editorial Bruguera', country: 'Spain', years: '1965-1970', type: 'reprint', reprintsFrom: 'DC Comics', superheroFocus: true },
  { name: 'Vertice', country: 'Spain', years: '1966-1970', type: 'reprint', reprintsFrom: 'Marvel Comics', superheroFocus: true },
];

export async function discoverSilverAgePublishers(): Promise<{ seeded: number, discovered: number, total: number }> {
  console.log('📚 SILVER AGE SUPERHERO Publisher Discovery: Starting...');
  console.log('   🦸 SUPERHERO CONTENT ONLY - filtering all non-superhero publishers');
  
  let seeded = 0;
  
  // Seed all tiers in priority order
  const allPublishers = [
    ...TIER1_US_SUPERHERO_PUBLISHERS,
    ...TIER2_US_SUPERHERO_PUBLISHERS,
    ...TIER3_INTERNATIONAL_ORIGINAL,
    ...TIER4_REPRINT_PUBLISHERS,
  ];
  
  for (const pub of allPublishers) {
    try {
      const id = `SA-PUB-${pub.name.replace(/[^a-zA-Z0-9]/g, '-').substring(0, 50)}`;
      await sql`
        INSERT INTO manifest_publishers (id, name, era, country, years_active, status)
        VALUES (${id}, ${pub.name}, 'Silver Age', ${pub.country}, ${pub.years}, 'pending')
        ON CONFLICT (id) DO UPDATE SET 
          era = 'Silver Age',
          country = ${pub.country},
          years_active = ${pub.years}
      `;
      seeded++;
    } catch (err) {
      console.log(`   ⚠️ Could not seed ${pub.name}:`, err);
    }
  }
  console.log(`   ✅ Seeded ${seeded} known Silver Age superhero publishers`);
  
  if (!openai.apiKey) {
    console.log('   ⚠️ No OpenRouter API key - skipping AI discovery');
    return { seeded, discovered: 0, total: seeded };
  }
  
  let discovered = 0;
  
  try {
    const prompts = [
      `List ALL US comic book publishers that published SUPERHERO comics during the Silver Age (1956-1970).

SUPERHERO DEFINITION: Comics featuring characters with superpowers, costumes, secret identities, or vigilante crime-fighters.

INCLUDE:
- Major superhero publishers (Marvel, DC, Charlton, Tower)
- Minor publishers with superhero titles
- ANY publisher that published at least 1 superhero comic 1956-1970

EXCLUDE - DO NOT LIST:
- Romance-only publishers
- War/western-only publishers  
- Humor/funny animal only publishers (unless they had superhero titles)
- Horror-only publishers (unless superhero elements)
- Educational/religious publishers without superheroes

Return JSON array: [{"name": "Publisher Name", "years": "1960-1968", "notableHeroes": ["Hero1", "Hero2"]}]`,

      `List ALL international comic publishers that created ORIGINAL superhero content during 1956-1970.

IMPORTANT: Only list publishers that CREATED ORIGINAL superhero characters, not those that just reprinted US comics.

Include:
- UK publishers with original superheroes (Marvelman, Steel Claw, etc)
- Mexican publishers with original superheroes (El Santo, Kalimán, etc)
- Brazilian publishers with original superheroes
- French publishers with original superheroes
- Japanese publishers with tokusatsu/superhero manga
- Any international publisher with original superhero content

DO NOT include: Pure reprint houses (BSV Williams, Edizioni Corno reprinting Marvel/DC)

Return JSON: [{"name": "Publisher", "country": "UK", "years": "1956-1970", "originalHeroes": ["Marvelman"]}]`,

      `List any OBSCURE or small US publishers from 1956-1970 that published superhero comics I might have missed:

- Small press superhero publishers
- One-shot superhero comics
- Superhero content in anthology titles
- Late Golden Age publishers transitioning to Silver Age
- Any company with superhero content during this era

ONLY SUPERHERO content - no horror, romance, western, war unless they featured superheroes.

Return JSON: [{"name": "Publisher", "years": "1958-1963", "superheroTitles": ["Title1"]}]`
    ];
    
    for (const prompt of prompts) {
      try {
        const response = await openai.chat.completions.create({
          model: 'anthropic/claude-sonnet-4',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 4096,
          temperature: 0.2,
        });
        
        const content = response.choices[0]?.message?.content || '';
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        
        if (jsonMatch) {
          const publishers = JSON.parse(jsonMatch[0]);
          
          for (const pub of publishers) {
            if (!pub.name) continue;
            try {
              const id = `SA-PUB-${pub.name.replace(/[^a-zA-Z0-9]/g, '-').substring(0, 50)}`;
              await sql`
                INSERT INTO manifest_publishers (id, name, era, country, years_active, status)
                VALUES (
                  ${id},
                  ${pub.name}, 
                  'Silver Age',
                  ${pub.country || 'USA'},
                  ${pub.years || '1956-1970'},
                  'discovered'
                )
                ON CONFLICT (id) DO NOTHING
              `;
              discovered++;
            } catch (err) {
              // Skip duplicates
            }
          }
        }
        
        await new Promise(r => setTimeout(r, 1500));
      } catch (err) {
        console.error('   ⚠️ AI prompt error:', err);
      }
    }
    
    console.log(`   ✅ AI discovered ${discovered} additional Silver Age superhero publishers`);
    
  } catch (err) {
    console.error('   ❌ AI discovery error:', err);
  }
  
  const [countResult] = await sql`
    SELECT COUNT(*) as count FROM manifest_publishers WHERE era = 'Silver Age'
  `;
  const total = parseInt(countResult.count) || 0;
  
  console.log(`📚 SILVER AGE SUPERHERO PUBLISHERS: ${total} total discovered`);
  
  return { seeded, discovered, total };
}

export async function getSilverAgePublisherCount(): Promise<number> {
  const [result] = await sql`
    SELECT COUNT(*) as count FROM manifest_publishers WHERE era = 'Silver Age'
  `;
  return parseInt(result.count) || 0;
}

export async function getSilverAgePublishers(): Promise<any[]> {
  const results = await sql`
    SELECT * FROM manifest_publishers WHERE era = 'Silver Age' ORDER BY name
  `;
  return results;
}

export async function getTier1USPublishers(): Promise<string[]> {
  return TIER1_US_SUPERHERO_PUBLISHERS.map(p => p.name);
}
