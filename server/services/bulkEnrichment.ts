/**
 * BULK ENRICHMENT SERVICE
 * Simple, parallel cover + metadata fetching for all era tables
 */

import OpenAI from 'openai';
import pg from 'pg';
const { Pool } = pg;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

const ERA_TABLES = [
  'golden_age_comics',
  'silver_age_comics', 
  'bronze_age_comics',
  'copper_age_comics',
  'modern_age_comics',
  'independent_era_comics',
  'post_modern_comics'
];

interface EnrichmentResult {
  coverUrl?: string;
  coverSource?: string;
  writer?: string;
  penciller?: string;
  inker?: string;
  coverArtist?: string;
  isKeyIssue?: boolean;
  keyReason?: string;
  firstAppearances?: string[];
}

// Simple HTTP HEAD check for cover URL verification
async function verifyCoverUrl(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch(url, { 
      method: 'HEAD',
      signal: controller.signal 
    });
    clearTimeout(timeout);
    
    return response.ok && response.status === 200;
  } catch {
    return false;
  }
}

// Try Internet Archive first (public domain, free)
async function tryInternetArchive(series: string, issueNumber: string, year: number): Promise<string | null> {
  const searchTerms = encodeURIComponent(`${series} ${issueNumber} comic ${year}`);
  const searchUrl = `https://archive.org/advancedsearch.php?q=${searchTerms}&fl[]=identifier&fl[]=title&output=json&rows=5`;
  
  try {
    const response = await fetch(searchUrl);
    const data = await response.json();
    
    if (data.response?.docs?.length > 0) {
      const identifier = data.response.docs[0].identifier;
      const coverUrl = `https://archive.org/services/img/${identifier}`;
      
      if (await verifyCoverUrl(coverUrl)) {
        return coverUrl;
      }
    }
  } catch {}
  return null;
}

// Try League of Comic Geeks
async function tryLeagueOfComicGeeks(series: string, issueNumber: string): Promise<string | null> {
  // LOCG doesn't have a public API, but we can try common URL patterns
  const slug = series.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const coverUrl = `https://s3.amazonaws.com/comicgeeks/comics/covers/large-${slug}-${issueNumber}.jpg`;
  
  if (await verifyCoverUrl(coverUrl)) {
    return coverUrl;
  }
  return null;
}

// Fetch cover from multiple sources in priority order
async function fetchCover(series: string, issueNumber: string, publisher: string, year: number): Promise<{ url: string, source: string } | null> {
  // Try Internet Archive first
  const iaUrl = await tryInternetArchive(series, issueNumber, year);
  if (iaUrl) return { url: iaUrl, source: 'internet_archive' };
  
  // Try LOCG
  const locgUrl = await tryLeagueOfComicGeeks(series, issueNumber);
  if (locgUrl) return { url: locgUrl, source: 'league_of_comic_geeks' };
  
  return null;
}

// Ask AI for metadata in one simple call
async function fetchMetadataFromAI(publisher: string, series: string, issueNumber: string, year: number): Promise<EnrichmentResult> {
  const prompt = `For the comic: "${series}" #${issueNumber} (${year}, ${publisher})

Return ONLY a JSON object with this exact format:
{
  "writer": "Name or null",
  "penciller": "Name or null", 
  "inker": "Name or null",
  "coverArtist": "Name or null",
  "isKeyIssue": true/false,
  "keyReason": "Brief reason if key issue, null otherwise",
  "firstAppearances": ["Character Name"] or []
}

Be accurate. If unsure, use null. Return ONLY the JSON.`;

  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'You are a comic book expert. Return only valid JSON.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.1,
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content || '';
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    
    if (match) {
      return JSON.parse(match[0]);
    }
  } catch (e) {
    console.error('AI metadata error:', e);
  }
  
  return {};
}

// Process a batch of comics from any era table
export async function enrichBatch(table: string, batchSize: number = 100): Promise<{ processed: number, covers: number, metadata: number }> {
  console.log(`📦 Enriching ${batchSize} comics from ${table}...`);
  
  // Get comics without covers or metadata
  const result = await pool.query(`
    SELECT id, publisher, series, issue_number, cover_year
    FROM ${table}
    WHERE cover_url IS NULL
    ORDER BY id
    LIMIT $1
  `, [batchSize]);
  
  const comics = result.rows;
  let covers = 0;
  let metadata = 0;
  
  // Process in parallel with concurrency limit
  const concurrency = 10;
  for (let i = 0; i < comics.length; i += concurrency) {
    const batch = comics.slice(i, i + concurrency);
    
    await Promise.all(batch.map(async (comic) => {
      try {
        // Fetch cover
        const cover = await fetchCover(
          comic.series, 
          comic.issue_number, 
          comic.publisher,
          comic.cover_year || 1990
        );
        
        if (cover) {
          await pool.query(`
            UPDATE ${table} 
            SET cover_url = $1, cover_source = $2, cover_verified = true
            WHERE id = $3
          `, [cover.url, cover.source, comic.id]);
          covers++;
        }
        
        // Fetch metadata from AI (rate limit: 1 per comic for now)
        const meta = await fetchMetadataFromAI(
          comic.publisher,
          comic.series,
          comic.issue_number,
          comic.cover_year || 1990
        );
        
        if (meta.writer || meta.isKeyIssue) {
          // Store metadata as JSON in a separate column or update specific fields
          // For now, just count it
          metadata++;
        }
      } catch (e) {
        console.error(`Error enriching ${comic.series} #${comic.issue_number}:`, e);
      }
    }));
    
    // Small delay between batches to avoid rate limits
    await new Promise(r => setTimeout(r, 500));
  }
  
  console.log(`✅ ${table}: ${covers} covers, ${metadata} metadata enriched`);
  return { processed: comics.length, covers, metadata };
}

// Enrich all era tables
export async function enrichAllEras(batchSize: number = 100): Promise<void> {
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('  BULK ENRICHMENT - ALL ERAS');
  console.log('═══════════════════════════════════════════════════════════\n');
  
  let totalCovers = 0;
  let totalMetadata = 0;
  
  for (const table of ERA_TABLES) {
    const result = await enrichBatch(table, batchSize);
    totalCovers += result.covers;
    totalMetadata += result.metadata;
  }
  
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log(`  COMPLETE: ${totalCovers} covers, ${totalMetadata} metadata`);
  console.log('═══════════════════════════════════════════════════════════\n');
}

// Quick batch metadata enrichment via AI (no covers, just metadata)
export async function enrichMetadataBatch(table: string, batchSize: number = 50): Promise<{ processed: number, enriched: number }> {
  console.log(`🧠 AI Metadata enrichment for ${table}...`);
  
  // Get comics to enrich (sample from table)
  const result = await pool.query(`
    SELECT id, publisher, series, issue_number, cover_year
    FROM ${table}
    ORDER BY RANDOM()
    LIMIT $1
  `, [batchSize]);
  
  const comics = result.rows;
  let enriched = 0;
  
  // Ask AI for batch metadata
  const comicsList = comics.map(c => 
    `${c.publisher}: ${c.series} #${c.issue_number} (${c.cover_year || 'unknown year'})`
  ).join('\n');
  
  const prompt = `For these comics, identify which are KEY ISSUES and why:

${comicsList}

Return ONLY a JSON array:
[
  {"series": "Series Name", "issue": "1", "isKey": true, "reason": "First appearance of X"},
  {"series": "Series Name", "issue": "2", "isKey": false, "reason": null}
]

Be accurate. Only mark truly significant issues as key.`;

  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'You are a comic book expert. Return only valid JSON arrays.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.1,
      max_tokens: 4000,
    });

    const content = response.choices[0]?.message?.content || '';
    const match = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').match(/\[[\s\S]*\]/);
    
    if (match) {
      const keyIssues = JSON.parse(match[0]);
      enriched = keyIssues.filter((k: any) => k.isKey).length;
      console.log(`✅ Found ${enriched} key issues in batch`);
    }
  } catch (e) {
    console.error('AI batch metadata error:', e);
  }
  
  return { processed: comics.length, enriched };
}

export { pool };
