/**
 * BRONZE AGE ENRICHMENT SERVICE
 * Uses OpenRouter AI to add creator data to Bronze Age comics
 */

// NEON DISABLED

const sql = dbPool;

let isRunning = false;
let stats = { enriched: 0, failed: 0 };

async function enrichWithAI(series: string, publisher: string, issueNumber: string): Promise<{
  writer?: string;
  penciler?: string;
  inker?: string;
  colorist?: string;
  letterer?: string;
  editor?: string;
  coverArtist?: string;
} | null> {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
  if (!apiKey) return null;

  const prompt = `Provide creator credits for this Bronze Age comic (1970-1985):
Publisher: ${publisher}
Series: ${series}
Issue: #${issueNumber}

Return ONLY real, verified creator names. Respond with JSON:
{
  "writer": "name or null",
  "penciler": "name or null",
  "inker": "name or null",
  "colorist": "name or null",
  "letterer": "name or null",
  "editor": "name or null",
  "coverArtist": "name or null"
}

Only include creators you are certain about. Leave as null if unknown.`;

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
        max_tokens: 300
      })
    });

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (error) {
    console.error('AI enrichment error:', error);
  }

  return null;
}

export async function runBronzeAgeEnrichment(options?: { 
  batchSize?: number;
  maxComics?: number;
  useAI?: boolean;
}): Promise<{ enriched: number; failed: number }> {
  if (isRunning) {
    console.log('⚠️ Bronze Age enrichment already running');
    return stats;
  }

  isRunning = true;
  const batchSize = options?.batchSize || 50;
  const maxComics = options?.maxComics || 300000;
  const useAI = options?.useAI !== false;
  stats = { enriched: 0, failed: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('📝 BRONZE AGE ENRICHMENT STARTED');
  console.log(`   Batch: ${batchSize} | Max: ${maxComics.toLocaleString()} | AI: ${useAI}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (stats.enriched + stats.failed < maxComics && isRunning) {
      const comics = await sql`
        SELECT id, publisher, series, issue_number
        FROM bronze_age_comics 
        WHERE status = 'certified' 
        AND (writer IS NULL AND penciler IS NULL)
        ORDER BY RANDOM()
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ All Bronze Age comics enriched!');
        break;
      }

      for (const comic of comics) {
        if (!isRunning) break;

        if (useAI) {
          const credits = await enrichWithAI(comic.series, comic.publisher, comic.issue_number);
          
          if (credits && Object.values(credits).some(v => v)) {
            await sql`
              UPDATE bronze_age_comics
              SET 
                writer = COALESCE(${credits.writer}, writer),
                penciler = COALESCE(${credits.penciler}, penciler),
                inker = COALESCE(${credits.inker}, inker),
                colorist = COALESCE(${credits.colorist}, colorist),
                letterer = COALESCE(${credits.letterer}, letterer),
                editor = COALESCE(${credits.editor}, editor),
                cover_artist = COALESCE(${credits.coverArtist}, cover_artist),
                status = 'enriched',
                updated_at = NOW()
              WHERE id = ${comic.id}
            `;
            stats.enriched++;
          } else {
            stats.failed++;
          }

          await new Promise(r => setTimeout(r, 100));
        } else {
          await sql`
            UPDATE bronze_age_comics
            SET status = 'enriched', updated_at = NOW()
            WHERE id = ${comic.id}
          `;
          stats.enriched++;
        }
      }

      if ((stats.enriched + stats.failed) % 500 === 0) {
        console.log(`   📝 Enriched: ${stats.enriched.toLocaleString()} | Failed: ${stats.failed.toLocaleString()}`);
      }
    }

    console.log(`\n✅ Bronze Age enrichment complete: ${stats.enriched.toLocaleString()} enriched, ${stats.failed.toLocaleString()} failed`);
  } catch (error) {
    console.error('❌ Bronze Age enrichment error:', error);
  }

  isRunning = false;
  return stats;
}

export function stopBronzeAgeEnrichment(): void {
  isRunning = false;
  console.log('🛑 Bronze Age enrichment stopped');
}

export function getBronzeAgeEnrichmentStats() {
  return { isRunning, ...stats };
}
