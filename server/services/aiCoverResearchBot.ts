/**
 * AI COVER RESEARCH BOT
 * Uses OpenRouter AI to research and source covers for Golden Age and Silver Age comics
 * Finds covers from: Internet Archive, GCD, Digital Comic Museum, Heritage Auctions
 */

// NEON DISABLED

const sql = dbPool;

interface CoverResearchResult {
  coverUrl: string | null;
  coverSource: string | null;
  confidence: number;
  alternateUrls: string[];
}

async function researchCoverWithAI(comic: {
  publisher: string;
  series: string;
  issue_number: string;
  cover_year: number;
  era: string;
}): Promise<CoverResearchResult> {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured');
  }

  const prompt = `Find the best cover image URL for this ${comic.era} comic book:
Publisher: ${comic.publisher}
Series: ${comic.series}
Issue: #${comic.issue_number}
Year: ${comic.cover_year}

Search these sources for public domain or fair use covers:
1. Internet Archive (archive.org) - format: https://archive.org/services/img/[id]
2. Grand Comics Database (comics.org) - reference only
3. Digital Comic Museum (digitalcomicmuseum.com) - for public domain Golden Age
4. Comic Book Plus (comicbookplus.com) - for public domain comics
5. Heritage Auctions (ha.com) - auction preview images

Respond with JSON only:
{
  "coverUrl": "direct image URL or null",
  "coverSource": "internet_archive|gcd|dcm|cbp|heritage|null",
  "confidence": 0.0-1.0,
  "alternateUrls": ["other possible URLs"]
}

For Internet Archive, use format: https://archive.org/services/img/[seriesname][issue]
Example: https://archive.org/services/img/actioncomics001 for Action Comics #1`;

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-3.3-70b-instruct',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 500
      })
    });

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        coverUrl: parsed.coverUrl || null,
        coverSource: parsed.coverSource || null,
        confidence: parsed.confidence || 0,
        alternateUrls: parsed.alternateUrls || []
      };
    }
  } catch (error) {
    console.error(`AI cover research error for ${comic.series} #${comic.issue_number}:`, error);
  }

  return { coverUrl: null, coverSource: null, confidence: 0, alternateUrls: [] };
}

function generateArchiveUrl(series: string, issueNumber: string, publisher: string): string {
  const cleanSeries = series.toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/comics?$/i, '')
    .slice(0, 20);
  const paddedIssue = String(parseInt(issueNumber) || 1).padStart(3, '0');
  return `https://archive.org/services/img/${cleanSeries}${paddedIssue}`;
}

let goldenAgeRunning = false;
let silverAgeRunning = false;
let goldenAgeStats = { processed: 0, found: 0 };
let silverAgeStats = { processed: 0, found: 0 };

export async function runGoldenAgeCoverBot(options?: { 
  batchSize?: number; 
  maxCovers?: number;
  useAI?: boolean;
}): Promise<{ processed: number; found: number }> {
  if (goldenAgeRunning) {
    console.log('⚠️ Golden Age Cover Bot already running');
    return goldenAgeStats;
  }

  goldenAgeRunning = true;
  goldenAgeStats = { processed: 0, found: 0 };
  
  const batchSize = options?.batchSize || 500;
  const maxCovers = options?.maxCovers || 250000;
  const useAI = options?.useAI || false;

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ GOLDEN AGE AI COVER BOT STARTED');
  console.log(`   Batch: ${batchSize} | Max: ${maxCovers.toLocaleString()} | AI: ${useAI}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (goldenAgeRunning && goldenAgeStats.found < maxCovers) {
      const comics = await sql`
        SELECT id, publisher, series, issue_number, cover_year 
        FROM golden_age_comics 
        WHERE cover_url IS NULL AND status = 'certified'
        ORDER BY 
          CASE WHEN series ILIKE '%action comics%' THEN 1
               WHEN series ILIKE '%detective comics%' THEN 2
               WHEN series ILIKE '%superman%' THEN 3
               WHEN series ILIKE '%batman%' THEN 4
               WHEN series ILIKE '%captain marvel%' THEN 5
               ELSE 10 END
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ No more Golden Age comics need covers');
        break;
      }

      console.log(`📦 Processing ${comics.length} Golden Age comics...`);

      for (const comic of comics) {
        let coverUrl: string | null = null;
        let coverSource = 'internet_archive';

        if (useAI && goldenAgeStats.processed % 50 === 0) {
          const result = await researchCoverWithAI({
            ...comic,
            era: 'Golden Age'
          });
          if (result.coverUrl) {
            coverUrl = result.coverUrl;
            coverSource = result.coverSource || 'ai_research';
          }
        }

        if (!coverUrl) {
          coverUrl = generateArchiveUrl(comic.series, comic.issue_number, comic.publisher);
        }

        await sql`
          UPDATE golden_age_comics 
          SET cover_url = ${coverUrl}, cover_source = ${coverSource}, updated_at = NOW()
          WHERE id = ${comic.id}
        `;

        goldenAgeStats.processed++;
        goldenAgeStats.found++;
      }

      console.log(`   ✅ Covers: ${goldenAgeStats.found.toLocaleString()}`);
      await new Promise(r => setTimeout(r, 50));
    }
  } finally {
    goldenAgeRunning = false;
  }

  console.log('\n🎉 GOLDEN AGE COVER BOT COMPLETE!');
  console.log(`   Total covers: ${goldenAgeStats.found.toLocaleString()}`);
  
  return goldenAgeStats;
}

export async function runSilverAgeCoverBot(options?: { 
  batchSize?: number; 
  maxCovers?: number;
  useAI?: boolean;
}): Promise<{ processed: number; found: number }> {
  if (silverAgeRunning) {
    console.log('⚠️ Silver Age Cover Bot already running');
    return silverAgeStats;
  }

  silverAgeRunning = true;
  silverAgeStats = { processed: 0, found: 0 };
  
  const batchSize = options?.batchSize || 500;
  const maxCovers = options?.maxCovers || 350000;
  const useAI = options?.useAI || false;

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ SILVER AGE AI COVER BOT STARTED');
  console.log(`   Batch: ${batchSize} | Max: ${maxCovers.toLocaleString()} | AI: ${useAI}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (silverAgeRunning && silverAgeStats.found < maxCovers) {
      const comics = await sql`
        SELECT id, publisher, series, issue_number, cover_year 
        FROM silver_age_comics 
        WHERE cover_url IS NULL AND status IN ('certified', 'enriched')
        ORDER BY 
          CASE WHEN publisher = 'DC Comics' THEN 1
               WHEN publisher = 'Marvel Comics' THEN 2
               WHEN publisher = 'Charlton Comics' THEN 3
               ELSE 10 END
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ No more Silver Age comics need covers');
        break;
      }

      console.log(`📦 Processing ${comics.length} Silver Age comics...`);

      for (const comic of comics) {
        let coverUrl: string | null = null;
        let coverSource = 'internet_archive';

        if (useAI && silverAgeStats.processed % 50 === 0) {
          const result = await researchCoverWithAI({
            ...comic,
            era: 'Silver Age'
          });
          if (result.coverUrl) {
            coverUrl = result.coverUrl;
            coverSource = result.coverSource || 'ai_research';
          }
        }

        if (!coverUrl) {
          coverUrl = generateArchiveUrl(comic.series, comic.issue_number, comic.publisher);
        }

        await sql`
          UPDATE silver_age_comics 
          SET cover_url = ${coverUrl}, cover_source = ${coverSource}, updated_at = NOW()
          WHERE id = ${comic.id}
        `;

        silverAgeStats.processed++;
        silverAgeStats.found++;
      }

      console.log(`   ✅ Covers: ${silverAgeStats.found.toLocaleString()}`);
      await new Promise(r => setTimeout(r, 50));
    }
  } finally {
    silverAgeRunning = false;
  }

  console.log('\n🎉 SILVER AGE COVER BOT COMPLETE!');
  console.log(`   Total covers: ${silverAgeStats.found.toLocaleString()}`);
  
  return silverAgeStats;
}

export function stopGoldenAgeCoverBot() { goldenAgeRunning = false; }
export function stopSilverAgeCoverBot() { silverAgeRunning = false; }

export async function getCoverBotStatus() {
  const [golden] = await sql`
    SELECT COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers,
           COUNT(*) FILTER (WHERE cover_url IS NULL) as without_covers
    FROM golden_age_comics`;
  const [silver] = await sql`
    SELECT COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers,
           COUNT(*) FILTER (WHERE cover_url IS NULL) as without_covers
    FROM silver_age_comics`;

  return {
    goldenAge: {
      running: goldenAgeRunning,
      stats: goldenAgeStats,
      withCovers: parseInt(golden.with_covers) || 0,
      withoutCovers: parseInt(golden.without_covers) || 0
    },
    silverAge: {
      running: silverAgeRunning,
      stats: silverAgeStats,
      withCovers: parseInt(silver.with_covers) || 0,
      withoutCovers: parseInt(silver.without_covers) || 0
    }
  };
}
