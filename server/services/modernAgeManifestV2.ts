/**
 * MODERN AGE MANIFEST V2 (1996-present)
 * THE BIGGEST ERA - Comprehensive worldwide expansion
 * ALL publishers, ALL series, ALL variants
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
  tier: 'major' | 'mid' | 'indie';
}

interface SeriesInfo {
  name: string;
  startYear: number;
  endYear: number;
  totalIssues: number;
  publisher: string;
  country: string;
}

// COMPREHENSIVE MODERN AGE PUBLISHERS - THE BIGGEST LIST
const MODERN_AGE_PUBLISHERS: Publisher[] = [
  // USA MAJOR - The Big Players
  { name: 'Marvel Comics', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'DC Comics', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'Image Comics', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'Dark Horse Comics', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'IDW Publishing', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'BOOM! Studios', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'Dynamite Entertainment', country: 'USA', region: 'North America', tier: 'major' },
  { name: 'Valiant Entertainment', country: 'USA', region: 'North America', tier: 'major' },
  
  // USA MID-TIER
  { name: 'Oni Press', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Aftershock Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Vault Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Scout Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Titan Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'AWA Studios', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Zenescope Entertainment', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Action Lab Entertainment', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Aspen MLT', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Avatar Press', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Black Mask Studios', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Albatross Funnybooks', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Ahoy Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Red 5 Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Ablaze Publishing', country: 'USA', region: 'North America', tier: 'mid' },
  
  // USA INDIE/SMALL
  { name: 'Antarctic Press', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'American Mythology', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Source Point Press', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Mad Cave Studios', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Keenspot Entertainment', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Boundless Comics', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Coffin Comics', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'TKO Studios', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Heavy Metal', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Fantagraphics', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Drawn & Quarterly', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'First Second', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Top Cow Productions', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Archie Comics', country: 'USA', region: 'North America', tier: 'indie' },
  
  // LEGACY/DEFUNCT but prolific in Modern Age
  { name: 'CrossGen', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Acclaim Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'WildStorm', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Chaos! Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Harris Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Crusade Comics', country: 'USA', region: 'North America', tier: 'indie' },
  { name: 'Devil\'s Due Publishing', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Dreamwave Productions', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Malibu Comics', country: 'USA', region: 'North America', tier: 'mid' },
  { name: 'Topps Comics', country: 'USA', region: 'North America', tier: 'mid' },
  
  // UK PUBLISHERS
  { name: '2000 AD', country: 'UK', region: 'Europe', tier: 'major' },
  { name: 'Rebellion', country: 'UK', region: 'Europe', tier: 'major' },
  { name: 'Titan Books UK', country: 'UK', region: 'Europe', tier: 'mid' },
  { name: 'Markosia', country: 'UK', region: 'Europe', tier: 'indie' },
  { name: 'Humanoids UK', country: 'UK', region: 'Europe', tier: 'indie' },
  
  // EUROPE
  { name: 'Panini Comics', country: 'Italy', region: 'Europe', tier: 'major' },
  { name: 'Panini UK', country: 'UK', region: 'Europe', tier: 'major' },
  { name: 'Panini Germany', country: 'Germany', region: 'Europe', tier: 'major' },
  { name: 'Panini France', country: 'France', region: 'Europe', tier: 'major' },
  { name: 'Panini Spain', country: 'Spain', region: 'Europe', tier: 'major' },
  { name: 'Delcourt', country: 'France', region: 'Europe', tier: 'mid' },
  { name: 'Glenat', country: 'France', region: 'Europe', tier: 'mid' },
  { name: 'Dargaud', country: 'France', region: 'Europe', tier: 'mid' },
  { name: 'Dupuis', country: 'Belgium', region: 'Europe', tier: 'mid' },
  { name: 'Cinebook', country: 'UK', region: 'Europe', tier: 'mid' },
  { name: 'ECC Ediciones', country: 'Spain', region: 'Europe', tier: 'mid' },
  { name: 'Norma Editorial', country: 'Spain', region: 'Europe', tier: 'mid' },
  { name: 'Planeta Comic', country: 'Spain', region: 'Europe', tier: 'mid' },
  { name: 'Splitter Verlag', country: 'Germany', region: 'Europe', tier: 'mid' },
  { name: 'Cross Cult', country: 'Germany', region: 'Europe', tier: 'mid' },
  
  // LATIN AMERICA
  { name: 'Editorial Vid', country: 'Mexico', region: 'Latin America', tier: 'mid' },
  { name: 'Kamite', country: 'Mexico', region: 'Latin America', tier: 'mid' },
  { name: 'Panini Mexico', country: 'Mexico', region: 'Latin America', tier: 'major' },
  { name: 'Panini Brasil', country: 'Brazil', region: 'Latin America', tier: 'major' },
  { name: 'Ovni Press', country: 'Argentina', region: 'Latin America', tier: 'mid' },
  
  // ASIA
  { name: 'Viz Media', country: 'Japan', region: 'Asia', tier: 'major' },
  { name: 'Kodansha USA', country: 'Japan', region: 'Asia', tier: 'major' },
  { name: 'Yen Press', country: 'Japan', region: 'Asia', tier: 'major' },
  { name: 'Seven Seas Entertainment', country: 'Japan', region: 'Asia', tier: 'mid' },
  { name: 'Vertical Comics', country: 'Japan', region: 'Asia', tier: 'mid' },
  { name: 'Raj Comics', country: 'India', region: 'Asia', tier: 'mid' },
  { name: 'Graphic India', country: 'India', region: 'Asia', tier: 'mid' },
  { name: 'Campfire Graphic Novels', country: 'India', region: 'Asia', tier: 'indie' },
  { name: 'Daewon CI', country: 'South Korea', region: 'Asia', tier: 'mid' },
  
  // CANADA
  { name: 'Drawn & Quarterly', country: 'Canada', region: 'North America', tier: 'mid' },
  { name: 'Chapterhouse Comics', country: 'Canada', region: 'North America', tier: 'indie' },
  
  // AUSTRALIA
  { name: 'Gestalt Comics', country: 'Australia', region: 'Oceania', tier: 'indie' },
  { name: 'Black House Comics', country: 'Australia', region: 'Oceania', tier: 'indie' },
];

let isRunning = false;
let stats = { publishers: 0, series: 0, issues: 0 };

async function researchSeriesWithAI(publisher: Publisher): Promise<SeriesInfo[]> {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
  if (!apiKey) {
    console.log(`   ⚠️ No OpenRouter API key - skipping AI discovery for ${publisher.name}`);
    return [];
  }

  const prompt = `List ALL superhero comic series published by "${publisher.name}" (${publisher.country}) during the Modern Age (1996-present).

Include:
- Main superhero titles
- Team books
- Limited series (mini-series)
- One-shots
- Crossover events
- Reboots and relaunches
- Ultimate/All-New/New 52 versions
- Annual specials

For each series provide:
- Series name
- Start year (1996-2024)
- End year (or 2024 if ongoing)
- Total issues

Return as JSON array: [{"name": "...", "startYear": 1996, "endYear": 2024, "totalIssues": 100}]
Maximum 50 series. Focus on superhero content only.`;

  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 4000,
    });

    const content = response.choices?.[0]?.message?.content || '';
    
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed.map((s: any) => ({
        name: s.name,
        startYear: s.startYear || 1996,
        endYear: s.endYear || 2024,
        totalIssues: s.totalIssues || 12,
        publisher: publisher.name,
        country: publisher.country,
      }));
    }
  } catch (error) {
    console.error(`   ⚠️ AI research failed for ${publisher.name}:`, error);
  }

  return [];
}

export async function runModernAgeManifestV2(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Modern Age Manifest V2 already running');
    return stats;
  }

  isRunning = true;
  stats = { publishers: 0, series: 0, issues: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🔵 MODERN AGE MANIFEST V2 STARTED (1996-present)');
  console.log(`   Publishers: ${MODERN_AGE_PUBLISHERS.length}`);
  console.log('   THE BIGGEST ERA - Target 500K+ comics');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    for (const publisher of MODERN_AGE_PUBLISHERS) {
      console.log(`\n📚 Researching: ${publisher.name} (${publisher.country})...`);
      
      const series = await researchSeriesWithAI(publisher);
      
      for (const s of series) {
        try {
          await sql`
            INSERT INTO manifest_series (
              publisher, title, first_issue, last_issue, total_issues,
              start_year, end_year, era, country, status, created_at
            ) VALUES (
              ${s.publisher}, ${s.name}, '1', ${String(s.totalIssues)}, ${s.totalIssues},
              ${s.startYear}, ${s.endYear}, 'Modern Age', ${s.country}, 'pending', NOW()
            )
            ON CONFLICT DO NOTHING
          `;
          stats.series++;
          stats.issues += s.totalIssues;
        } catch (err) {
          // Skip duplicates
        }
      }

      stats.publishers++;
      console.log(`   ✅ ${publisher.name}: ${series.length} series added`);
      
      // Rate limiting
      await new Promise(r => setTimeout(r, 500));
    }

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('✅ MODERN AGE MANIFEST V2 COMPLETE');
    console.log(`   Publishers processed: ${stats.publishers}`);
    console.log(`   Series added: ${stats.series}`);
    console.log(`   Estimated issues: ${stats.issues.toLocaleString()}`);
    console.log('═══════════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Modern Age Manifest V2 error:', error);
  }

  isRunning = false;
  return stats;
}

export function getModernAgeManifestStats() {
  return { isRunning, stats };
}

export function stopModernAgeManifest() {
  isRunning = false;
  console.log('⏹️ Modern Age Manifest V2 stopped');
}
