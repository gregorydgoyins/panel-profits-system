/**
 * VERIFIED COVER BOT
 * Uses OpenRouter AI to research REAL covers - NO placeholders, NO fake data
 * Only saves covers that are verified to exist
 */

// NEON DISABLED

const sql = dbPool;

interface VerifiedCover {
  url: string;
  source: string;
  verified: boolean;
}

async function verifyUrlExists(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
    return response.ok && response.status === 200;
  } catch {
    return false;
  }
}

async function researchRealCover(comic: {
  publisher: string;
  series: string;
  issue_number: string;
  cover_year: number;
  era: string;
}): Promise<VerifiedCover | null> {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY;
  if (!apiKey) {
    console.error('No OpenRouter API key');
    return null;
  }

  const prompt = `Find a REAL, working cover image URL for this ${comic.era} comic:
Publisher: ${comic.publisher}
Series: ${comic.series}
Issue: #${comic.issue_number}
Year: ${comic.cover_year}

ONLY provide URLs that actually exist. Search these verified sources:
1. Internet Archive - format: https://archive.org/services/img/[exact-identifier]
2. Grand Comics Database (GCD) - https://www.comics.org/issue/[id]/cover/4/
3. Digital Comic Museum - digitalcomicmuseum.com (public domain only)
4. Comic Book Plus - comicbookplus.com (public domain only)
5. League of Comic Geeks - https://leagueofcomicgeeks.com/comic/[id]/[slug]
6. Metron API - metron.cloud (superhero comic database)
7. Comic Vine - comicvine.gamespot.com/api covers
8. Covers Resource - coversresource.com vintage comics

For Internet Archive, the identifier must match EXACTLY - examples:
- "Action_Comics_001" for Action Comics #1
- "Detective_Comics_027" for Detective Comics #27
- "WhizComics002" for Whiz Comics #2

Respond with ONLY a JSON object:
{
  "url": "exact working URL or null if not found",
  "source": "archive|gcd|dcm|cbp",
  "confidence": 0.0-1.0
}

If you cannot find a verified URL, respond with:
{"url": null, "source": null, "confidence": 0}`;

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

    if (!response.ok) {
      console.error(`OpenRouter error: ${response.status}`);
      return null;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    const jsonMatch = content.match(/\{[\s\S]*?\}/);

    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.url && parsed.confidence > 0.5) {
        const verified = await verifyUrlExists(parsed.url);
        if (verified) {
          return {
            url: parsed.url,
            source: parsed.source || 'ai_verified',
            verified: true
          };
        }
      }
    }
  } catch (error) {
    console.error(`AI research error: ${error}`);
  }

  return null;
}

async function searchLeagueOfComicGeeks(publisher: string, series: string, issueNumber: string): Promise<VerifiedCover | null> {
  try {
    const cleanSeries = series.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const issueNum = parseInt(issueNumber) || 1;
    
    // LOCG uses predictable URL patterns for covers
    const patterns = [
      `https://s3.amazonaws.com/comicgeeks/comics/${cleanSeries}-${issueNum}.jpg`,
      `https://leagueofcomicgeeks.com/comics/covers/large/${cleanSeries}-${issueNum}.jpg`
    ];
    
    for (const url of patterns) {
      const exists = await verifyUrlExists(url);
      if (exists) {
        return { url, source: 'league_of_comic_geeks', verified: true };
      }
    }
  } catch (e) {
    // Silently fail, try next source
  }
  return null;
}

async function searchGrandComicsDatabase(series: string, issueNumber: string, year: number): Promise<VerifiedCover | null> {
  try {
    // GCD has covers at predictable patterns based on series/issue
    const cleanSeries = series.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    const issueNum = parseInt(issueNumber) || 1;
    
    // Try common GCD cover URL patterns
    const patterns = [
      `https://files1.comics.org/img/gcd/covers_by_id/${cleanSeries}_${issueNum}.jpg`,
      `https://www.comics.org/issue/${year}${issueNum}/cover/4/`
    ];
    
    for (const url of patterns) {
      const exists = await verifyUrlExists(url);
      if (exists) {
        return { url, source: 'grand_comics_database', verified: true };
      }
    }
  } catch (e) {
    // Silently fail
  }
  return null;
}

async function searchInternetArchive(series: string, issueNumber: string): Promise<VerifiedCover | null> {
  const cleanSeries = series
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
  
  const paddedIssue = String(parseInt(issueNumber) || 1).padStart(3, '0');
  
  const identifiers = [
    `${cleanSeries}_${paddedIssue}`,
    `${cleanSeries}${paddedIssue}`,
    `${cleanSeries.toLowerCase()}_${paddedIssue}`,
    `${cleanSeries.replace(/_/g, '')}${paddedIssue}`
  ];

  for (const id of identifiers) {
    const url = `https://archive.org/services/img/${id}`;
    const exists = await verifyUrlExists(url);
    if (exists) {
      return { url, source: 'internet_archive', verified: true };
    }
  }

  return null;
}

let goldenRunning = false;
let silverRunning = false;
let goldenStats = { processed: 0, verified: 0, failed: 0 };
let silverStats = { processed: 0, verified: 0, failed: 0 };

export async function runVerifiedGoldenAgeCoverBot(options?: { 
  batchSize?: number; 
  maxCovers?: number;
}): Promise<typeof goldenStats> {
  if (goldenRunning) {
    console.log('⚠️ Golden Age Verified Cover Bot already running');
    return goldenStats;
  }

  goldenRunning = true;
  goldenStats = { processed: 0, verified: 0, failed: 0 };
  
  const batchSize = options?.batchSize || 50;
  const maxCovers = options?.maxCovers || 250000;

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ GOLDEN AGE VERIFIED COVER BOT - NO FAKE DATA');
  console.log(`   Batch: ${batchSize} | Max: ${maxCovers.toLocaleString()}`);
  console.log('   Only saving VERIFIED, working cover URLs');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (goldenRunning && goldenStats.verified < maxCovers) {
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
               WHEN series ILIKE '%whiz comics%' THEN 6
               ELSE 10 END,
          cover_year ASC
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ No more Golden Age comics without covers');
        break;
      }

      console.log(`📦 Processing ${comics.length} Golden Age comics...`);

      for (const comic of comics) {
        goldenStats.processed++;

        // Try multiple sources in order
        let cover = await searchInternetArchive(comic.series, comic.issue_number);
        
        if (!cover) {
          cover = await searchGrandComicsDatabase(comic.series, comic.issue_number, comic.cover_year);
        }
        
        if (!cover) {
          cover = await searchLeagueOfComicGeeks(comic.publisher, comic.series, comic.issue_number);
        }
        
        if (!cover) {
          cover = await researchRealCover({
            ...comic,
            era: 'Golden Age'
          });
        }

        if (cover && cover.verified) {
          await sql`
            UPDATE golden_age_comics 
            SET cover_url = ${cover.url}, 
                cover_source = ${cover.source},
                cover_verified = true,
                updated_at = NOW()
            WHERE id = ${comic.id}
          `;
          goldenStats.verified++;
        } else {
          goldenStats.failed++;
        }

        await new Promise(r => setTimeout(r, 100));
      }

      console.log(`   ✅ Verified: ${goldenStats.verified} | ❌ Not found: ${goldenStats.failed}`);
    }
  } finally {
    goldenRunning = false;
  }

  console.log('\n🎉 GOLDEN AGE VERIFIED COVER BOT COMPLETE!');
  console.log(`   Verified covers: ${goldenStats.verified.toLocaleString()}`);
  console.log(`   Not found: ${goldenStats.failed.toLocaleString()}`);
  
  return goldenStats;
}

export async function runVerifiedSilverAgeCoverBot(options?: { 
  batchSize?: number; 
  maxCovers?: number;
}): Promise<typeof silverStats> {
  if (silverRunning) {
    console.log('⚠️ Silver Age Verified Cover Bot already running');
    return silverStats;
  }

  silverRunning = true;
  silverStats = { processed: 0, verified: 0, failed: 0 };
  
  const batchSize = options?.batchSize || 50;
  const maxCovers = options?.maxCovers || 350000;

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ SILVER AGE VERIFIED COVER BOT - NO FAKE DATA');
  console.log(`   Batch: ${batchSize} | Max: ${maxCovers.toLocaleString()}`);
  console.log('   Only saving VERIFIED, working cover URLs');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (silverRunning && silverStats.verified < maxCovers) {
      const comics = await sql`
        SELECT id, publisher, series, issue_number, cover_year 
        FROM silver_age_comics 
        WHERE cover_url IS NULL AND status IN ('certified', 'enriched')
        ORDER BY 
          CASE WHEN publisher = 'DC Comics' THEN 1
               WHEN publisher = 'Marvel Comics' THEN 2
               ELSE 5 END,
          cover_year ASC
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ No more Silver Age comics without covers');
        break;
      }

      console.log(`📦 Processing ${comics.length} Silver Age comics...`);

      for (const comic of comics) {
        silverStats.processed++;

        // Try multiple sources in order
        let cover = await searchInternetArchive(comic.series, comic.issue_number);
        
        if (!cover) {
          cover = await searchGrandComicsDatabase(comic.series, comic.issue_number, comic.cover_year);
        }
        
        if (!cover) {
          cover = await searchLeagueOfComicGeeks(comic.publisher, comic.series, comic.issue_number);
        }
        
        if (!cover) {
          cover = await researchRealCover({
            ...comic,
            era: 'Silver Age'
          });
        }

        if (cover && cover.verified) {
          await sql`
            UPDATE silver_age_comics 
            SET cover_url = ${cover.url}, 
                cover_source = ${cover.source},
                cover_verified = true,
                updated_at = NOW()
            WHERE id = ${comic.id}
          `;
          silverStats.verified++;
        } else {
          silverStats.failed++;
        }

        await new Promise(r => setTimeout(r, 100));
      }

      console.log(`   ✅ Verified: ${silverStats.verified} | ❌ Not found: ${silverStats.failed}`);
    }
  } finally {
    silverRunning = false;
  }

  console.log('\n🎉 SILVER AGE VERIFIED COVER BOT COMPLETE!');
  console.log(`   Verified covers: ${silverStats.verified.toLocaleString()}`);
  console.log(`   Not found: ${silverStats.failed.toLocaleString()}`);
  
  return silverStats;
}

export function stopGoldenAgeCoverBot() { goldenRunning = false; }
export function stopSilverAgeCoverBot() { silverRunning = false; }

export async function getVerifiedCoverStatus() {
  const [golden] = await sql`
    SELECT COUNT(*) FILTER (WHERE cover_url IS NOT NULL AND cover_verified = true) as verified,
           COUNT(*) FILTER (WHERE cover_url IS NULL) as pending
    FROM golden_age_comics`;
  const [silver] = await sql`
    SELECT COUNT(*) FILTER (WHERE cover_url IS NOT NULL AND cover_verified = true) as verified,
           COUNT(*) FILTER (WHERE cover_url IS NULL) as pending
    FROM silver_age_comics`;

  return {
    goldenAge: {
      running: goldenRunning,
      stats: goldenStats,
      verified: parseInt(golden.verified) || 0,
      pending: parseInt(golden.pending) || 0
    },
    silverAge: {
      running: silverRunning,
      stats: silverStats,
      verified: parseInt(silver.verified) || 0,
      pending: parseInt(silver.pending) || 0
    }
  };
}
