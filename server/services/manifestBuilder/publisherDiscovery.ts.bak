/**
 * Publisher Discovery - Uses OpenRouter AI to find ALL Golden Age publishers
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

// OpenRouter client via Replit integration
const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY,
});

// Known Golden Age publishers for seeding (these are verified)
const KNOWN_GOLDEN_AGE_PUBLISHERS = [
  { name: 'DC Comics', aliases: ['Detective Comics', 'National Comics', 'All-American Publications'] },
  { name: 'Timely Comics', aliases: ['Timely Publications', 'Marvel Comics'] },
  { name: 'Fawcett Comics', aliases: ['Fawcett Publications'] },
  { name: 'Quality Comics', aliases: ['Quality Group'] },
  { name: 'Fox Feature Syndicate', aliases: ['Fox Comics', 'Fox Publications'] },
  { name: 'MLJ Magazines', aliases: ['MLJ Comics', 'Archie Comics'] },
  { name: 'Fiction House', aliases: ['Fiction House Publications'] },
  { name: 'Harvey Comics', aliases: ['Harvey Publications'] },
  { name: 'Lev Gleason Publications', aliases: ['Lev Gleason', 'Comic House'] },
  { name: 'Prize Comics', aliases: ['Prize Publications', 'Crestwood Publications'] },
  { name: 'Nedor Comics', aliases: ['Better Publications', 'Standard Comics', 'Nedor Publishing'] },
  { name: 'Centaur Publications', aliases: ['Centaur Comics'] },
  { name: 'Dell Comics', aliases: ['Dell Publishing'] },
  { name: 'Street & Smith', aliases: ['Street and Smith'] },
  { name: 'Ace Comics', aliases: ['Ace Magazines', 'Ace Periodicals'] },
  { name: 'Hillman Periodicals', aliases: ['Hillman Comics'] },
  { name: 'Holyoke Publishing', aliases: ['Holyoke Comics'] },
  { name: 'Rural Home Publications', aliases: ['Rural Home'] },
  { name: 'Eastern Color Printing', aliases: ['Eastern Color'] },
  { name: 'Columbia Comics', aliases: ['Columbia Publications'] },
  { name: 'Novelty Press', aliases: ['Novelty Publications'] },
  { name: 'Parents Magazine Press', aliases: ['Parents Magazine Institute'] },
  { name: 'Gilberton Company', aliases: ['Classics Illustrated'] },
  { name: 'EC Comics', aliases: ['Entertaining Comics', 'Educational Comics'] },
  { name: 'Avon Comics', aliases: ['Avon Periodicals'] },
  { name: 'Chesler Comics', aliases: ['Harry "A" Chesler'] },
  { name: 'Pines Comics', aliases: ['Standard', 'Better Publications'] },
  { name: 'Toby Press', aliases: ['Toby Comics'] },
  { name: 'Ajax-Farrell', aliases: ['Ajax Comics', 'Farrell Comics'] },
  { name: 'Ziff-Davis', aliases: ['Ziff Davis Publishing'] },
];

export async function discoverPublishers(options?: { limit?: number }): Promise<number> {
  console.log('📚 AI Publisher Discovery: Starting...');
  
  // First, seed known publishers
  let seeded = 0;
  for (const pub of KNOWN_GOLDEN_AGE_PUBLISHERS) {
    try {
      await sql`
        INSERT INTO manifest_publishers (name, era, aliases, status)
        VALUES (${pub.name}, 'Golden Age', ${JSON.stringify(pub.aliases)}, 'pending')
        ON CONFLICT (name) DO UPDATE SET aliases = ${JSON.stringify(pub.aliases)}
      `;
      seeded++;
    } catch (err) {
      // Already exists with different key
    }
  }
  console.log(`   ✅ Seeded ${seeded} known Golden Age publishers`);
  
  // Now use AI to discover more
  if (!openai.apiKey) {
    console.log('   ⚠️ No OpenRouter API key - skipping AI discovery');
    return seeded;
  }
  
  try {
    const prompt = `List ALL comic book publishers that were active during the Golden Age of Comics (1938-1956). 
    
Include:
- Major US publishers (DC, Timely/Marvel, Fawcett, Quality, etc.)
- Minor US publishers (small press, regional publishers)
- UK publishers that published superhero comics
- Canadian publishers (Anglo-American, Bell Features, etc.)
- Any other international publishers with superhero content

For each publisher, provide:
1. Full name
2. Any alternate names/aliases
3. Years active (approximate)
4. Notable superhero series

Return as JSON array with format:
[{"name": "Publisher Name", "aliases": ["Alias 1"], "years": "1939-1956", "series": ["Series 1", "Series 2"]}]

Be comprehensive - include even small publishers that only published a few titles.`;

    const response = await openai.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 4096,
      temperature: 0.3,
    });
    
    const content = response.choices[0]?.message?.content || '';
    
    // Extract JSON from response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const publishers = JSON.parse(jsonMatch[0]);
      let discovered = 0;
      
      for (const pub of publishers) {
        try {
          await sql`
            INSERT INTO manifest_publishers (name, era, aliases, years_active, status)
            VALUES (
              ${pub.name}, 
              'Golden Age', 
              ${JSON.stringify(pub.aliases || [])},
              ${pub.years || null},
              'discovered'
            )
            ON CONFLICT (name) DO NOTHING
          `;
          discovered++;
        } catch (err) {
          // Skip errors
        }
      }
      
      console.log(`   ✅ AI discovered ${discovered} additional publishers`);
      return seeded + discovered;
    }
  } catch (err) {
    console.error('   ❌ AI discovery error:', err);
  }
  
  return seeded;
}

export async function getGoldenAgePublisherCount(): Promise<number> {
  const [result] = await sql`
    SELECT COUNT(*) as count FROM manifest_publishers WHERE era = 'Golden Age'
  `;
  return parseInt(result.count) || 0;
}
