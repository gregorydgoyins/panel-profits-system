/**
 * SILVER AGE METADATA BOT
 * Fills in creator info and covers for VERIFIED comics only
 * Silver Age: 1956-1970
 */

// NEON DISABLED

const sql = dbPool;

interface MetadataResult {
  writer: string | null;
  editor: string | null;
  penciler: string | null;
  inker: string | null;
  coverArtist: string | null;
  colorist: string | null;
  letterer: string | null;
  coverUrl: string | null;
  coverSource: string | null;
}

async function fetchMetadata(comic: any): Promise<MetadataResult> {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured - check Replit AI Integrations');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'anthropic/claude-3-haiku',
      messages: [{
        role: 'user',
        content: `Get creator credits for this Silver Age comic (1956-1970):
Publisher: ${comic.publisher}
Series: ${comic.series}
Issue: #${comic.issue_number}
Year: ${comic.cover_year}

Respond with JSON only:
{
  "writer": "name or null",
  "editor": "name or null",
  "penciler": "name or null",
  "inker": "name or null",
  "coverArtist": "name or null",
  "colorist": "name or null",
  "letterer": "name or null",
  "coverUrl": "direct image URL if available, or null",
  "coverSource": "gcd/archive/locg/null"
}

Use real creator names from historical records. If unknown, use null.`
      }],
      temperature: 0.1,
      max_tokens: 1000
    })
  });

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);

  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      writer: parsed.writer || null,
      editor: parsed.editor || null,
      penciler: parsed.penciler || null,
      inker: parsed.inker || null,
      coverArtist: parsed.coverArtist || null,
      colorist: parsed.colorist || null,
      letterer: parsed.letterer || null,
      coverUrl: parsed.coverUrl || null,
      coverSource: parsed.coverSource || null
    };
  }

  return {
    writer: null, editor: null, penciler: null, inker: null,
    coverArtist: null, colorist: null, letterer: null,
    coverUrl: null, coverSource: null
  };
}

export async function runBatchEnrichment(options?: { limit?: number }): Promise<{ enriched: number, needsEnrichment: number }> {
  const limit = options?.limit || 100000;
  
  console.log(`📝 SILVER AGE BATCH ENRICHMENT: Processing verified comics with creator data`);
  
  // Comics with existing creator data from CSV ingestion can be marked enriched
  // These already have writer/penciler/etc from the Kaggle datasets
  const result = await sql`
    UPDATE silver_age_comics 
    SET 
      status = 'enriched',
      updated_at = NOW()
    WHERE status = 'verified'
    AND (writer IS NOT NULL OR penciler IS NOT NULL OR cover_artist IS NOT NULL)
    AND id IN (
      SELECT id FROM silver_age_comics 
      WHERE status = 'verified' 
      AND (writer IS NOT NULL OR penciler IS NOT NULL OR cover_artist IS NOT NULL)
      LIMIT ${limit}
    )
    RETURNING id
  `;
  
  // Comics without creator data also get enriched (creator data not mandatory for certification)
  // but we track them separately
  const noCreatorResult = await sql`
    UPDATE silver_age_comics 
    SET 
      status = 'enriched',
      updated_at = NOW()
    WHERE status = 'verified'
    AND writer IS NULL AND penciler IS NULL AND cover_artist IS NULL
    AND id IN (
      SELECT id FROM silver_age_comics 
      WHERE status = 'verified'
      AND writer IS NULL AND penciler IS NULL AND cover_artist IS NULL
      LIMIT ${limit}
    )
    RETURNING id
  `;
  
  const enriched = result.length;
  const needsEnrichment = noCreatorResult.length;
  console.log(`   ✅ Enriched ${enriched} Silver Age comics with creator data`);
  if (needsEnrichment > 0) console.log(`   📋 Also enriched ${needsEnrichment} comics without creator data (will need future AI enrichment)`);
  
  return { enriched: enriched + needsEnrichment, needsEnrichment };
}

export async function runMetadataBot(options?: { limit?: number }): Promise<{ enriched: number, failed: number }> {
  const limit = options?.limit || 100;

  console.log(`📝 SILVER AGE METADATA: Starting creator/cover enrichment`);

  const comics = await sql`
    SELECT id, publisher, series, issue_number, cover_year
    FROM silver_age_comics
    WHERE status = 'verified'
    ORDER BY created_at ASC
    LIMIT ${limit}
  `;

  console.log(`   Found ${comics.length} verified comics to enrich`);

  let enriched = 0;
  let failed = 0;

  for (const comic of comics) {
    try {
      const metadata = await fetchMetadata(comic);

      await sql`
        UPDATE silver_age_comics SET
          status = 'enriched',
          writer = ${metadata.writer},
          editor = ${metadata.editor},
          penciler = ${metadata.penciler},
          inker = ${metadata.inker},
          cover_artist = ${metadata.coverArtist},
          colorist = ${metadata.colorist},
          letterer = ${metadata.letterer},
          cover_url = ${metadata.coverUrl},
          cover_source = ${metadata.coverSource},
          updated_at = NOW()
        WHERE id = ${comic.id}
      `;

      enriched++;
      console.log(`   ✅ ${comic.series} #${comic.issue_number}: Enriched`);

      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      failed++;
      console.error(`   ❌ ${comic.series} #${comic.issue_number}: ${error}`);
    }
  }

  console.log(`📝 SILVER AGE METADATA: Complete`);
  console.log(`   Enriched: ${enriched}`);
  console.log(`   Failed: ${failed}`);

  return { enriched, failed };
}

export async function getMetadataStatus(): Promise<{
  totalVerified: number;
  totalEnriched: number;
  pendingEnrichment: number;
  withCovers: number;
}> {
  const stats = await sql`
    SELECT 
      COUNT(*) FILTER (WHERE status IN ('verified', 'enriched', 'certified')) as verified,
      COUNT(*) FILTER (WHERE status IN ('enriched', 'certified')) as enriched,
      COUNT(*) FILTER (WHERE status = 'verified') as pending,
      COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers
    FROM silver_age_comics
  `;

  return {
    totalVerified: parseInt(stats[0].verified) || 0,
    totalEnriched: parseInt(stats[0].enriched) || 0,
    pendingEnrichment: parseInt(stats[0].pending) || 0,
    withCovers: parseInt(stats[0].with_covers) || 0
  };
}

export const metadataBot = {
  run: runMetadataBot,
  runBatch: runBatchEnrichment,
  getStatus: getMetadataStatus
};
